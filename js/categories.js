/*
 * The categories a card can have: Priority and Status. Each has fixed levels
 * (stored on the card as a number) whose names can be renamed per board.
 * Pure functions, no Trello dependency. Works in the browser (window.Categories)
 * and in Node (module.exports) so it can be unit tested.
 */
(function (root) {
  'use strict';

  var CATEGORIES = [
    {
      key: 'priority',
      label: 'Priority',
      sortText: 'Priority (highest first)',
      cardKey: 'priority',
      namesKey: 'priorityNames',
      icon: 'icon',
      levels: [
        { value: 1, defaultName: 'Highest', color: 'red' },
        { value: 2, defaultName: 'High', color: 'orange' },
        { value: 3, defaultName: 'Medium', color: 'yellow' },
        { value: 4, defaultName: 'Low', color: 'blue' },
        { value: 5, defaultName: 'Lowest', color: 'light-gray' },
      ],
    },
    {
      key: 'status',
      label: 'Status',
      sortText: 'Status (Not started → Done)',
      cardKey: 'status',
      namesKey: 'statusNames',
      icon: 'icon-status',
      levels: [
        { value: 1, defaultName: 'Not started', color: 'light-gray' },
        { value: 2, defaultName: 'Started', color: 'sky' },
        { value: 3, defaultName: 'Review', color: 'purple' },
        { value: 4, defaultName: 'Done', color: 'green' },
      ],
    },
  ];

  var MAX_NAME_LENGTH = 30;

  function get(key) {
    return CATEGORIES.filter(function (c) {
      return c.key === key;
    })[0];
  }

  function isLevel(category, v) {
    return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= category.levels.length;
  }

  function customAt(custom, i) {
    if (!Array.isArray(custom) || typeof custom[i] !== 'string') return '';
    return custom[i].trim().slice(0, MAX_NAME_LENGTH);
  }

  // Display names for every level: the board's custom name, else the default.
  function names(category, custom) {
    return category.levels.map(function (level, i) {
      return customAt(custom, i) || level.defaultName;
    });
  }

  // What to save for board settings: trimmed custom names, '' where it matches
  // the default (so a blank always means "use the default").
  function cleanNames(category, input) {
    return category.levels.map(function (level, i) {
      var name = customAt(input, i);
      return name === level.defaultName ? '' : name;
    });
  }

  function badge(category, level, custom) {
    if (!isLevel(category, level)) return null;
    return { text: names(category, custom)[level - 1], color: category.levels[level - 1].color };
  }

  // Choices for a picker/dropdown: every level (current one marked), plus
  // "Clear <category>" when something is set.
  function options(category, level, custom) {
    var shown = names(category, custom);
    var current = isLevel(category, level) ? level : null;
    var out = category.levels.map(function (l, i) {
      return { value: l.value, text: shown[i], color: l.color, selected: l.value === current };
    });
    if (current !== null) {
      out.push({ value: null, text: 'Clear ' + category.label.toLowerCase(), color: null, selected: false });
    }
    return out;
  }

  // Badge for the top of the card back, next to Members/Labels/Dates.
  function detailBadge(category, level, custom) {
    var b = badge(category, level, custom);
    return { title: category.label, text: b ? b.text : 'Not set', color: b ? b.color : null };
  }

  // cards: [{ id, level }] in current list order. Lowest level number first,
  // unset last, ties keep their current order.
  function sortIds(category, cards) {
    return cards
      .map(function (card, index) {
        return { id: card.id, rank: isLevel(category, card.level) ? card.level : Infinity, index: index };
      })
      .sort(function (a, b) {
        if (a.rank !== b.rank) return a.rank < b.rank ? -1 : 1;
        return a.index - b.index;
      })
      .map(function (e) {
        return e.id;
      });
  }

  var Categories = {
    CATEGORIES: CATEGORIES,
    MAX_NAME_LENGTH: MAX_NAME_LENGTH,
    get: get,
    isLevel: isLevel,
    names: names,
    cleanNames: cleanNames,
    badge: badge,
    options: options,
    detailBadge: detailBadge,
    sortIds: sortIds,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Categories;
  } else {
    root.Categories = Categories;
  }
})(typeof window !== 'undefined' ? window : this);
