/*
 * Card edit form logic for the Gantt side panel: converting between Trello's
 * ISO dates and <input type="date"> values, validating, and working out which
 * fields changed. Pure functions; works in the browser (window.CardEdit) and
 * in Node (module.exports).
 */
(function (root) {
  'use strict';

  function pad(n) {
    return (n < 10 ? '0' : '') + n;
  }

  // ISO -> 'YYYY-MM-DD' in local time ('' when empty/invalid).
  function toInputDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  // 'YYYY-MM-DD' -> ISO. Uses the time of day of `keepTimeFrom` (an ISO date)
  // when given, otherwise local noon, so the calendar day never shifts.
  function fromInputDate(value, keepTimeFrom) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
    if (!m) return null;
    var y = +m[1];
    var mo = +m[2] - 1;
    var day = +m[3];
    var h = 12;
    var min = 0;
    if (keepTimeFrom) {
      var k = new Date(keepTimeFrom);
      if (!isNaN(k.getTime())) {
        h = k.getHours();
        min = k.getMinutes();
      }
    }
    var d = new Date(y, mo, day, h, min, 0, 0);
    if (d.getFullYear() !== y || d.getMonth() !== mo || d.getDate() !== day) return null;
    return d.toISOString();
  }

  function formFromCard(card) {
    return {
      name: card.name || '',
      desc: card.desc || '',
      start: toInputDate(card.start),
      due: toInputDate(card.due),
    };
  }

  // Returns an error message, or null when the form can be saved.
  function validate(form) {
    if (!String(form.name || '').trim()) return 'The card needs a name.';
    if (form.start && form.due && form.start > form.due) return 'The start date must be on or before the due date.';
    return null;
  }

  // Fields to send to Trello's API (PUT /1/cards/:id), only those that changed.
  function changes(card, form) {
    var before = formFromCard(card);
    var out = {};
    var name = String(form.name || '').trim();
    if (name !== before.name) out.name = name;
    if ((form.desc || '') !== before.desc) out.desc = form.desc || '';
    if ((form.start || '') !== before.start) out.start = form.start ? fromInputDate(form.start) : null;
    if ((form.due || '') !== before.due) out.due = form.due ? fromInputDate(form.due, card.due) : null;
    return out;
  }

  function isDirty(card, form) {
    return Object.keys(changes(card, form)).length > 0;
  }

  // ---------- members ----------

  // "Ana María López" -> "AL". Uses Trello's own initials when present.
  function initials(member) {
    if (member && member.initials) return String(member.initials).toUpperCase();
    var name = String((member && member.fullName) || '').trim();
    if (!name) name = String((member && member.username) || '').trim();
    if (!name) return '?';
    var words = name.split(/\s+/);
    var first = words[0].charAt(0);
    var last = words.length > 1 ? words[words.length - 1].charAt(0) : '';
    return (first + last).toUpperCase();
  }

  function memberIds(card) {
    if (Array.isArray(card.idMembers)) return card.idMembers.slice();
    if (Array.isArray(card.members)) {
      return card.members.map(function (m) {
        return m.id;
      });
    }
    return [];
  }

  function toggleId(ids, id) {
    return ids.indexOf(id) === -1
      ? ids.concat([id])
      : ids.filter(function (x) {
          return x !== id;
        });
  }

  var CardEdit = {
    initials: initials,
    memberIds: memberIds,
    toggleId: toggleId,
    toInputDate: toInputDate,
    fromInputDate: fromInputDate,
    formFromCard: formFromCard,
    validate: validate,
    changes: changes,
    isDirty: isDirty,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CardEdit;
  } else {
    root.CardEdit = CardEdit;
  }
})(typeof window !== 'undefined' ? window : this);
