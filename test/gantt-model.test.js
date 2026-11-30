const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../js/gantt-model.js');

// Local-time ISO for a given calendar date, like Trello returns.
function iso(y, m, d, h = 12) {
  return new Date(y, m - 1, d, h, 0, 0).toISOString();
}
const day = (y, m, d) => G.dayOf(new Date(y, m - 1, d));

test('toDay turns ISO dates into local calendar day numbers', () => {
  assert.equal(G.toDay(iso(2026, 11, 29, 0)), day(2026, 11, 29));
  assert.equal(G.toDay(iso(2026, 11, 29, 23)), day(2026, 11, 29));
  assert.equal(G.toDay(iso(2026, 11, 30, 9)) - G.toDay(iso(2026, 11, 29, 9)), 1);
  assert.equal(G.toDay(null), null);
  assert.equal(G.toDay('not a date'), null);
});

test('dateOf is the inverse of dayOf', () => {
  const d = G.dateOf(day(2026, 3, 8));
  assert.deepEqual([d.getFullYear(), d.getMonth() + 1, d.getDate()], [2026, 3, 8]);
});

const today = day(2026, 11, 29);

const lists = [
  {
    id: 'L1',
    name: 'To do',
    cards: [
      { id: 'a', name: 'Both dates', start: iso(2026, 11, 20), due: iso(2026, 12, 5) },
      { id: 'b', name: 'Due only', due: iso(2026, 12, 10) },
      { id: 'c', name: 'No dates' },
    ],
  },
  {
    id: 'L2',
    name: 'Doing',
    cards: [
      { id: 'd', name: 'Overdue', start: iso(2026, 11, 1), due: iso(2026, 11, 25) },
      { id: 'e', name: 'Start only', start: iso(2026, 12, 1) },
      { id: 'f', name: 'Reversed', start: iso(2026, 12, 9), due: iso(2026, 12, 3) },
    ],
  },
  {
    id: 'L3',
    name: 'Done',
    cards: [
      { id: 'g', name: 'Done by status', start: iso(2026, 11, 2), due: iso(2026, 11, 10) },
      { id: 'h', name: 'Due complete', due: iso(2026, 11, 12), dueComplete: true },
    ],
  },
];
const data = { a: { status: 2, priority: 1 }, d: { status: 3 }, g: { status: 4 } };

test('build groups cards under their lists in board order', () => {
  const m = G.build(lists, data, { today });
  assert.deepEqual(m.groups.map((g) => g.name), ['To do', 'Doing', 'Done']);
  assert.deepEqual(m.groups[0].rows.map((r) => r.id), ['a', 'b']);
  assert.deepEqual(m.unscheduled.map((r) => r.id), ['c']);
});

test('cards with both dates are bars; one date is a marker', () => {
  const rows = Object.fromEntries(G.build(lists, data, { today }).groups.flatMap((g) => g.rows).map((r) => [r.id, r]));
  assert.equal(rows.a.kind, 'bar');
  assert.equal(rows.a.startDay, day(2026, 11, 20));
  assert.equal(rows.a.endDay, day(2026, 12, 5));
  assert.equal(rows.b.kind, 'due');
  assert.equal(rows.b.startDay, day(2026, 12, 10));
  assert.equal(rows.b.endDay, day(2026, 12, 10));
  assert.equal(rows.e.kind, 'start');
  assert.equal(rows.e.startDay, day(2026, 12, 1));
});

test('a due date before the start date still draws a forward bar', () => {
  const f = G.build(lists, data, { today }).groups[1].rows.find((r) => r.id === 'f');
  assert.equal(f.startDay, day(2026, 12, 3));
  assert.equal(f.endDay, day(2026, 12, 9));
});

test('status, priority, done and overdue are attached to rows', () => {
  const rows = Object.fromEntries(G.build(lists, data, { today }).groups.flatMap((g) => g.rows).map((r) => [r.id, r]));
  assert.equal(rows.a.status, 2);
  assert.equal(rows.a.priority, 1);
  assert.equal(rows.b.status, null);
  assert.equal(rows.g.done, true); // status Done
  assert.equal(rows.h.done, true); // due date marked complete
  assert.equal(rows.d.overdue, true); // due before today, not done
  assert.equal(rows.g.overdue, false); // past but done
  assert.equal(rows.a.overdue, false);
  assert.equal(rows.e.overdue, false); // no due date
});

test('hideDone drops done cards and empty lists', () => {
  const m = G.build(lists, data, { today, hideDone: true });
  assert.deepEqual(m.groups.map((g) => g.name), ['To do', 'Doing']);
});

test('range covers every date and today, with padding and a minimum width', () => {
  const m = G.build(lists, data, { today });
  assert.equal(m.range.first, day(2026, 11, 1) - G.PAD_BEFORE);
  assert.equal(m.range.last, day(2026, 12, 10) + G.PAD_AFTER);

  const empty = G.build([], {}, { today });
  assert.ok(empty.range.first <= today && empty.range.last >= today);
  assert.ok(empty.range.last - empty.range.first + 1 >= G.MIN_DAYS);
});

test('ignores archived cards and tolerates missing data', () => {
  const m = G.build(
    [{ id: 'L', name: 'L', cards: [{ id: 'x', name: 'Archived', closed: true, due: iso(2026, 12, 1) }] }, { id: 'M', name: 'M' }],
    null,
    { today }
  );
  assert.equal(m.groups.length, 0);
  assert.equal(m.unscheduled.length, 0);
});
