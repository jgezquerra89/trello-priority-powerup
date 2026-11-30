/* global TrelloPowerUp, Categories, GanttModel, UI */
(function () {
  'use strict';

  var t = TrelloPowerUp.iframe();
  var el = UI.el;
  var root = document.getElementById('gantt');

  // Left column width; keep in sync with --label-w set on the grid below.
  var LABEL_W = window.matchMedia && window.matchMedia('(max-width: 600px)').matches ? 150 : 280;
  var ZOOMS = {
    day: { label: 'Days', dayW: 32 },
    week: { label: 'Weeks', dayW: 12 },
    month: { label: 'Months', dayW: 4 },
  };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var priorityCat = Categories.get('priority');
  var statusCat = Categories.get('status');

  var view = { zoom: 'day', hideDone: false };
  try {
    var saved = JSON.parse(localStorage.getItem('gantt-view') || 'null');
    if (saved && ZOOMS[saved.zoom]) view = { zoom: saved.zoom, hideDone: !!saved.hideDone };
  } catch (e) {
    /* storage unavailable: use defaults */
  }

  var source = null; // { lists, data, statusNames, priorityNames }
  var firstRender = true;

  UI.applyTheme(t);

  function saveView() {
    try {
      localStorage.setItem('gantt-view', JSON.stringify(view));
    } catch (e) {
      /* ignore */
    }
  }

  function fmt(dayNum) {
    var d = GanttModel.dateOf(dayNum);
    return MONTHS[d.getMonth()] + ' ' + d.getDate();
  }

  function openCard(id) {
    if (typeof t.showCard === 'function') t.showCard(id);
  }

  // ---------- side panel: view a card and change its priority/status ----------

  var selectedId = null;
  var canEdit = UI.canWrite(t, 'board');
  var panelMessage = '';

  function select(id) {
    selectedId = id;
    panelMessage = '';
    draw(keepPosition());
  }

  function findCard(id) {
    var found = null;
    (source.lists || []).forEach(function (l) {
      (l.cards || []).forEach(function (c) {
        if (c.id === id && !c.closed) found = { card: c, list: l };
      });
    });
    return found;
  }

  function setValue(cardId, category, value) {
    if (!canEdit) return;
    var d = (source.data[cardId] = source.data[cardId] || {});
    if (value === null) delete d[category.cardKey];
    else d[category.cardKey] = value;
    panelMessage = '';
    draw(keepPosition());
    var write =
      value === null
        ? t.remove(cardId, 'shared', category.cardKey)
        : t.set(cardId, 'shared', category.cardKey, value);
    write.catch(function () {
      panelMessage = 'Could not save. Only workspace members can change this.';
      load();
    });
  }

  function datesText(card) {
    var s = GanttModel.toDay(card.start);
    var d = GanttModel.toDay(card.due);
    if (s === null && d === null) return 'No start or due date';
    var parts = [];
    if (s !== null) parts.push('Start ' + fmt(s));
    if (d !== null) parts.push('Due ' + fmt(d));
    if (s !== null && d !== null) parts.push(Math.abs(d - s) + 1 + ' days');
    return parts.join(' · ');
  }

  function sidePanel() {
    if (!selectedId) return null;
    var found = findCard(selectedId);
    if (!found) {
      selectedId = null;
      return null;
    }
    var card = found.card;
    var data = source.data[card.id] || {};
    var dueDay = GanttModel.toDay(card.due);
    var done = data[statusCat.cardKey] === statusCat.levels.length || card.dueComplete === true;
    var overdue = !done && dueDay !== null && dueDay < GanttModel.dayOf(new Date());

    var close = el('button', { type: 'button', class: 'side-close', 'aria-label': 'Close panel', title: 'Close (Esc)', text: '×' });
    close.addEventListener('click', function () {
      select(null);
    });

    var sections = [statusCat, priorityCat].map(function (c) {
      var namesFor = c === statusCat ? source.statusNames : source.priorityNames;
      var buttons = Categories.options(c, data[c.cardKey], namesFor)
        .filter(function (o) {
          return o.value !== null;
        })
        .map(function (o) {
          var b = el(
            'button',
            {
              type: 'button',
              class: 'level c-' + o.color + (o.selected ? ' is-selected' : ''),
              'aria-pressed': o.selected ? 'true' : 'false',
              title: o.selected ? 'Click again to clear' : 'Set ' + c.label.toLowerCase() + ' to ' + o.text,
            },
            [el('span', { class: 'dot', 'aria-hidden': 'true' }), el('span', { text: o.text })]
          );
          if (!canEdit) b.disabled = true;
          b.addEventListener('click', function () {
            setValue(card.id, c, o.selected ? null : o.value);
          });
          return b;
        });
      return el('div', { class: 'side-section' }, [
        el('h3', { class: 'side-label', id: 'side-' + c.key, text: c.label }),
        el('div', { class: 'levels', role: 'group', 'aria-labelledby': 'side-' + c.key }, buttons),
      ]);
    });

    var open = el('button', { type: 'button', class: 'mod-primary side-open', text: 'Open card' });
    open.addEventListener('click', function () {
      openCard(card.id);
    });

    return el('aside', { class: 'side', 'aria-label': 'Card details' }, [
      el('div', { class: 'side-head' }, [el('h2', { class: 'side-title', text: card.name }), close]),
      el('p', { class: 'side-meta', text: 'In list: ' + found.list.name }),
      el('p', { class: 'side-dates' + (overdue ? ' is-overdue' : ''), text: datesText(card) + (overdue ? ' · Overdue' : '') }),
    ]
      .concat(sections)
      .concat([
        el('p', {
          class: 'message',
          text: panelMessage || (canEdit ? '' : 'View only: workspace members can change these.'),
        }),
        el('div', { class: 'side-actions' }, [
          open,
          el('span', { class: 'side-hint', text: 'Dates, name and description are edited on the card.' }),
        ]),
      ]));
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && selectedId) select(null);
  });

  function colorFor(cat, level) {
    return level ? cat.levels[level - 1].color : null;
  }

  // ---------- data ----------

  function load() {
    return Promise.all([
      t.lists('all'),
      t.get('board', 'shared', statusCat.namesKey, null),
      t.get('board', 'shared', priorityCat.namesKey, null),
    ]).then(function (r) {
      var lists = r[0] || [];
      var cards = [];
      lists.forEach(function (l) {
        (l.cards || []).forEach(function (c) {
          if (!c.closed) cards.push(c);
        });
      });
      return Promise.all(
        cards.map(function (c) {
          return t.get(c.id, 'shared').then(
            function (d) {
              return [c.id, d || {}];
            },
            function () {
              return [c.id, {}];
            }
          );
        })
      ).then(function (pairs) {
        var data = {};
        pairs.forEach(function (p) {
          data[p[0]] = p[1];
        });
        source = {
          lists: lists,
          data: data,
          statusNames: Categories.names(statusCat, r[1]),
          priorityNames: Categories.names(priorityCat, r[2]),
        };
        // First load starts at today; later refreshes keep the current position.
        draw(firstRender ? null : keepPosition());
        firstRender = false;
      });
    });
  }

  // ---------- rendering ----------

  function toolbar(model) {
    var count = model.groups.reduce(function (n, g) {
      return n + g.rows.length;
    }, 0);

    var zoomButtons = Object.keys(ZOOMS).map(function (key) {
      var b = el('button', {
        type: 'button',
        class: 'seg' + (view.zoom === key ? ' is-selected' : ''),
        'aria-pressed': view.zoom === key ? 'true' : 'false',
        text: ZOOMS[key].label,
      });
      b.addEventListener('click', function () {
        if (view.zoom === key) return;
        var keep = keepPosition();
        view.zoom = key;
        saveView();
        draw(keep);
      });
      return b;
    });

    var hide = el('input', { type: 'checkbox', id: 'hide-done' });
    hide.checked = view.hideDone;
    hide.addEventListener('change', function () {
      view.hideDone = hide.checked;
      saveView();
      draw(keepPosition());
    });

    var todayBtn = el('button', { type: 'button', class: 'tool', text: 'Today' });
    todayBtn.addEventListener('click', function () {
      scrollToDay(model.today, true);
    });

    var legend = el(
      'div',
      { class: 'legend', 'aria-label': 'Status colors' },
      statusCat.levels
        .map(function (l, i) {
          return el('span', { class: 'legend-item' }, [
            el('span', { class: 'swatch c-' + l.color, 'aria-hidden': 'true' }),
            el('span', { text: source.statusNames[i] }),
          ]);
        })
        .concat([
          el('span', { class: 'legend-item' }, [
            el('span', { class: 'swatch swatch-none', 'aria-hidden': 'true' }),
            el('span', { text: 'No status' }),
          ]),
          el('span', { class: 'legend-item' }, [
            el('span', { class: 'diamond-mini', 'aria-hidden': 'true' }),
            el('span', { text: 'Due date only' }),
          ]),
          el('span', { class: 'legend-item' }, [
            el('span', { class: 'ring-mini', 'aria-hidden': 'true' }),
            el('span', { text: 'Start date only' }),
          ]),
        ])
    );

    return el('div', { class: 'toolbar' }, [
      el('div', { class: 'segmented', role: 'group', 'aria-label': 'Zoom' }, zoomButtons),
      todayBtn,
      el('label', { class: 'check', for: 'hide-done' }, [hide, el('span', { text: 'Hide done' })]),
      el('span', { class: 'count', text: count + (count === 1 ? ' card' : ' cards') + ' on the timeline' }),
      legend,
    ]);
  }

  function scale(model, dayW) {
    var first = model.range.first;
    var last = model.range.last;
    var months = [];
    var ticks = [];

    for (var n = first; n <= last; n++) {
      var d = GanttModel.dateOf(n);
      var key = d.getFullYear() + '-' + d.getMonth();
      var m = months[months.length - 1];
      if (!m || m.key !== key) {
        months.push({ key: key, start: n, days: 1, label: MONTHS[d.getMonth()] + ' ' + d.getFullYear() });
      } else {
        m.days++;
      }

      var x = (n - first) * dayW;
      if (view.zoom === 'day') {
        ticks.push(
          el('span', {
            class: 'tick' + (d.getDay() === 0 || d.getDay() === 6 ? ' is-weekend' : '') + (n === model.today ? ' is-today' : ''),
            style: 'left:' + x + 'px;width:' + dayW + 'px',
            text: String(d.getDate()),
          })
        );
      } else if (view.zoom === 'week' && d.getDay() === 1) {
        ticks.push(el('span', { class: 'tick tick-week', style: 'left:' + x + 'px;width:' + 7 * dayW + 'px', text: fmt(n) }));
      }
    }

    var monthRow = el(
      'div',
      { class: 'scale-row scale-months' },
      months.map(function (mo) {
        return el(
          'span',
          {
            class: 'month',
            style: 'left:' + (mo.start - first) * dayW + 'px;width:' + mo.days * dayW + 'px',
            title: mo.label,
          },
          [el('span', { class: 'month-text', text: mo.days * dayW >= 48 ? mo.label : '' })]
        );
      })
    );
    var rows = [monthRow];
    if (view.zoom !== 'month') rows.push(el('div', { class: 'scale-row scale-days' }, ticks));
    return el('div', { class: 'scale', style: 'width:' + (last - first + 1) * dayW + 'px' }, rows);
  }

  function background(model, dayW) {
    var first = model.range.first;
    var parts = [];
    if (view.zoom === 'day') {
      for (var n = first; n <= model.range.last; n++) {
        var wd = GanttModel.dateOf(n).getDay();
        if (wd === 0 || wd === 6) {
          parts.push(el('span', { class: 'weekend', style: 'left:' + (n - first) * dayW + 'px;width:' + dayW + 'px' }));
        }
      }
    }
    parts.push(
      el('span', {
        class: 'today-line',
        style: 'left:' + ((model.today - first) * dayW + dayW / 2) + 'px',
        title: 'Today',
      })
    );
    return el('div', { class: 'bg', 'aria-hidden': 'true', style: 'left:' + LABEL_W + 'px' }, parts);
  }

  function describe(r) {
    var parts = [];
    if (r.kind === 'bar') parts.push(fmt(r.startDay) + ' → ' + fmt(r.endDay) + ' (' + (r.endDay - r.startDay + 1) + ' days)');
    if (r.kind === 'due') parts.push('Due ' + fmt(r.endDay));
    if (r.kind === 'start') parts.push('Starts ' + fmt(r.startDay) + ', no due date');
    if (r.status) parts.push(source.statusNames[r.status - 1]);
    if (r.priority) parts.push(source.priorityNames[r.priority - 1] + ' priority');
    if (r.overdue) parts.push('Overdue');
    return parts.join(' · ');
  }

  function cardRow(r, model, dayW) {
    var first = model.range.first;
    var statusColor = colorFor(statusCat, r.status);
    var prColor = colorFor(priorityCat, r.priority);
    var info = describe(r);

    var label = el('button', { type: 'button', class: 'label', title: r.name + '\n' + info }, [
      el('span', {
        class: 'pdot' + (prColor ? ' c-' + prColor : ' pdot-none'),
        title: r.priority ? source.priorityNames[r.priority - 1] + ' priority' : 'No priority',
      }),
      el('span', { class: 'label-text', text: r.name }),
    ]);
    label.addEventListener('click', function () {
      select(r.id);
    });

    var left = (r.startDay - first) * dayW;
    var mark;
    var cls = (statusColor ? ' c-' + statusColor : ' is-none') + (r.done ? ' is-done' : '') + (r.overdue ? ' is-overdue' : '');
    if (r.kind === 'bar') {
      var width = (r.endDay - r.startDay + 1) * dayW;
      mark = el('button', {
        type: 'button',
        class: 'bar' + cls,
        style: 'left:' + left + 'px;width:' + Math.max(width, 4) + 'px',
        title: r.name + '\n' + info,
        'aria-label': r.name + ': ' + info,
      });
      if (width >= 90) mark.appendChild(el('span', { class: 'bar-text', text: r.name }));
    } else {
      mark = el('button', {
        type: 'button',
        class: (r.kind === 'due' ? 'diamond' : 'start-dot') + cls,
        style: 'left:' + (left + dayW / 2) + 'px',
        title: r.name + '\n' + info,
        'aria-label': r.name + ': ' + info,
      });
    }
    mark.addEventListener('click', function () {
      select(r.id);
    });

    return el('div', { class: 'row' + (r.done ? ' row-done' : '') + (r.id === selectedId ? ' is-selected' : '') }, [
      label,
      el('div', { class: 'track', style: 'width:' + (model.range.last - first + 1) * dayW + 'px' }, [mark]),
    ]);
  }

  function unscheduledTray(model) {
    if (!model.unscheduled.length) return null;
    var items = model.unscheduled.map(function (r) {
      var b = el('button', { type: 'button', class: 'chip' + (r.id === selectedId ? ' is-selected' : ''), title: 'Show details' }, [
        el('span', { class: 'chip-list', text: r.listName }),
        el('span', { text: r.name }),
      ]);
      b.addEventListener('click', function () {
        select(r.id);
      });
      return b;
    });
    var details = el('details', { class: 'tray' }, [
      el('summary', {
        text: model.unscheduled.length + (model.unscheduled.length === 1 ? ' card has' : ' cards have') + ' no start or due date',
      }),
      el('div', { class: 'chips' }, items),
    ]);
    return details;
  }

  var scroller = null;
  var current = null; // { model, dayW }

  function centerDay() {
    if (!scroller || !current) return null;
    var x = scroller.scrollLeft + (scroller.clientWidth - LABEL_W) / 2;
    return current.model.range.first + Math.round(x / current.dayW);
  }

  // Where to stay after a redraw: null (= today) when today is on screen,
  // otherwise the day currently in the middle.
  function keepPosition() {
    if (!scroller || !current) return null;
    var first = current.model.range.first;
    var from = first + scroller.scrollLeft / current.dayW;
    var to = from + (scroller.clientWidth - LABEL_W) / current.dayW;
    var today = current.model.today;
    return today >= from && today <= to ? null : centerDay();
  }

  function scrollToDay(n, smooth) {
    if (!scroller || !current) return;
    var x = (n - current.model.range.first) * current.dayW - (scroller.clientWidth - LABEL_W) / 3;
    scroller.scrollTo({ left: Math.max(0, x), behavior: smooth ? 'smooth' : 'auto' });
  }

  function draw(centerOn) {
    if (!source) return;
    var model = GanttModel.build(source.lists, source.data, {
      today: GanttModel.dayOf(new Date()),
      hideDone: view.hideDone,
    });
    var dayW = ZOOMS[view.zoom].dayW;
    // Stretch the timeline so it always fills the window width.
    var fitDays = Math.ceil((root.clientWidth - 40 - LABEL_W) / dayW);
    if (model.range.last - model.range.first + 1 < fitDays) model.range.last = model.range.first + fitDays - 1;
    current = { model: model, dayW: dayW };
    var totalW = LABEL_W + (model.range.last - model.range.first + 1) * dayW;

    var prevTop = scroller ? scroller.scrollTop : 0;
    var prevTray = root.querySelector('details.tray');
    var trayOpen = prevTray ? prevTray.open : false;
    root.textContent = '';
    scroller = null;
    root.appendChild(toolbar(model));

    if (!model.groups.length) {
      root.appendChild(
        el('div', { class: 'empty' }, [
          el('p', { class: 'empty-title', text: 'No cards with dates yet' }),
          el('p', {
            text: 'Open a card, click Dates, and set a start date and a due date. It will show up here as a bar.',
          }),
        ])
      );
    } else {
      var body = [
        el('div', { class: 'head' }, [
          el('div', { class: 'corner', text: 'Card' }),
          scale(model, dayW),
        ]),
      ];
      model.groups.forEach(function (g) {
        body.push(
          el('div', { class: 'group' }, [
            el('span', { class: 'group-label' }, [
              el('span', { class: 'group-name', text: g.name }),
              el('span', { class: 'group-count', text: String(g.rows.length) }),
            ]),
          ])
        );
        g.rows.forEach(function (r) {
          body.push(cardRow(r, model, dayW));
        });
      });

      var grid = el('div', {
        class: 'grid zoom-' + view.zoom,
        style: 'width:' + totalW + 'px;--label-w:' + LABEL_W + 'px;--day-w:' + dayW + 'px',
      }, [background(model, dayW)].concat(body));
      scroller = el('div', { class: 'scroller', tabindex: '0', 'aria-label': 'Gantt chart' }, [grid]);
      root.appendChild(scroller);
      if (centerOn == null) {
        scrollToDay(model.today, false);
      } else {
        var x = (centerOn - model.range.first) * dayW - (scroller.clientWidth - LABEL_W) / 2;
        scroller.scrollLeft = Math.max(0, x);
      }
      scroller.scrollTop = prevTop;
    }

    var tray = unscheduledTray(model);
    if (tray) {
      tray.open = trayOpen;
      root.appendChild(tray);
    }

    var panel = sidePanel();
    if (panel) root.appendChild(panel);
  }

  root.appendChild(el('p', { class: 'loading', text: 'Loading cards…' }));

  // Re-runs whenever board or card data changes while the view is open.
  t.render(function () {
    return load().catch(function () {
      root.textContent = '';
      root.appendChild(
        el('div', { class: 'empty' }, [
          el('p', { class: 'empty-title', text: 'Could not load this board' }),
          el('p', { text: 'Close this view and try again.' }),
        ])
      );
    });
  });
})();
