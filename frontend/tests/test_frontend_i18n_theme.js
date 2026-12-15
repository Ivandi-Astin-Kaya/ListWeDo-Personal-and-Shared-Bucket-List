// Jalankan: node frontend/tests/test_frontend_i18n_theme.js
var fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
var attrs = {'data-theme': 'light'}, store = {};
global.Event = global.Event || function () {};
global.localStorage = {getItem: function (k) { return store[k] || null; }, setItem: function (k, v) { store[k] = String(v); }};
global.window = {};
global.document = {
  documentElement: {setAttribute: function (k, v) { attrs[k] = v; }, getAttribute: function (k) { return attrs[k]; }},
  querySelectorAll: function () { return []; }, getElementById: function () { return null; },
  dispatchEvent: function () { return true; }, addEventListener: function () {}
};
['i18n', 'theme', 'bell_notifications', 'coop_board'].forEach(function (f) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../assets/js/' + f + '.js'), 'utf8'), {filename: f});
});
var n = 0; function test(name, fn){ fn(); n++; console.log('PASS ' + name); }

test('test_bilingual_switch_and_theme_persistence', function () {
  setLanguage('en'); assert.strictEqual(t('login'), 'Log in'); assert.strictEqual(store.lwd_lang, 'en');
  assert.strictEqual(t('tagline'), 'Every List Has a Story to Live.');
  setLanguage('id'); assert.strictEqual(t('login'), 'Masuk');
  assert.strictEqual(toggleTheme(), 'dark'); assert.strictEqual(attrs['data-theme'], 'dark'); assert.strictEqual(store.lwd_theme, 'dark');
  assert.strictEqual(toggleTheme(), 'light'); assert.strictEqual(attrs['data-theme'], 'light');
});
test('test_bell_badge_renders_only_when_count_positive_and_coop_activity_visible', function () {
  assert.strictEqual(bellBadgeText(0), ''); assert.strictEqual(bellBadgeText(3), '3'); assert.strictEqual(bellBadgeText(150), '99+');
  ['id', 'en'].forEach(function (l) {
    setLanguage(l);
    var x = logText({action: 'item_done', detail: 'Bali', users: {username: 'ani'}});
    assert.ok(x.indexOf('ani') >= 0 && x.indexOf('Bali') >= 0);
    var y = notifText({type: 'invite_canceled', data: {u: 'budi', b: 'Trip'}});
    assert.ok(y.indexOf('budi') >= 0 && y.indexOf('Trip') >= 0);
  });
});
test('test_i18n_id_en_have_same_keys', function () {
  assert.deepStrictEqual(Object.keys(I18N.id).sort(), Object.keys(I18N.en).sort());
});
test('test_notifications_and_lang_switch_update_dynamically', function () {
  var msgEl = {getAttribute: function (k) { return k === 'data-i18n-msg' ? 'ok_register' : null; }, textContent: ''};
  var btnId = {getAttribute: function () { return 'id'; }, classList: {toggle: function (c, v) { this.on = v; }}, setAttribute: function (k, v) { this[k] = v; }};
  var btnEn = {getAttribute: function () { return 'en'; }, classList: {toggle: function (c, v) { this.on = v; }}, setAttribute: function (k, v) { this[k] = v; }};
  var origQsa = global.document.querySelectorAll;
  global.document.querySelectorAll = function (sel) {
    if (sel === '[data-i18n-msg]') return [msgEl];
    if (sel === '[data-lang-opt]') return [btnId, btnEn];
    return [];
  };
  setLanguage('id');
  assert.strictEqual(msgEl.textContent, I18N.id.ok_register);
  assert.strictEqual(btnId.classList.on, true);
  assert.strictEqual(btnEn.classList.on, false);
  setLanguage('en');
  assert.strictEqual(msgEl.textContent, I18N.en.ok_register);
  assert.strictEqual(btnId.classList.on, false);
  assert.strictEqual(btnEn.classList.on, true);
  global.document.querySelectorAll = origQsa;
});
console.log('\n' + n + ' tes lulus');
