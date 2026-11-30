const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/categories.js');

const priority = C.get('priority');
const status = C.get('status');

test('there are two categories, Priority then Status', () => {
  assert.deepEqual(C.CATEGORIES.map((c) => c.key), ['priority', 'status']);
  assert.equal(priority.label, 'Priority');
  assert.equal(status.label, 'Status');
});

test('storage keys stay compatible with cards already scored', () => {
  assert.equal(priority.cardKey, 'priority');
  assert.equal(priority.namesKey, 'priorityNames');
  assert.equal(status.cardKey, 'status');
  assert.equal(status.namesKey, 'statusNames');
});

test('priority has five levels, Highest to Lowest, with colors', () => {
  assert.deepEqual(
    priority.levels.map((l) => [l.value, l.defaultName, l.color]),
    [
      [1, 'Highest', 'red'],
      [2, 'High', 'orange'],
      [3, 'Medium', 'yellow'],
      [4, 'Low', 'blue'],
      [5, 'Lowest', 'light-gray'],
    ]
  );
});

test('status has four levels, Not started to Done, with colors', () => {
  assert.deepEqual(
    status.levels.map((l) => [l.value, l.defaultName, l.color]),
    [
      [1, 'Not started', 'light-gray'],
      [2, 'Started', 'sky'],
      [3, 'Review', 'purple'],
      [4, 'Done', 'green'],
    ]
  );
});

test('isLevel respects each category size', () => {
  assert.equal(C.isLevel(priority, 5), true);
  assert.equal(C.isLevel(status, 4), true);
  assert.equal(C.isLevel(status, 5), false);
  [0, 2.5, '1', null, undefined, NaN].forEach((v) => {
    assert.equal(C.isLevel(priority, v), false, String(v));
    assert.equal(C.isLevel(status, v), false, String(v));
  });
});

test('names falls back to defaults for missing or blank custom names', () => {
  assert.deepEqual(C.names(priority), ['Highest', 'High', 'Medium', 'Low', 'Lowest']);
  assert.deepEqual(C.names(status, null), ['Not started', 'Started', 'Review', 'Done']);
  assert.deepEqual(C.names(priority, ['P0', '  ', null, 'Later', 42]), ['P0', 'High', 'Medium', 'Later', 'Lowest']);
  assert.deepEqual(C.names(status, ['  To do  ', '', 'QA']), ['To do', 'Started', 'QA', 'Done']);
});

test('names truncates very long custom names', () => {
  assert.equal(C.names(status, ['x'.repeat(100)])[0].length, C.MAX_NAME_LENGTH);
});

test('cleanNames stores blanks for names equal to the default', () => {
  assert.deepEqual(C.cleanNames(priority, ['Highest', ' P1 ', '', 'Low', 'Someday']), ['', 'P1', '', '', 'Someday']);
  assert.deepEqual(C.cleanNames(status, ['Not started', 'Doing']), ['', 'Doing', '', '']);
  assert.deepEqual(C.cleanNames(status, null), ['', '', '', '']);
});

test('badge shows the level name and color, or nothing when unset', () => {
  assert.deepEqual(C.badge(priority, 1), { text: 'Highest', color: 'red' });
  assert.deepEqual(C.badge(priority, 4, ['', '', '', 'Later']), { text: 'Later', color: 'blue' });
  assert.deepEqual(C.badge(status, 4), { text: 'Done', color: 'green' });
  assert.deepEqual(C.badge(status, 2, ['', 'Doing']), { text: 'Doing', color: 'sky' });
  assert.equal(C.badge(status, null), null);
  assert.equal(C.badge(status, 5), null);
});

test('sortIds orders by level, unset last, ties keep list order', () => {
  const cards = [
    { id: 'a', level: 3 },
    { id: 'b', level: null },
    { id: 'c', level: 1 },
    { id: 'd', level: 4 },
    { id: 'e', level: 3 },
    { id: 'f', level: 'junk' },
    { id: 'g', level: 2 },
  ];
  assert.deepEqual(C.sortIds(status, cards), ['c', 'g', 'a', 'e', 'd', 'b', 'f']);
  // 5 is valid for priority but not for status
  assert.deepEqual(C.sortIds(status, [{ id: 'x', level: 5 }, { id: 'y', level: 1 }]), ['y', 'x']);
  assert.deepEqual(C.sortIds(priority, [{ id: 'x', level: 5 }, { id: 'y', level: 1 }]), ['y', 'x']);
});

test('options lists every level with the current one marked, plus a clear option when set', () => {
  assert.deepEqual(C.options(status, 2, ['', 'Doing']), [
    { value: 1, text: 'Not started', color: 'light-gray', selected: false },
    { value: 2, text: 'Doing', color: 'sky', selected: true },
    { value: 3, text: 'Review', color: 'purple', selected: false },
    { value: 4, text: 'Done', color: 'green', selected: false },
    { value: null, text: 'Clear status', color: null, selected: false },
  ]);
  const unset = C.options(priority, null);
  assert.equal(unset.length, 5);
  assert.ok(unset.every((o) => !o.selected && o.value !== null));
});

test('detailBadge shows the value, or a prompt when unset', () => {
  assert.deepEqual(C.detailBadge(priority, 1), { title: 'Priority', text: 'Highest', color: 'red' });
  assert.deepEqual(C.detailBadge(status, 3, ['', '', 'QA']), { title: 'Status', text: 'QA', color: 'purple' });
  assert.deepEqual(C.detailBadge(status, null), { title: 'Status', text: 'Not set', color: null });
});

test('get returns undefined for unknown categories', () => {
  assert.equal(C.get('nope'), undefined);
});
