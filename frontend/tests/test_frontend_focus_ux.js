var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

function makeElement(tag) {
  var text = '';
  var el = {
    tagName: String(tag || 'div').toUpperCase(),
    children: [],
    attributes: {},
    className: '',
    style: {},
    hidden: false,
    disabled: false,
    value: '',
    parentNode: null
  };
  Object.defineProperty(el, 'textContent', {
    get: function () { return text; },
    set: function (value) {
      text = String(value);
      el.children.forEach(function (child) { child.parentNode = null; });
      el.children = [];
    }
  });
  el.classList = {
    add: function (name) {
      if (!el.classList.contains(name)) el.className = (el.className + ' ' + name).trim();
    },
    remove: function (name) {
      el.className = el.className.split(/\s+/).filter(function (x) { return x && x !== name; }).join(' ');
    },
    contains: function (name) { return el.className.split(/\s+/).indexOf(name) >= 0; },
    toggle: function (name, force) {
      if (force) el.classList.add(name); else el.classList.remove(name);
      return !!force;
    }
  };
  el.appendChild = function (child) { child.parentNode = el; el.children.push(child); return child; };
  el.insertBefore = function (child, reference) {
    var index = el.children.indexOf(reference);
    if (index < 0) return el.appendChild(child);
    child.parentNode = el;
    el.children.splice(index, 0, child);
    return child;
  };
  el.removeChild = function (child) {
    var index = el.children.indexOf(child);
    if (index >= 0) el.children.splice(index, 1);
    child.parentNode = null;
    return child;
  };
  el.setAttribute = function (name, value) { el.attributes[name] = String(value); };
  el.removeAttribute = function (name) { delete el.attributes[name]; };
  el.getAttribute = function (name) { return el.attributes[name] || null; };
  el.addEventListener = function () {};
  el.querySelector = function () {
    return el.children.filter(function (child) { return child.tagName === 'BUTTON'; })[0] || null;
  };
  el.showModal = function () {};
  el.close = function () {};
  return el;
}

function findNodes(root, predicate, result) {
  result = result || [];
  if (predicate(root)) result.push(root);
  (root.children || []).forEach(function (child) { findNodes(child, predicate, result); });
  return result;
}

function makeWorkspace() {
  var elements = {};
  var ctx = {
    Event: function (type) { this.type = type; },
    localStorage: {getItem: function () { return null; }, setItem: function () {}},
    window: {},
    J: {'Content-Type': 'application/json'},
    apiCalls: [],
    apiPending: [],
    setTimeout: function () { return 0; },
    clearInterval: function () {},
    setInterval: function () { return 1; },
    initTheme: function () {},
    toggleTheme: function () {},
    api: function (url, opts) {
      ctx.apiCalls.push({url: url, opts: opts});
      return new Promise(function (resolve) { ctx.apiPending.push(resolve); });
    },
    document: {
      hidden: false,
      documentElement: {lang: '', setAttribute: function () {}, getAttribute: function () { return 'light'; }},
      getElementById: function (id) { if (!elements[id]) elements[id] = makeElement('div'); return elements[id]; },
      createElement: makeElement,
      querySelectorAll: function () { return []; },
      addEventListener: function () {},
      dispatchEvent: function () {}
    }
  };
  vm.createContext(ctx);
  ['i18n.js', 'bell_notifications.js', 'coop_board.js', 'app.js'].forEach(function (file) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/js/' + file), 'utf8'), ctx, {filename: file});
  });
  ctx.apiCalls.length = 0;
  ctx.apiPending.length = 0;
  return ctx;
}

function boardState(invites) {
  return {
    msgKey: '',
    invites: invites || [],
    boards: [{id: 1, name: 'Trip'}],
    id: 1,
    q: '',
    found: [],
    data: {
      board: {id: 1, name: 'Trip', owner_id: 99},
      members: [{user_id: 1, users: {username: 'alice'}}],
      items: [{
        id: 10,
        title: 'Visit Bali',
        category: 'travel',
        done: false,
        updated_at: '2026-01-01',
        board_steps: [{id: 51, title: 'Plan the trip', position: 1, done: false}]
      }],
      logs: [],
      cheers: []
    }
  };
}

