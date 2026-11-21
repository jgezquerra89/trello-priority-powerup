/* global TrelloPowerUp, Categories, UI */
(function () {
  'use strict';

  var t = TrelloPowerUp.iframe();
  var el = UI.el;
  var app = document.getElementById('app');
  var canEdit = UI.canWrite(t, 'card');
  var pending = 0; // saves in flight; while > 0, local state wins over re-renders

  // Per category: current level and display names.
  var state = {};
  Categories.CATEGORIES.forEach(function (c) {
    state[c.key] = { level: null, names: Categories.names(c) };
  });

  UI.applyTheme(t);
  UI.autoSize(t, '#app');

  function setMessage(text) {
    var msg = document.getElementById('message');
    if (msg) msg.textContent = text;
  }

  function choose(category, value) {
    if (!canEdit) return;
    var s = state[category.key];
    // Clicking the selected option again clears it.
    var next = s.level === value ? null : value;
    s.level = next;
    pending++;
    draw();
    var write =
      next === null
        ? t.remove('card', 'shared', category.cardKey)
        : t.set('card', 'shared', category.cardKey, next);
    write
      .catch(function () {
        setMessage('Could not save. Only workspace members can change this.');
      })
      .then(function () {
        pending--;
      });
  }

  function row(category) {
    var s = state[category.key];
    var buttons = category.levels.map(function (l, i) {
      var selected = s.level === l.value;
      var name = s.names[i];
      var btn = el(
        'button',
        {
          type: 'button',
          class: 'level c-' + l.color + (selected ? ' is-selected' : ''),
          'aria-pressed': selected ? 'true' : 'false',
          title: selected ? 'Click again to clear' : 'Set ' + category.label.toLowerCase() + ' to ' + name,
        },
        [el('span', { class: 'dot', 'aria-hidden': 'true' }), el('span', { text: name })]
      );
      if (!canEdit) btn.disabled = true;
      btn.addEventListener('click', function () {
        choose(category, l.value);
      });
      return btn;
    });

    return el('div', { class: 'category-row' }, [
      el('span', { class: 'category-label', id: 'label-' + category.key, text: category.label }),
      el('div', { class: 'levels', role: 'group', 'aria-labelledby': 'label-' + category.key }, buttons),
    ]);
  }

  function draw() {
    app.textContent = '';
    Categories.CATEGORIES.forEach(function (c) {
      app.appendChild(row(c));
    });
    app.appendChild(
      el('p', {
        id: 'message',
        class: 'message',
        text: canEdit ? '' : 'View only: workspace members can change these.',
      })
    );
  }

  // Trello calls this on load and whenever card or board plugin data changes.
  t.render(function () {
    return Promise.all(
      Categories.CATEGORIES.map(function (c) {
        return Promise.all([
          t.get('card', 'shared', c.cardKey, null),
          t.get('board', 'shared', c.namesKey, null),
        ]);
      })
    ).then(function (results) {
      Categories.CATEGORIES.forEach(function (c, i) {
        if (!pending) state[c.key].level = Categories.isLevel(c, results[i][0]) ? results[i][0] : null;
        state[c.key].names = Categories.names(c, results[i][1]);
      });
      draw();
    });
  });
})();
