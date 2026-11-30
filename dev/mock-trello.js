/*
 * Development-only stand-in for Trello's Power-Up client library.
 * Lets dev/preview.html exercise js/client.js, js/settings.js and js/gantt.js locally.
 * Never loaded by the real Power-Up.
 */
(function () {
  'use strict';

  var top = window.top;
  if (!top.__priorityMock) {
    top.__priorityMock = {
      data: {},          // { [cardId]: { [key]: value } }
      activeCard: null,  // card shown in the card-back section
      theme: 'light',
      canEdit: true,
      listeners: [],     // render callbacks from the section frame
      onChange: null,    // preview page redraw hook
      capabilities: null,
    };
  }
  var store = top.__priorityMock;

  function clone(v) {
    return v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  }

  function notify() {
    store.listeners.forEach(function (fn) {
      try { fn(); } catch (e) { /* frame may be gone */ }
    });
    if (store.onChange) store.onChange();
  }

  function makeT(cardId) {
    function resolveId(scope) {
      return scope === 'card' ? cardId || store.activeCard : scope;
    }
    return {
      get: function (scope, visibility, key, def) {
        var bucket = store.data[resolveId(scope)] || {};
        if (key === undefined) return Promise.resolve(clone(bucket));
        var v = bucket[key];
        return Promise.resolve(v === undefined ? def : clone(v));
      },
      set: function (scope, visibility, key, value) {
        var id = resolveId(scope);
        if (!store.canEdit) return Promise.reject(new Error('read only'));
        store.data[id] = store.data[id] || {};
        store.data[id][key] = clone(value);
        setTimeout(notify, 0);
        return Promise.resolve();
      },
      remove: function (scope, visibility, key) {
        var id = resolveId(scope);
        if (!store.canEdit) return Promise.reject(new Error('read only'));
        if (store.data[id]) delete store.data[id][key];
        setTimeout(notify, 0);
        return Promise.resolve();
      },
      getRestApi: function () {
        return {
          isAuthorized: function () {
            return Promise.resolve(!!store.restAuthorized);
          },
          authorize: function () {
            if (store.restDenyAuthorize) return Promise.reject(new Error('denied'));
            store.restAuthorized = true;
            return Promise.resolve('mock-token');
          },
          getToken: function () {
            return Promise.resolve(store.restAuthorized ? 'mock-token' : null);
          },
        };
      },
      board: function () {
        return Promise.resolve({ members: clone(store.members || []) });
      },
      lists: function () {
        return Promise.resolve(clone(store.lists || []));
      },
      modal: function (opts) {
        if (store.onModal) store.onModal(opts);
        return Promise.resolve();
      },
      closeModal: function () {
        if (store.onCloseModal) store.onCloseModal();
        return Promise.resolve();
      },
      showCard: function (id) {
        if (store.onShowCard) store.onShowCard(id);
        return Promise.resolve();
      },
      popup: function (opts) {
        if (store.onPopup) store.onPopup(opts);
        return Promise.resolve();
      },
      closePopup: function () {
        if (store.onClosePopup) store.onClosePopup();
        return Promise.resolve();
      },
      render: function (fn) {
        store.listeners.push(fn);
        fn();
      },
      sizeTo: function (selector) {
        var node = document.querySelector(selector);
        if (node && window.frameElement) {
          window.frameElement.style.height = node.scrollHeight + 'px';
        }
        return Promise.resolve();
      },
      signUrl: function (url) { return url; },
      getContext: function () { return { theme: store.theme }; },
      memberCanWriteToModel: function () { return store.canEdit; },
    };
  }

  // Fake Trello REST API: PUT https://api.trello.com/1/cards/:id updates the mock board.
  var realFetch = window.fetch ? window.fetch.bind(window) : null;
  function findCard(id) {
    var card = null;
    (store.lists || []).forEach(function (l) {
      (l.cards || []).forEach(function (c) {
        if (c.id === id) card = c;
      });
    });
    return card;
  }

  window.fetch = function (url, opts) {
    // Members: POST /1/cards/:id/idMembers  and  DELETE /1/cards/:id/idMembers/:memberId
    var mm = /^https:\/\/api\.trello\.com\/1\/cards\/([^/?]+)\/idMembers(?:\/([^/?]+))?$/.exec(String(url));
    if (mm && opts) {
      var auth = (opts.headers && opts.headers.Authorization) || '';
      store.lastApiCall = { method: opts.method, url: String(url), auth: auth, body: opts.body ? JSON.parse(opts.body) : null };
      var reply = function (status, data) {
        return Promise.resolve(new Response(JSON.stringify(data), { status: status, headers: { 'Content-Type': 'application/json' } }));
      };
      if (store.restFail) return reply(500, { message: 'mock failure' });
      if (auth.indexOf('oauth_token="mock-token"') === -1) return reply(401, { message: 'invalid token' });
      var mc = findCard(decodeURIComponent(mm[1]));
      if (!mc) return reply(404, { message: 'not found' });
      var ids = mc.idMembers ? mc.idMembers.slice() : [];
      if (opts.method === 'POST' && !mm[2]) {
        var add = JSON.parse(opts.body || '{}').value;
        if (ids.indexOf(add) === -1) ids.push(add);
      } else if (opts.method === 'DELETE' && mm[2]) {
        ids = ids.filter(function (x) { return x !== decodeURIComponent(mm[2]); });
      } else {
        return reply(400, { message: 'bad request' });
      }
      mc.idMembers = ids;
      mc.members = ids.map(function (id) {
        return (store.members || []).filter(function (x) { return x.id === id; })[0] || { id: id };
      });
      setTimeout(notify, 0);
      return reply(200, ids);
    }

    var m = /^https:\/\/api\.trello\.com\/1\/cards\/([^/?]+)$/.exec(String(url));
    if (!m || !opts || opts.method !== 'PUT') return realFetch(url, opts);
    var body = JSON.parse(opts.body || '{}');
    store.lastApiCall = { cardId: decodeURIComponent(m[1]), body: clone(body) };
    function respond(status, data) {
      return Promise.resolve(new Response(JSON.stringify(data), { status: status, headers: { 'Content-Type': 'application/json' } }));
    }
    if (store.restFail) return respond(500, { message: 'mock failure' });
    if (!body.key || body.token !== 'mock-token') return respond(401, { message: 'invalid token' });
    var card = null;
    (store.lists || []).forEach(function (l) {
      (l.cards || []).forEach(function (c) {
        if (c.id === store.lastApiCall.cardId) card = c;
      });
    });
    if (!card) return respond(404, { message: 'not found' });
    ['name', 'desc', 'start', 'due'].forEach(function (k) {
      if (k in body) card[k] = body[k];
    });
    setTimeout(notify, 0);
    return respond(200, clone(card));
  };

  window.TrelloPowerUp = {
    initialize: function (capabilities) { store.capabilities = capabilities; },
    iframe: function () { return makeT(null); },
    _mock: { store: store, makeT: makeT, notify: notify },
  };
})();