(async function () {
  var ctx = makeWorkspace();
  var tests = 0;
  function test(name, fn) { fn(); tests++; console.log('PASS ' + name); }
  async function testAsync(name, fn) { await fn(); tests++; console.log('PASS ' + name); }

  test('selected personal and shared Side Quests show a localized marker', function () {
    ctx.setLanguage('id');
    ctx.S.focus.today = [{side_quest_id: 41, quest_type: 'personal', title: 'Baca', parent_title: 'Belajar'}];
    ctx.S.focus.suggestions = [];
    var personal = ctx.card({
      id: 7, title: 'Belajar', category: 'learning', done: false,
      micro_steps: [{id: 41, title: 'Baca', position: 1, done: false}]
    });
    var personalMarkers = findNodes(personal, function (node) { return node.classList.contains('focus-marker'); });
    assert.strictEqual(personalMarkers.length, 1);
    assert.strictEqual(personalMarkers[0].textContent, 'Fokus Hari Ini');

    ctx.setLanguage('en');
    ctx.S.focus.today = [{side_quest_id: 51, quest_type: 'board', title: 'Plan', parent_title: 'Visit Bali'}];
    var shared = makeElement('section');
    ctx.renderCoopWorkspace(shared, boardState());
    var sharedMarkers = findNodes(shared, function (node) { return node.classList.contains('focus-marker'); });
    assert.strictEqual(sharedMarkers.length, 1);
    assert.strictEqual(sharedMarkers[0].textContent, "Today's Focus");
  });

  test('a sixth focus attempt shows the limit notice without a request', function () {
    ctx.setLanguage('id');
    ctx.S.focus.today = [1, 2, 3, 4, 5].map(function (id) {
      return {side_quest_id: id, quest_type: 'personal'};
    });
    ctx.apiCalls.length = 0;
    var toastBox = ctx.document.getElementById('toast-box');
    toastBox.children = [];
    var button = ctx.focusControl(6, 'personal', false);
    assert.strictEqual(button.disabled, false);
    button.onclick();
    assert.strictEqual(ctx.apiCalls.length, 0);
    assert.strictEqual(toastBox.children[0].textContent, 'Fokus Hari Ini maksimal 5 Side Quest.');
  });

  test('shared invite action displays loading while the request is pending', function () {
    ctx.setLanguage('id');
    ctx.ME = 'alice';
    var invite = {id: 3, status: 'pending', sender: {username: 'bob'}, receiver: {username: 'alice'}, boards: {name: 'Trip'}};
    var box = makeElement('section');
    ctx.renderCoopWorkspace(box, boardState([invite]));
    var accept = findNodes(box, function (node) { return node.tagName === 'BUTTON' && node.textContent === 'Terima'; })[0];
    assert.ok(accept);
    accept.onclick();
    assert.strictEqual(accept.disabled, true);
    assert.strictEqual(accept.getAttribute('aria-busy'), 'true');
    assert.strictEqual(accept.classList.contains('is-busy'), true);
  });

  test('async tab action displays loading while the request is pending', function () {
    var nav = makeElement('nav');
    ctx.tabs(nav, ['board'], 'board', function () {
      return new Promise(function () {});
    });
    var button = nav.children[0];
    button.onclick();
    assert.strictEqual(button.disabled, true);
    assert.strictEqual(button.getAttribute('aria-busy'), 'true');
    assert.strictEqual(button.classList.contains('is-busy'), true);
  });

  test('notification read action displays loading on the visible bell button', function () {
    var box = makeElement('div');
    var state = {count: 1, items: [], open: false};
    ctx.renderBellNotifications(box, state);
    var button = box.children[0];
    button.onclick();
    var visibleButton = box.children[0];
    assert.strictEqual(visibleButton.disabled, true);
    assert.strictEqual(visibleButton.getAttribute('aria-busy'), 'true');
    assert.strictEqual(visibleButton.classList.contains('is-busy'), true);
  });

  await testAsync('focus completion stays busy until lists refresh', async function () {
    ctx.MODE = 'personal';
    ctx.ME = 'alice';
    ctx.S.items = [];
    ctx.S.focus.today = [{
      side_quest_id: 41, quest_type: 'personal', title: 'Baca', parent_title: 'Belajar',
      done: false, closed_without_xp: false, parent_done: false, item_id: 7
    }];
    ctx.S.focus.suggestions = [];
    ctx.apiCalls.length = 0;
    ctx.apiPending.length = 0;
    var originalApi = ctx.api;
    ctx.api = function (url) {
      ctx.apiCalls.push(url);
      return new Promise(function (resolve) { ctx.apiPending.push(resolve); });
    };
    var originalWithBusy = ctx.withBusy, busyPromise;
    ctx.withBusy = function (button, action) {
      busyPromise = originalWithBusy(button, action);
      return busyPromise;
    };
    ctx.renderTodayFocus();
    var button = ctx.document.getElementById('focus-list').children[0].children[1];
    button.onclick();
    assert.strictEqual(button.disabled, true);
    ctx.apiPending[0]({ok: true, data: {xp: {}}});
    await new Promise(function (resolve) { setImmediate(resolve); });
    assert.ok(ctx.apiCalls.indexOf('items_list.php') >= 0);
    assert.strictEqual(button.disabled, true);

    var itemRequest = ctx.apiCalls.indexOf('items_list.php');
    ctx.apiPending[itemRequest]({ok: true, status: 200, data: {username: 'alice', items: []}});
    await new Promise(function (resolve) { setImmediate(resolve); });
    assert.ok(ctx.apiCalls.indexOf('focus.php') >= 0);
    assert.strictEqual(button.disabled, true);

    var focusRequest = ctx.apiCalls.indexOf('focus.php');
    ctx.apiPending[focusRequest]({ok: true, data: {today: [], suggestions: []}});
    await busyPromise;
    assert.strictEqual(button.disabled, false);
    ctx.withBusy = originalWithBusy;
    ctx.api = originalApi;
  });

  var original = makeElement('button');
  original.disabled = true;
  var resolve;
  var pending = new Promise(function (done) { resolve = done; });
  var busy = ctx.withBusy(original, pending);
  assert.strictEqual(original.getAttribute('aria-busy'), 'true');
  resolve();
  await busy;
  assert.strictEqual(original.disabled, true);
  assert.strictEqual(original.getAttribute('aria-busy'), null);
  assert.strictEqual(original.classList.contains('is-busy'), false);
  tests++;
  console.log('PASS busy state restores the button previous disabled state');
  console.log('\n' + tests + ' focus UX tests passed');
})().catch(function (error) {
  console.error(error);
  process.exitCode = 1;
});
