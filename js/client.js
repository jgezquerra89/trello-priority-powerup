/* global TrelloPowerUp, Categories */
(function () {
  'use strict';

  // Trello needs absolute icon URLs; resolve them against this script's own location
  // (js/client.js) so they work wherever the Power-Up is hosted.
  var BASE = (document.currentScript && document.currentScript.src) || window.location.href;
  function iconUrl(name) {
    return new URL('../img/' + name + '.svg', BASE).href;
  }
  var ICON = iconUrl('icon');

  function getLevel(t, category, scope) {
    return t.get(scope || 'card', 'shared', category.cardKey, null);
  }

  function getNames(t, category) {
    return t.get('board', 'shared', category.namesKey, null);
  }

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

    // Back of the card: one row of one-click options per category.
    'card-back-section': function (t) {
      return {
        title: 'Priority & Status',
        icon: ICON,
        content: {
          type: 'iframe',
          url: t.signUrl('./section.html'),
          height: 84,
        },
      };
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
  });
})();
