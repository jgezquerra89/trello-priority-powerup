/*
 * Gantt timeline model: turns Trello lists/cards plus this Power-Up's card data
 * into rows on a day-based timeline. Pure functions, no Trello or DOM code.
 * Works in the browser (window.GanttModel) and in Node (module.exports).
 *
 * Days are whole local calendar days, numbered so that consecutive dates
 * differ by exactly 1 (daylight-saving safe).
 */
(function (root) {
  'use strict';

  var MS_PER_DAY = 86400000;
  var PAD_BEFORE = 3; // days shown before the earliest date
  var PAD_AFTER = 7; // days shown after the latest date
  var MIN_DAYS = 28; // narrowest timeline
  var DONE_STATUS = 4; // Status "Done" in js/categories.js

  // Local calendar day of a Date -> day number.
  function dayOf(date) {
    return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY);
  }

  // Day number -> Date at local midnight.
  function dateOf(n) {
    var utc = new Date(n * MS_PER_DAY);
    return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
  }

  function toDay(value) {
    if (!value) return null;
    var d = new Date(value);
    return isNaN(d.getTime()) ? null : dayOf(d);
  }

  function levelOrNull(v) {
    return typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : null;
  }

  function row(card, extra, today) {
    var s = toDay(card.start);
    var d = toDay(card.due);
    var status = levelOrNull(extra && extra.status);
    var done = status === DONE_STATUS || card.dueComplete === true;
    var r = {
      id: card.id,
      name: card.name || '(untitled)',
      url: card.url || null,
      status: status,
      priority: levelOrNull(extra && extra.priority),
      done: done,
      overdue: !done && d !== null && d < today,
      startDay: null,
      endDay: null,
      kind: 'none',
    };
    if (s !== null && d !== null) {
      r.kind = 'bar';
      r.startDay = Math.min(s, d);
      r.endDay = Math.max(s, d);
    } else if (d !== null) {
      r.kind = 'due';
      r.startDay = r.endDay = d;
    } else if (s !== null) {
      r.kind = 'start';
      r.startDay = r.endDay = s;
    }
    return r;
  }

  /*
   * lists: [{ id, name, cards: [{ id, name, url, start, due, dueComplete, closed }] }]
   * data:  { [cardId]: { status, priority } }
   * opts:  { today: dayNumber, hideDone: boolean }
   */
  function build(lists, data, opts) {
    var today = opts.today;
    var groups = [];
    var unscheduled = [];
    var min = today;
    var max = today;

    (lists || []).forEach(function (list) {
      var rows = [];
      (list.cards || []).forEach(function (card) {
        if (card.closed) return;
        var r = row(card, data && data[card.id], today);
        if (opts.hideDone && r.done) return;
        if (r.kind === 'none') {
          r.listName = list.name;
          unscheduled.push(r);
          return;
        }
        min = Math.min(min, r.startDay);
        max = Math.max(max, r.endDay);
        rows.push(r);
      });
      if (rows.length) groups.push({ id: list.id, name: list.name, rows: rows });
    });

    var first = min - PAD_BEFORE;
    var last = max + PAD_AFTER;
    if (last - first + 1 < MIN_DAYS) last = first + MIN_DAYS - 1;

    return { groups: groups, unscheduled: unscheduled, range: { first: first, last: last }, today: today };
  }

  var GanttModel = {
    PAD_BEFORE: PAD_BEFORE,
    PAD_AFTER: PAD_AFTER,
    MIN_DAYS: MIN_DAYS,
    dayOf: dayOf,
    dateOf: dateOf,
    toDay: toDay,
    build: build,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = GanttModel;
  } else {
    root.GanttModel = GanttModel;
  }
})(typeof window !== 'undefined' ? window : this);
