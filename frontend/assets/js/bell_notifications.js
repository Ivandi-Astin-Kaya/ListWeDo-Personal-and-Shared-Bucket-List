var B = {count: 0, items: [], open: false, timer: null};
function bellBadgeText(n){ return n > 0 ? (n > 99 ? '99+' : String(n)) : ''; }
function notifText(n){
  var d = n.data || {};
  return t('n_' + n.type).replace('{u}', d.u || '').replace('{b}', d.b || '').replace('{t}', d.t || '');
}
function renderBellNotifications(box, st){
  if (!box) return;
  box.textContent = '';
  var b = h('button', 'btn sm bell' + (st.open ? ' on' : ''), t('notif'));
  b.type = 'button';
  b.setAttribute('aria-label', t('notif'));
  b.setAttribute('aria-expanded', st.open ? 'true' : 'false');
  var txt = bellBadgeText(st.count);
  if (txt) b.appendChild(h('span', 'badge-dot', txt));
  b.onclick = function () {
    st.open = !st.open;
    var visibleButton = renderBellNotifications(box, st);
    if (st.open && st.count > 0) withBusy(visibleButton, api('notifications.php', {method: 'POST', headers: J, body: '{}'}).then(function () {
      st.count = 0;
      renderBellNotifications(box, st);
    }));
  };
  box.appendChild(b);
  if (st.open) {
    var dr = h('div', 'drop pastel-card');
    dr.appendChild(h('div', 'drop-head', t('notif')));
    if (!st.items.length) dr.appendChild(h('p', 'muted', t('no_notif')));
    st.items.forEach(function (n) { dr.appendChild(h('p', n.is_read ? 'notif-item' : 'notif-item unread', notifText(n))); });
    box.appendChild(dr);
  }
  return b;
}
function pollBell(){
  if (typeof document !== 'undefined' && document.hidden) return;
  api('notifications.php').then(function (r) {
    if (!r.ok) return;
    B.count = r.data.unread_count || 0; B.items = r.data.notifications || []; renderBellNotifications($('bell'), B);
  });
}
function startBell(){ if (!B.timer) { pollBell(); B.timer = setInterval(pollBell, 20000); } }
function stopBell(){ clearInterval(B.timer); B.timer = null; B.count = 0; B.items = []; B.open = false; }
