/* global TrelloPowerUp, Categories */
(function () {
  'use strict';

  // Trello needs absolute icon URLs; resolve them against this script's own location
  // (js/client.js) so they work wherever the Power-Up is hosted.
  var BASE = (document.currentScript && document.currentScript.src) || window.location.href;
  function iconUrl(name) {
    return new URL('../img/' + name + '.svg', BASE).href;
  }
  // Items for Trello's dropdown popup; picking one saves it on the card.
  function menuItems(category, level, custom) {
    return Categories.options(category, level, custom).map(function (o) {
      return {
        text: (o.selected ? '✓ ' : '') + o.text,
        callback: function (t) {
          var write =
            o.value === null
              ? t.remove('card', 'shared', category.cardKey)
              : t.set('card', 'shared', category.cardKey, o.value);
          return write.then(function () {
            return t.closePopup();
          });
        },
      };
    });
  }

  function getLevel(t, category, scope) {
    return t.get(scope || 'card', 'shared', category.cardKey, null);
  }

  function getNames(t, category) {
    return t.get('board', 'shared', category.namesKey, null);
  }

  var CONFIG = window.POWERUP_CONFIG || {};

  TrelloPowerUp.initialize({
    // Board header button: opens the full-screen Gantt view.
    'board-buttons': function () {
      return [
        {
          icon: { dark: iconUrl('icon-gantt-white'), light: iconUrl('icon-gantt') },
          text: 'Gantt',
          condition: 'always',
          callback: function (t) {
            return t.modal({
              title: 'Gantt',
              url: './gantt.html',
              fullscreen: true,
            });
          },
        },
      ];
    },

    // Front of the card: one colored badge per category that is set.
    'card-badges': function (t) {
      return Promise.all(
        Categories.CATEGORIES.map(function (category) {
          return Promise.all([getLevel(t, category), getNames(t, category)]).then(function (r) {
            var b = Categories.badge(category, r[0], r[1]);
            return b ? { text: b.text, color: b.color, icon: iconUrl(category.icon + '-white') } : null;
          });
        })
      ).then(function (badges) {
        return badges.filter(Boolean);
      });
    },

    // Back of the card, top area next to Members/Labels/Dates: one badge per
    // category. Clicking it opens Trello's own dropdown to change the value.
    'card-detail-badges': function (t) {
      var canEdit = true;
      try {
        if (typeof t.memberCanWriteToModel === 'function') canEdit = t.memberCanWriteToModel('card') !== false;
      } catch (e) {
        canEdit = true;
      }
      return Promise.all(
        Categories.CATEGORIES.map(function (category) {
          return Promise.all([getLevel(t, category), getNames(t, category)]).then(function (r) {
            var level = r[0];
            var custom = r[1];
            var b = Categories.detailBadge(category, level, custom);
            var out = { title: b.title, text: b.text };
            if (b.color) out.color = b.color;
            if (canEdit) {
              out.callback = function (t) {
                return t.popup({ title: category.label, items: menuItems(category, level, custom) });
              };
            }
            return out;
          });
        })
      );
    },

    // List menu > Sort By... > one option per category.
    'list-sorters': function () {
      return Categories.CATEGORIES.map(function (category) {
        return {
          text: category.sortText,
          callback: function (t, opts) {
            return Promise.all(
              opts.cards.map(function (card) {
                return getLevel(t, category, card.id).then(function (level) {
                  return { id: card.id, level: level };
                });
              })
            ).then(function (cards) {
              return { sortedIds: Categories.sortIds(category, cards) };
            });
          },
        };
      });
    },

    // Power-Ups menu > Priority > Settings: rename the options for this board.
    'show-settings': function (t) {
      return t.popup({
        title: 'Priority & Status settings',
        url: './settings.html',
        height: 460,
      });
    },
  }, CONFIG.appKey ? { appKey: CONFIG.appKey, appName: CONFIG.appName } : undefined);
})();
