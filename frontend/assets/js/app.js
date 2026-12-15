var CATS = ['travel', 'career', 'health', 'learning', 'life', 'other'];
var ME = '', MODE = 'personal';
var S = {items: [], year: null, cat: 'all', status: 'all', done: null, doneSave: null, removePhoto: false, viewing: null, deleting: null};
var $ = function (i) { return document.getElementById(i); };
function h(tag, cls, txt){ var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function show(auth){
  $('boot-loading').hidden = true;
  $('auth').hidden = !auth; $('out').hidden = auth; $('mode').hidden = auth; $('bell').hidden = auth;
  $('app').hidden = auth || MODE !== 'personal'; $('coop').hidden = auth || MODE !== 'coop';
}
function drawMode(){ tabs($('mode'), ['personal', 'coop'], MODE, setMode, function (v) { return t('mode_' + v); }); }
function setMode(m){ MODE = m; drawMode(); show(false); if (m === 'coop') coopLoad(); }
function setMsg(elId, key, kind){
  var el = $(elId);
  if (!el) return;
  el.setAttribute('data-i18n-msg', key || '');
  el.textContent = key ? t(key) : '';
  el.className = 'msg' + (kind ? ' ' + kind : '');
}
function notify(key, kind){
  var box = $('toast-box');
  if (!box || !key) return;
  var toast = h('div', 'toast ' + (kind || 'ok'), t(key));
  toast.setAttribute('data-i18n-msg', key);
  box.appendChild(toast);
  setTimeout(function () { toast.classList.add('hide'); }, 3200);
  setTimeout(function () { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 3600);
}
function err(el, r){ setMsg(el, 'err_' + ((r.data && r.data.error) || 'generic'), 'err-msg'); }
function renderSkeleton(box, count){
  if (!box) return;
  box.textContent = '';
  for (var n = 0; n < (count || 3); n++) {
    var c = h('div', 'pastel-card card skel-card');
    var r = h('div', 'skel-row');
    r.appendChild(h('div', 'skel skel-title'));
    r.appendChild(h('div', 'skel skel-pill'));
    c.appendChild(r);
    c.appendChild(h('div', 'skel skel-line'));
    c.appendChild(h('div', 'skel skel-line short'));
    c.appendChild(h('div', 'skel skel-btn'));
    box.appendChild(c);
  }
}
function withBusy(btn, p){
  if (btn) { btn.disabled = true; btn.classList.add('is-busy'); btn.setAttribute('aria-busy', 'true'); }
  return Promise.resolve(p).finally(function () {
    if (btn) { btn.disabled = false; btn.classList.remove('is-busy'); btn.removeAttribute('aria-busy'); }
  });
}

function setPanelBusy(box, busy){
  if (!box) return;
  box.classList.toggle('panel-busy', !!busy);
  if (busy) box.setAttribute('aria-busy', 'true'); else box.removeAttribute('aria-busy');
}
function load(showBusy){
  if (!S.items.length && ME) renderSkeleton($('list'), 3);
  if (showBusy && S.items.length) setPanelBusy($('list'), true);
  api('items_list.php').then(function (r) {
    setPanelBusy($('list'), false);
    if (r.status === 401) { show(true); return; }
    if (!r.ok) { err('msg', r); show(true); return; }
    ME = r.data.username; S.items = r.data.items || []; show(false); draw(); startBell(); coopStart(); if (MODE === 'coop') coopLoad();
  }).catch(function () { setPanelBusy($('list'), false); });
}
function setAuthView(view){
  var isReg = view === 'register';
  $('auth-login').hidden = isReg;
  $('auth-reg').hidden = !isReg;
  setMsg('msg', '');
  setMsg('rmsg', '');
}
function auth(act){
  var isReg = act === 'register';
  var msgId = isReg ? 'rmsg' : 'msg';
  var username = $(isReg ? 'ru' : 'u').value;
  var password = $(isReg ? 'rp' : 'p').value;
  if (isReg && password !== $('rp2').value) {
    setMsg('rmsg', 'err_password_mismatch', 'err-msg');
    notify('err_password_mismatch', 'err');
    return;
  }
  var btn = $(isReg ? 'reg' : 'login');
  withBusy(btn, api('auth_' + act + '.php', {method: 'POST', headers: J, body: JSON.stringify({username: username, password: password})})
    .then(function (r) {
      if (r.ok) {
        $('p').value = ''; $('rp').value = ''; $('rp2').value = '';
        setMsg('msg', ''); setMsg('rmsg', '');
        notify(isReg ? 'ok_register' : 'ok_login', 'ok');
        show(false);
        renderSkeleton($('list'), 3);
        load();
      } else {
        err(msgId, r);
        notify('err_' + ((r.data && r.data.error) || 'generic'), 'err');
      }
    }));
}
function fillCats(){
  var cur = $('cg').value; $('cg').textContent = '';
  CATS.forEach(function (c) { var o = h('option', null, t('cat_' + c)); o.value = c; $('cg').appendChild(o); });
  if (cur) $('cg').value = cur;
}
function tabs(box, vals, cur, fn, lab, clsFn){
  box.textContent = '';
  vals.forEach(function (v) {
    var extra = clsFn ? ' ' + clsFn(v) : '';
    var b = h('button', 'chip' + extra + (v === cur ? ' on' : ''), lab ? lab(v) : v);
    b.type = 'button'; b.onclick = function () { fn(v); }; box.appendChild(b);
  });
}
function hasIncompleteSteps(steps){
  return (steps || []).some(function (s) { return !s.done; });
}
function openCompleteModal(item, opts){
  opts = opts || {};
  S.done = item.id;
  S.doneSave = opts.onSave || null;
  S.removePhoto = false;
  $('dlg-title').textContent = item.title;
  $('wyl').value = item.what_you_learn || '';
  $('ph').value = '';
  var hidePhoto = !!opts.hidePhoto;
  $('ph').hidden = hidePhoto;
  var phLabel = $('ph').previousElementSibling;
  if (phLabel && phLabel.tagName === 'LABEL') phLabel.hidden = hidePhoto;
  if (!hidePhoto && item.photo_url) {
    $('ph-prev').src = item.photo_url;
    $('ph-prev').hidden = false;
    $('ph-clear').hidden = false;
  } else {
    $('ph-prev').removeAttribute('src');
    $('ph-prev').hidden = true;
    $('ph-clear').hidden = true;
  }
  setMsg('cmsg', '');
  $('dlg').showModal();
}
function openDeleteModal(title, onConfirm){
  S.deleting = onConfirm;
  $('del-title').textContent = title;
  $('del-dlg').showModal();
}
function openViewModal(item, opts){
  opts = opts || {};
  S.viewing = item;
  S.viewEdit = opts.onEdit || null;
  $('view-title').textContent = item.title;
  var vc = $('view-cat');
  vc.className = 'badge cat-' + item.category;
  vc.textContent = t('cat_' + item.category);
  var noteEl = $('view-note');
  if (item.what_you_learn) {
    noteEl.textContent = item.what_you_learn;
    noteEl.className = '';
  } else {
    noteEl.textContent = t('no_note');
    noteEl.className = 'muted';
  }
  var vp = $('view-photo');
  if (item.photo_url) {
    vp.src = item.photo_url;
    vp.hidden = false;
  } else {
    vp.removeAttribute('src');
    vp.hidden = true;
  }
  $('view-dlg').showModal();
}
function draw(){
  var cy = new Date().getFullYear(), ys = [cy];
  S.items.forEach(function (i) { if (ys.indexOf(i.target_year) < 0) ys.push(i.target_year); });
  ys.sort();
  if (!S.year || ys.indexOf(S.year) < 0) S.year = cy;
  if (!$('yr').value) $('yr').value = S.year;
  tabs($('years'), ys.map(String), String(S.year), function (v) { S.year = +v; draw(); });
  var yearItems = S.items.filter(function (i) { return i.target_year === S.year; });
  var activeCount = yearItems.filter(function (i) { return !i.done; }).length;
  var doneCount = yearItems.filter(function (i) { return !!i.done; }).length;
  tabs($('status-tabs'), ['all', 'active', 'done'], S.status, function (v) { S.status = v; draw(); }, function (v) {
    var cnt = v === 'all' ? yearItems.length : (v === 'active' ? activeCount : doneCount);
    return t('status_' + v) + ' (' + cnt + ')';
  });
  tabs($('cats'), ['all'].concat(CATS), S.cat, function (v) { S.cat = v; draw(); }, function (v) { return t(v === 'all' ? 'all' : 'cat_' + v); }, function (v) { return v === 'all' ? 'cat-all' : 'cat-' + v; });
  var L = $('list'); L.textContent = '';
  var f = yearItems.filter(function (i) {
    var catOk = S.cat === 'all' || i.category === S.cat;
    var stOk = S.status === 'all' || (S.status === 'done' ? !!i.done : !i.done);
    return catOk && stOk;
  });
  if (!f.length) L.appendChild(h('p', 'muted empty-state', t('empty')));
  f.forEach(function (i) { L.appendChild(card(i)); });
}
function card(i){
  var c = h('article', 'pastel-card card item cat-' + i.category + (i.done ? ' done' : ''));
  var head = h('div', 'item-head');
  head.appendChild(h('h3', null, i.title));
  var badges = h('div', 'item-badges');
  if (i.done) badges.appendChild(h('span', 'badge done-pill', t('done_badge')));
  badges.appendChild(h('span', 'badge cat-' + i.category, t('cat_' + i.category)));
  head.appendChild(badges);
  c.appendChild(head);
  var st = (i.micro_steps || []).slice().sort(function (a, b) { return a.position - b.position; });
  if (st.length) {
    var ul = h('ul', 'steps');
    st.forEach(function (s) {
      var li = h('li'), lb = h('label', null, s.title), cb = document.createElement('input');
      cb.type = 'checkbox'; cb.checked = !!s.done;
      cb.onchange = function () {
        var prev = !!s.done;
        cb.disabled = true; cb.classList.add('control-busy');
        s.done = cb.checked;
        api('items_save.php', {method: 'POST', headers: J, body: JSON.stringify({action: 'toggle_step', item_id: i.id, step_id: s.id, done: cb.checked})}).then(function (r) {
          if (r.ok) { notify('ok_saved', 'ok'); }
          else { s.done = prev; cb.checked = prev; notify('err_generic', 'err'); }
        }).finally(function () { cb.disabled = false; cb.classList.remove('control-busy'); });
      };
      lb.insertBefore(cb, lb.firstChild); li.appendChild(lb); ul.appendChild(li);
    });
    c.appendChild(ul);
  }
  if (i.done) {
    var wylBox = h('div', 'learned-box');
    wylBox.appendChild(h('strong', null, t('learned') + ': '));
    wylBox.appendChild(h(i.what_you_learn ? 'span' : 'span', i.what_you_learn ? null : 'muted', i.what_you_learn || t('no_note')));
    c.appendChild(wylBox);
    if (i.photo_url) {
      var im = h('img', 'goal-photo');
      im.alt = i.title;
      im.loading = 'lazy';
      im.src = i.photo_url;
      im.onclick = function () { openViewModal(i); };
      im.onerror = function () { im.remove(); };
      c.appendChild(im);
    }
    var acts = h('div', 'card-actions');
    var vb = h('button', 'btn sm alt', t('view_memory')); vb.type = 'button';
    vb.onclick = function () { openViewModal(i); };
    var eb = h('button', 'btn sm', t('edit_memory')); eb.type = 'button';
    eb.onclick = function () { openCompleteModal(i); };
    var db = h('button', 'btn sm rose', t('delete')); db.type = 'button';
    db.onclick = function () {
      openDeleteModal(i.title, function () {
        setPanelBusy($('list'), true);
        withBusy($('del-yes'), api('items_save.php', {method: 'POST', headers: J, body: JSON.stringify({action: 'delete_item', item_id: i.id})}).then(function (r) {
          if (r.ok) { notify('ok_deleted', 'ok'); load(true); } else { setPanelBusy($('list'), false); err('amsg', r); }
        }).catch(function () { setPanelBusy($('list'), false); }));
      });
    };
    acts.appendChild(vb);
    acts.appendChild(eb);
    acts.appendChild(db);
    c.appendChild(acts);
  } else {
    var acts2 = h('div', 'card-actions');
    var b = h('button', 'btn sm', t('complete')); b.type = 'button';
    b.onclick = function () {
      if (hasIncompleteSteps(i.micro_steps)) { notify('err_steps_incomplete', 'err'); return; }
      openCompleteModal(i);
    };
    var db2 = h('button', 'btn sm rose', t('delete')); db2.type = 'button';
    db2.onclick = function () {
      openDeleteModal(i.title, function () {
        setPanelBusy($('list'), true);
        withBusy($('del-yes'), api('items_save.php', {method: 'POST', headers: J, body: JSON.stringify({action: 'delete_item', item_id: i.id})}).then(function (r) {
          if (r.ok) { notify('ok_deleted', 'ok'); load(true); } else { setPanelBusy($('list'), false); err('amsg', r); }
        }).catch(function () { setPanelBusy($('list'), false); }));
      });
    };
    acts2.appendChild(b);
    acts2.appendChild(db2);
    c.appendChild(acts2);
  }
  return c;
}

$('add').onsubmit = function (e) {
  e.preventDefault();
  var btn = $('add').querySelector('button');
  withBusy(btn, api('items_save.php', {method: 'POST', headers: J, body: JSON.stringify({title: $('tt').value, category: $('cg').value, target_year: +$('yr').value, steps: $('st').value.split('\n')})})
    .then(function (r) { if (r.ok) { setMsg('amsg', ''); S.year = +$('yr').value; $('tt').value = ''; $('st').value = ''; notify('ok_added', 'ok'); load(true); } else err('amsg', r); }));
};
$('cf').onsubmit = function (e) {
  e.preventDefault();
  var btn = $('cf').querySelector('button[data-i18n="save"]');
  if (S.doneSave) {
    withBusy(btn, S.doneSave($('wyl').value, $('ph').files[0] || null, S.removePhoto));
    return;
  }
  var fd = new FormData(); fd.append('id', S.done); fd.append('what_you_learn', $('wyl').value);
  if ($('ph').files[0]) fd.append('photo', $('ph').files[0]);
  else if (S.removePhoto) fd.append('remove_photo', '1');
  withBusy(btn, api('items_complete.php', {method: 'POST', body: fd}).then(function (r) { if (r.ok) { $('dlg').close(); notify('ok_completed', 'ok'); load(); } else err('cmsg', r); }));
};
$('cx').onclick = function () { $('dlg').close(); };
$('ph').onchange = function () {
  var f = $('ph').files[0];
  if (!f) return;
  S.removePhoto = false;
  var r = new FileReader();
  r.onload = function (ev) { $('ph-prev').src = ev.target.result; $('ph-prev').hidden = false; $('ph-clear').hidden = false; };
  r.readAsDataURL(f);
};
$('ph-clear').onclick = function () {
  $('ph').value = '';
  $('ph-prev').removeAttribute('src');
  $('ph-prev').hidden = true;
  $('ph-clear').hidden = true;
  S.removePhoto = true;
};
$('view-close').onclick = function () { $('view-dlg').close(); };
$('view-edit').onclick = function () { $('view-dlg').close(); if (S.viewEdit) { S.viewEdit(); } else if (S.viewing) { openCompleteModal(S.viewing); } };
$('del-no').onclick = function () { $('del-dlg').close(); S.deleting = null; };
$('del-yes').onclick = function () { $('del-dlg').close(); if (S.deleting) { var fn = S.deleting; S.deleting = null; fn(); } };
$('login').onclick = function () { auth('login'); };
$('reg').onclick = function () { auth('register'); };
$('go-reg').onclick = function () { setAuthView('register'); };
$('go-login').onclick = function () { setAuthView('login'); };
['u', 'p'].forEach(function (id) {
  $(id).addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); auth('login'); } });
});
['ru', 'rp', 'rp2'].forEach(function (id) {
  $(id).addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); auth('register'); } });
});
$('out').onclick = function () { withBusy($('out'), api('auth_logout.php', {method: 'POST'}).then(function () { S.items = []; stopBell(); coopStop(); show(true); notify('ok_logout', 'ok'); })); };
$('lang-id').onclick = function () { setLanguage('id'); };
$('lang-en').onclick = function () { setLanguage('en'); };
$('theme').onclick = toggleTheme;
document.addEventListener('langchange', function () {
  fillCats();
  drawMode(); renderBellNotifications($('bell'), B);
  if (!$('app').hidden) draw();
  if (!$('coop').hidden) renderCoopWorkspace($('coop'), C);
});
initTheme();
var saved = null; try { saved = localStorage.getItem('lwd_lang'); } catch (e) {}
setLanguage(saved || 'id');
// Keep the login form from flashing while the existing session is checked.
$('auth').hidden = true;
$('boot-loading').hidden = false;
renderSkeleton($('boot-loading'), 2);
load();
