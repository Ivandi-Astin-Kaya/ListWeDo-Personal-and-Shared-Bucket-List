<?php
function nowTs(){ return (new DateTime('now', new DateTimeZone('UTC')))->format('Y-m-d\TH:i:s.u\Z'); }
// Transisi undangan: hanya 'pending' yang boleh berubah; pengirim hanya cancel, penerima hanya accept/reject.
function inviteTransition($status, $action, $isSender){
    if ($status !== 'pending') return null;
    if ($isSender) return $action === 'cancel' ? 'canceled' : null;
    if ($action === 'accept') return 'accepted';
    if ($action === 'reject') return 'rejected';
    return null;
}
function casParams($iid, $bid, $exp){ return ['id' => 'eq.' . $iid, 'board_id' => 'eq.' . $bid, 'updated_at' => 'eq.' . $exp]; }
// Compare-and-set atomik di DB: gagal (409) bila updated_at sudah berubah.
function casItem($bid, $iid, $exp, array $f){
    if (!isUuid($iid) || !is_string($exp) || $exp === '') jsonResponse(422, ['error' => 'invalid']);
    $f['updated_at'] = nowTs();
    $r = supabaseQuery('board_items', casParams($iid, $bid, $exp), 'PATCH', $f);
    if ($r['status'] < 300 && !empty($r['data'][0])) return $r['data'][0];
    $c = supabaseQuery('board_items', ['id' => 'eq.' . $iid, 'board_id' => 'eq.' . $bid]);
    if (empty($c['data'][0])) jsonResponse(404, ['error' => 'not_found']);
    jsonResponse(409, ['error' => 'conflict', 'item' => $c['data'][0]]);
}
function findUser($name){
    $n = strtolower(trim((string)$name));
    if (!preg_match('/^[a-z0-9_]{3,20}$/', $n)) return null;
    $r = supabaseQuery('users', ['username' => 'eq.' . $n, 'select' => 'id,username', 'limit' => 1]);
    return isset($r['data'][0]['id']) ? $r['data'][0] : null;
}
function isMember($uid, $bid){
    if (!isUuid($bid)) return false;
    $r = supabaseQuery('board_members', ['board_id' => 'eq.' . $bid, 'user_id' => 'eq.' . $uid, 'select' => 'user_id']);
    return !empty($r['data'][0]);
}
function boardName($bid){ $r = supabaseQuery('boards', ['id' => 'eq.' . $bid, 'select' => 'name']); return isset($r['data'][0]['name']) ? $r['data'][0]['name'] : ''; }
function notify($uid, $type, array $d){ supabaseQuery('notifications', [], 'POST', ['user_id' => $uid, 'type' => $type, 'data' => $d]); }
function notifyMembers($bid, $except, $type, array $d){
    $r = supabaseQuery('board_members', ['board_id' => 'eq.' . $bid, 'select' => 'user_id']);
    foreach ((array)$r['data'] as $m) if (isset($m['user_id']) && $m['user_id'] !== $except) notify($m['user_id'], $type, $d);
}
function logActivity($bid, $uid, $act, $detail = ''){ supabaseQuery('coop_activity_logs', [], 'POST', ['board_id' => $bid, 'user_id' => $uid, 'action' => $act, 'detail' => substr((string)$detail, 0, 200)]); }
function validItem(array $i){
    $t = trim(isset($i['title']) ? $i['title'] : '');
    $c = isset($i['category']) ? $i['category'] : '';
    $y = (int)(isset($i['target_year']) ? $i['target_year'] : date('Y'));
    $size = isset($i['main_xp_size']) ? $i['main_xp_size'] : 'medium';
    if ($t === '' || strlen($t) > 200 || !in_array($c, categories(), true) || $y < 2000 || $y > 2100 || !in_array($size, ['small','medium','large','epic'], true)) jsonResponse(422, ['error' => 'invalid']);
    return [$t, $c, $y, $size];
}
function cleanSteps(array $i){
    $s = isset($i['steps']) && is_array($i['steps']) ? $i['steps'] : [];
    return array_map(function ($x) { return substr($x, 0, 200); }, array_values(array_filter(array_map('trim', $s), 'strlen')));
}
function sendInvite(array $u, $name, $bid){
    if (!isMember($u['id'], $bid)) jsonResponse(403, ['error' => 'forbidden']);
    $t = findUser($name);
    if (!$t) jsonResponse(404, ['error' => 'not_found']);
    if ($t['id'] === $u['id']) jsonResponse(422, ['error' => 'invalid']);
    if (isMember($t['id'], $bid)) jsonResponse(409, ['error' => 'already_member']);
    $p = supabaseQuery('invites', ['board_id' => 'eq.' . $bid, 'receiver_id' => 'eq.' . $t['id'], 'status' => 'eq.pending', 'select' => 'id']);
    if (!empty($p['data'][0])) jsonResponse(409, ['error' => 'already_invited']);
    $r = supabaseQuery('invites', [], 'POST', ['board_id' => $bid, 'sender_id' => $u['id'], 'receiver_id' => $t['id']]);
    if (empty($r['data'][0]['id'])) jsonResponse(500, ['error' => 'generic']);
    notify($t['id'], 'invite_sent', ['u' => $u['username'], 'b' => boardName($bid)]);
    logActivity($bid, $u['id'], 'invite_sent', $t['username']);
    return $r['data'][0]['id'];
}
