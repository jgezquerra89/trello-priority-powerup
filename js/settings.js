/* global TrelloPowerUp, Categories, UI */
(function () {
  'use strict';

  var t = TrelloPowerUp.iframe();
  var el = UI.el;
  var app = document.getElementById('app');
  var canEdit = UI.canWrite(t, 'board');

  UI.applyTheme(t);
  UI.autoSize(t, '#app');

  // current: { [categoryKey]: savedNames }
  function draw(current) {
    app.textContent = '';
    var inputs = {}; // categoryKey -> [input]

    var form = el('form', { class: 'settings' }, [
      el('p', { class: 'hint', text: 'Rename the options for this board. Leave a field empty to use the default.' }),
    ]);

    Categories.CATEGORIES.forEach(function (c) {
      var shown = Categories.names(c, current[c.key]);
      var group = el('fieldset', { class: 'setting-group' }, [el('legend', { text: c.label })]);
      inputs[c.key] = c.levels.map(function (l, i) {
        var id = c.key + '-' + l.value;
        var input = el('input', {
          type: 'text',
          id: id,
          maxlength: String(Categories.MAX_NAME_LENGTH),
          placeholder: l.defaultName,
          value: shown[i] === l.defaultName ? '' : shown[i],
          autocomplete: 'off',
          'aria-label': c.label + ' option ' + l.value + ' (default: ' + l.defaultName + ')',
        });
        if (!canEdit) input.disabled = true;
        group.appendChild(
          el('label', { class: 'setting-row', for: id }, [
            el('span', { class: 'dot c-' + l.color, 'aria-hidden': 'true' }),
            input,
          ])
        );
        return input;
      });
      form.appendChild(group);
    });

    var status = el('p', { class: 'message', id: 'message' });
    var save = el('button', { type: 'submit', class: 'mod-primary', text: 'Save' });
    var reset = el('button', { type: 'button', class: 'link-button', text: 'Reset to defaults' });
    if (!canEdit) {
      save.disabled = true;
      reset.disabled = true;
      status.textContent = 'View only: board members can change these names.';
    }

    reset.addEventListener('click', function () {
      Object.keys(inputs).forEach(function (k) {
        inputs[k].forEach(function (input) {
          input.value = '';
        });
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!canEdit) return;
      save.disabled = true;
      Promise.all(
        Categories.CATEGORIES.map(function (c) {
          var values = Categories.cleanNames(
            c,
            inputs[c.key].map(function (input) {
              return input.value;
            })
          );
          return t.set('board', 'shared', c.namesKey, values);
        })
      )
        .then(function () {
          return t.closePopup();
        })
        .catch(function () {
          save.disabled = false;
          status.textContent = 'Could not save. Only board members can change these names.';
        });
    });

    form.appendChild(el('div', { class: 'actions' }, [save, reset]));
    form.appendChild(status);
    app.appendChild(form);
  }

  Promise.all(
    Categories.CATEGORIES.map(function (c) {
      return t.get('board', 'shared', c.namesKey, null);
    })
  ).then(function (results) {
    var current = {};
    Categories.CATEGORIES.forEach(function (c, i) {
      current[c.key] = results[i];
    });
    draw(current);
  });
})();
