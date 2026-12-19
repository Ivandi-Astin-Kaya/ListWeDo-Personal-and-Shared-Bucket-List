var C = {boards: [], id: null, data: null, invites: [], found: [], q: '', msgKey: '', timer: null};
function logText(l){
  return t('log_' + l.action).replace('{u}', (l.users && l.users.username) || '').replace('{d}', l.detail || '');
}
function coopSetBusy(box, busy){
  if (!box) return;
  box.classList.toggle('panel-busy', !!busy);
  if (busy) box.setAttribute('aria-busy', 'true'); else box.removeAttribute('aria-busy');
}
function coopLoad(showBusy){
  var box = $('coop');
  if (showBusy && C.data) coopSetBusy(box, true);
  if (!C.data && $('coop') && !$('coop').hidden) {
    var sk = h('div', 'grid');
    renderSkeleton(sk, 3);
    $('coop').textContent = '';
    $('coop').appendChild(sk);
  }
  return Promise.all([api('coop_boards.php'), api('coop_invites.php')]).then(function (a) {
    C.boards = a[0].data.boards || []; C.invites = a[1].data.invites || [];
    if (C.id && !C.boards.some(function (b) { return b.id === C.id; })) C.id = null;
    if (!C.id && C.boards.length) C.id = C.boards[0].id;
    if (!C.id) { C.data = null; return; }
    return api('coop_boards.php?id=' + C.id).then(function (r) { C.data = r.ok ? r.data : null; });
  }).then(function () { coopSetBusy(box, false); renderCoopWorkspace(box, C); }).catch(function () { coopSetBusy(box, false); });
}
function coopAct(file, body, okFn, btn){
  if (!btn) coopSetBusy($('coop'), true);
  var action = api(file, {method: 'POST', headers: J, body: JSON.stringify(body)}).then(function (r) {
    C.msgKey = r.ok ? '' : ('err_' + ((r.data && r.data.error) || 'generic'));
    if (r.ok && okFn) okFn(r);
    return coopLoad(true);
  }).catch(function () { coopSetBusy($('coop'), false); });
  return btn ? withBusy(btn, action) : action;
}
function act(st, it, body, okFn){
  body.board_id = st.id; body.item_id = it.id; body.expected_updated_at = it.updated_at;
  return coopAct('coop_board_actions.php', body, okFn);
}
function renderCoopWorkspace(box, st){
  box.textContent = '';
  if (st.msgKey) {
    var errEl = h('p', 'msg err-msg', t(st.msgKey));
    errEl.setAttribute('data-i18n-msg', st.msgKey);
    box.appendChild(errEl);
  }
  var P = h('section', 'pastel-card card'); P.appendChild(h('h3', null, t('inv_title')));
  if (!st.invites.length) P.appendChild(h('p', 'muted', t('no_inv')));
  st.invites.slice(0, 8).forEach(function (i) {
    var mine = i.sender && i.sender.username === ME, row = h('div', 'row');
    var peer = mine ? (i.receiver ? i.receiver.username : '') : (i.sender ? i.sender.username : '');
    row.appendChild(h('span', null, peer + ' / ' + (i.boards ? i.boards.name : '') + ' / ' + t('st_' + i.status)));
    if (i.status === 'pending') (mine ? [['cancel', 'cancel_inv']] : [['accept', 'accept'], ['reject', 'reject']]).forEach(function (a) {
      var b = h('button', 'btn sm' + (a[0] === 'accept' ? '' : ' alt'), t(a[1])); b.type = 'button';
      b.onclick = function () { coopAct('coop_invites.php', {action: a[0], invite_id: i.id}, null, b); };
      row.appendChild(b);
    });
    P.appendChild(row);
  });
  box.appendChild(P);
  // Buat board
  var F = h('form', 'pastel-card card'), ni = h('input');
  ni.placeholder = t('board_name_ph'); ni.required = true; ni.maxLength = 80;
  F.appendChild(ni); F.appendChild(h('button', 'btn', t('create_board')));
  F.onsubmit = function (e) { e.preventDefault(); coopAct('coop_boards.php', {action: 'create_board', name: ni.value}, function (r) { C.id = r.data.id; }, F.querySelector('button')); };
  box.appendChild(F);
  if (!st.boards.length) { box.appendChild(h('p', 'muted', t('no_boards'))); return; }
  var names = {}; st.boards.forEach(function (b) { names[b.id] = b.name; });
  var nav = h('nav', 'tabs');
  tabs(nav, st.boards.map(function (b) { return b.id; }), st.id, function (v) { st.id = v; return coopLoad(); }, function (v) { return names[v]; });
  box.appendChild(nav);
  var D = st.data; if (!D) return;
  // Anggota + cari username
  var M = h('section', 'pastel-card card');
  var mHead = h('div', 'item-head');
  mHead.appendChild(h('p', null, t('members') + ': ' + D.members.map(function (m) { return m.users ? m.users.username : ''; }).join(', ')));
  var isOwner = D.board && D.members.some(function (m) { return m.user_id === D.board.owner_id && m.users && m.users.username === ME; });
  if (isOwner) {
    var delB = h('button', 'btn sm rose', t('delete_board')); delB.type = 'button';
    delB.onclick = function () {
      openDeleteModal(D.board.name, function () {
        return coopAct('coop_boards.php', {action: 'delete_board', board_id: st.id}, function () {
          C.id = null;
          notify('ok_board_deleted', 'ok');
        });
      });
    };
    mHead.appendChild(delB);
  }
  M.appendChild(mHead);
  var sr = h('div', 'row'), si = h('input'), sb = h('button', 'btn sm', t('search'));
  si.placeholder = t('search_ph'); si.maxLength = 20; si.value = st.q || ''; sb.type = 'button';
  sb.onclick = function () {
    withBusy(sb, api('coop_invites.php?q=' + encodeURIComponent(si.value)).then(function (r) { st.found = (r.data && r.data.users) || []; st.q = si.value; renderCoopWorkspace(box, st); }));
  };
  sr.appendChild(si); sr.appendChild(sb);
  st.found.forEach(function (f) {
    var b = h('button', 'chip', t('invite') + ' ' + f.username); b.type = 'button';
    b.onclick = function () { st.found = []; st.q = ''; coopAct('coop_invites.php', {action: 'send', username: f.username, board_id: st.id}, null, b); };
    sr.appendChild(b);
  });
  M.appendChild(sr); box.appendChild(M);
  // Tambah target
  var A = h('form', 'pastel-card card'), ai = h('input'), ac = h('select'), ms = h('select'), ss = h('select'), at = h('textarea');
  ai.placeholder = t('add_item_ph'); ai.required = true; ai.maxLength = 200; at.rows = 2; at.placeholder = t('steps_ph');
  CATS.forEach(function (c) { var o = h('option', null, t('cat_' + c)); o.value = c; ac.appendChild(o); });
  [['small','size_small'],['medium','size_medium'],['large','size_large'],['epic','size_epic']].forEach(function (x) { var o = h('option', null, t(x[1])); o.value = x[0]; ms.appendChild(o); });
  [['small','size_small'],['medium','size_medium'],['large','size_large']].forEach(function (x) { var o = h('option', null, t(x[1])); o.value = x[0]; ss.appendChild(o); });
  A.appendChild(ai); A.appendChild(ac); A.appendChild(h('label', 'field-label', t('quest_size'))); A.appendChild(ms); A.appendChild(h('label', 'field-label', t('side_size'))); A.appendChild(ss); A.appendChild(at); A.appendChild(h('button', 'btn', t('add')));
  A.onsubmit = function (e) { e.preventDefault(); coopAct('coop_board_actions.php', {action: 'add_item', board_id: st.id, title: ai.value, category: ac.value, target_year: new Date().getFullYear(), main_xp_size: ms.value, side_xp_size: ss.value, steps: at.value.split('\n')}, null, A.querySelector('button')); };
  box.appendChild(A);
  // Target
  var G = h('div', 'grid');
  D.items.forEach(function (it) {
    var c = h('article', 'pastel-card card item cat-' + it.category + (it.done ? ' done' : ''));
    var head = h('div', 'item-head');
    head.appendChild(h('h3', null, it.title));
    var badges = h('div', 'item-badges');
    if (it.done) badges.appendChild(h('span', 'badge done-pill', t('done_badge')));
    badges.appendChild(h('span', 'badge cat-' + it.category, t('cat_' + it.category)));
    head.appendChild(badges);
    c.appendChild(head);

    var steps = (it.board_steps || []).slice().sort(function (a, b) { return a.position - b.position; });
    if (steps.length) {
      var completedSteps = steps.filter(function (s) { return !!s.done; }).length;
      var progress = h('div', 'quest-progress');
      progress.appendChild(h('span', null, completedSteps + '/' + steps.length + ' ' + t('side_quest_short')));
      var progressTrack = h('div', 'xp-track'), progressFill = h('span'); progressFill.style.width = (100 * completedSteps / steps.length) + '%';
      progressTrack.appendChild(progressFill); progress.appendChild(progressTrack); c.appendChild(progress);
      var ul = h('ul', 'steps');
      steps.forEach(function (s) {
        var li = h('li'), lb = h('label', null, s.title), sc = document.createElement('input');
        sc.type = 'checkbox'; sc.checked = !!s.done; sc.disabled = !!it.done;
        sc.onchange = function () {
          var prev = !!s.done;
          s.done = sc.checked;
          act(st, it, {action: 'update_micro_step', step_id: s.id, done: sc.checked}, function (r) { if (sc.checked) showXpFeedback(r.data.xp, levelUpInfo(r.data.xp)); }).then(function () {
            if (C.msgKey) { s.done = prev; sc.checked = prev; }
          });
        };
        lb.insertBefore(sc, lb.firstChild); li.appendChild(lb);
        var marker = focusMarker(s.id, 'board');
        if (marker) li.appendChild(marker);
        li.appendChild(focusControl(s.id, 'board', !!s.done || !!it.done)); ul.appendChild(li);
      });
      c.appendChild(ul);
    }

    var openCoopComplete = function (actionName) {
      openCompleteModal(it, {
        hidePhoto: false,
        onSave: function (wyl, photoFile, removePhoto) {
          var fd = new FormData();
          fd.append('action', actionName);
          fd.append('board_id', st.id);
          fd.append('item_id', it.id);
          fd.append('expected_updated_at', it.updated_at);
          fd.append('what_you_learn', wyl);
          if (actionName === 'toggle_complete') fd.append('done', '1');
          if (photoFile) fd.append('photo', photoFile);
          else if (removePhoto) fd.append('remove_photo', '1');
          coopSetBusy($('coop'), true);
          return api('coop_board_actions.php', {method: 'POST', body: fd}).then(function (r) {
            if (r.ok) {
              $('dlg').close();
              notify(actionName === 'toggle_complete' ? 'ok_completed' : 'ok_saved', 'ok');
              if (actionName === 'toggle_complete' || (r.data.xp && r.data.xp.achievements && r.data.xp.achievements.length)) showXpFeedback(r.data.xp, levelUpInfo(r.data.xp));
              return coopLoad(true);
            } else {
              coopSetBusy($('coop'), false);
              setMsg('cmsg', 'err_' + ((r.data && r.data.error) || 'generic'), 'err-msg');
            }
          }).catch(function () { coopSetBusy($('coop'), false); });
        }
      });
    };

    if (it.done) {
      var wylBox = h('div', 'learned-box');
      wylBox.appendChild(h('strong', null, t('learned') + ': '));
      wylBox.appendChild(h('span', it.what_you_learn ? null : 'muted', it.what_you_learn || t('no_note')));
      c.appendChild(wylBox);
      if (it.photo_url) {
        var im = h('img', 'goal-photo');
        im.alt = it.title;
        im.loading = 'lazy';
        im.src = it.photo_url;
        im.onclick = function () { openViewModal(it, {onEdit: function () { openCoopComplete('save_what_you_learn'); }}); };
        im.onerror = function () { im.remove(); };
        c.appendChild(im);
      }

      var acts = h('div', 'card-actions');
      var vb = h('button', 'btn sm alt', t('view_memory')); vb.type = 'button';
      vb.onclick = function () { openViewModal(it, {onEdit: function () { openCoopComplete('save_what_you_learn'); }}); };
      var eb = h('button', 'btn sm', t('edit_memory')); eb.type = 'button';
      eb.onclick = function () { openCoopComplete('save_what_you_learn'); };
      var db = h('button', 'btn sm rose', t('delete')); db.type = 'button';
      db.onclick = function () { openDeleteModal(it.title, function () { return act(st, it, {action: 'delete_item'}).then(function () { notify('ok_deleted', 'ok'); }); }); };
      acts.appendChild(vb); acts.appendChild(eb); acts.appendChild(db);
      c.appendChild(acts);
    } else {
      var acts2 = h('div', 'card-actions');
      var b = h('button', 'btn sm', t('complete')); b.type = 'button';
      b.classList.toggle('ready', !hasIncompleteSteps(it.board_steps));
      b.onclick = function () {
        openCoopComplete('toggle_complete');
      };
      var db2 = h('button', 'btn sm rose', t('delete')); db2.type = 'button';
      db2.onclick = function () { openDeleteModal(it.title, function () { return act(st, it, {action: 'delete_item'}).then(function () { notify('ok_deleted', 'ok'); }); }); };
      acts2.appendChild(b); acts2.appendChild(db2);
      c.appendChild(acts2);
    }
    G.appendChild(c);
  });
  box.appendChild(G);
  // Jejak aktivitas
  var L = h('section', 'pastel-card card'); L.appendChild(h('h3', null, t('log_title')));
  var ul2 = h('ul', 'log');
  D.logs.forEach(function (l) { ul2.appendChild(h('li', null, new Date(l.created_at).toLocaleString(LANG === 'id' ? 'id-ID' : 'en-US') + ' · ' + logText(l))); });
  Array.prototype.forEach.call(ul2.children, function (li, index) {
    var log = D.logs[index];
    if (!log || (log.action !== 'item_done' && log.action !== 'step_completed')) return;
    var cheers = (D.cheers || []).filter(function (c) { return c.activity_id === log.id; });
    var mine = cheers.some(function (c) { return !!c.mine; });
    var react = h('button', 'cheer-toggle' + (mine ? ' on' : ''), t('cheer') + ' ' + cheers.length);
    react.type = 'button'; react.setAttribute('aria-pressed', mine ? 'true' : 'false');
    react.title = cheers.map(function (c) { return c.users && c.users.username; }).filter(Boolean).join(', ');
    react.onclick = function () { withBusy(react, api('cheers.php', {method:'POST', headers:J, body:JSON.stringify({board_id:st.id,activity_id:log.id})}).then(function (r) { if (r.ok) return coopLoad(true); })); };
    li.appendChild(react);
  });
  L.appendChild(ul2); box.appendChild(L);
  updateFocusSummary();
}
function coopStart(){
  if (C.timer) return;
  C.timer = setInterval(function () {
    var a = document.activeElement;
    if (document.hidden || $('coop').hidden || (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && $('coop').contains(a))) return;
    coopLoad();
  }, 15000);
}
function coopStop(){ clearInterval(C.timer); C.timer = null; C.id = null; C.data = null; C.msgKey = ''; }
