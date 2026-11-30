const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/card-edit.js');

const localIso = (y, m, d, h = 12, min = 0) => new Date(y, m - 1, d, h, min).toISOString();

test('toInputDate gives the local calendar date for a date input', () => {
  assert.equal(E.toInputDate(localIso(2026, 12, 5, 23, 30)), '2026-12-05');
  assert.equal(E.toInputDate(localIso(2026, 1, 9, 0, 5)), '2026-01-09');
  assert.equal(E.toInputDate(null), '');
  assert.equal(E.toInputDate('garbage'), '');
});

test('fromInputDate returns an ISO date at local noon, or null when empty', () => {
  const iso = E.fromInputDate('2026-12-05');
  const d = new Date(iso);
  assert.deepEqual([d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()], [2026, 12, 5, 12, 0]);
  assert.equal(E.fromInputDate(''), null);
  assert.equal(E.fromInputDate('2026-13-45'), null);
});

test('fromInputDate keeps the time of day of an existing due date', () => {
  const iso = E.fromInputDate('2026-12-10', localIso(2026, 12, 1, 17, 30));
  const d = new Date(iso);
  assert.deepEqual([d.getDate(), d.getHours(), d.getMinutes()], [10, 17, 30]);
});

test('formFromCard fills the form from a card', () => {
  const card = { name: 'Ship it', desc: 'Notes', start: localIso(2026, 12, 1), due: localIso(2026, 12, 8, 9) };
  assert.deepEqual(E.formFromCard(card), { name: 'Ship it', desc: 'Notes', start: '2026-12-01', due: '2026-12-08' });
  assert.deepEqual(E.formFromCard({ name: 'Bare' }), { name: 'Bare', desc: '', start: '', due: '' });
});

test('validate requires a name and a start no later than the due date', () => {
  assert.equal(E.validate({ name: 'A', start: '2026-12-01', due: '2026-12-08' }), null);
  assert.equal(E.validate({ name: 'A', start: '2026-12-08', due: '2026-12-08' }), null);
  assert.equal(E.validate({ name: 'A', start: '', due: '' }), null);
  assert.match(E.validate({ name: '   ', start: '', due: '' }), /name/i);
  assert.match(E.validate({ name: 'A', start: '2026-12-09', due: '2026-12-08' }), /start/i);
});

test('changes lists only the fields that differ, in Trello API form', () => {
  const card = { name: 'Ship it', desc: 'Notes', start: localIso(2026, 12, 1), due: localIso(2026, 12, 8, 17, 30) };
  assert.deepEqual(E.changes(card, E.formFromCard(card)), {});

  const c = E.changes(card, { name: ' Ship it now ', desc: 'Notes', start: '', due: '2026-12-10' });
  assert.equal(c.name, 'Ship it now');
  assert.equal(c.start, null);
  const due = new Date(c.due);
  assert.deepEqual([due.getDate(), due.getHours(), due.getMinutes()], [10, 17, 30]);
  assert.equal('desc' in c, false);

  assert.deepEqual(E.changes({ name: 'X' }, { name: 'X', desc: 'New', start: '', due: '' }), { desc: 'New' });
});

test('isDirty compares a form against the card', () => {
  const card = { name: 'A', desc: '', due: localIso(2026, 12, 8) };
  assert.equal(E.isDirty(card, E.formFromCard(card)), false);
  assert.equal(E.isDirty(card, Object.assign(E.formFromCard(card), { desc: 'x' })), true);
});

test('initials uses the first letters of the first and last names', () => {
  assert.equal(E.initials({ fullName: 'Ana María López' }), 'AL');
  assert.equal(E.initials({ fullName: 'jorge' }), 'J');
  assert.equal(E.initials({ fullName: '  ', username: 'sam99' }), 'S');
  assert.equal(E.initials({ initials: 'XY', fullName: 'Ignored Name' }), 'XY');
  assert.equal(E.initials({}), '?');
});

test('memberIds reads idMembers, or the ids of a members list', () => {
  assert.deepEqual(E.memberIds({ idMembers: ['a', 'b'] }), ['a', 'b']);
  assert.deepEqual(E.memberIds({ members: [{ id: 'x' }, { id: 'y' }] }), ['x', 'y']);
  assert.deepEqual(E.memberIds({}), []);
});

test('toggleId adds or removes one id without touching the rest', () => {
  assert.deepEqual(E.toggleId(['a', 'b'], 'c'), ['a', 'b', 'c']);
  assert.deepEqual(E.toggleId(['a', 'b', 'c'], 'b'), ['a', 'c']);
  assert.deepEqual(E.toggleId([], 'a'), ['a']);
});
