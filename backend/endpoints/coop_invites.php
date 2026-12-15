<?php
require __DIR__.'/../config/env.php';
require __DIR__.'/../config/db.php';
require __DIR__.'/../middleware/auth.php';
require __DIR__.'/../middleware/coop.php';
$u = requireAuthenticatedUser(); $uid = $u['id'];
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (isset($_GET['q'])) {
        $q = strtolower(trim($_GET['q']));
        if (!preg_match('/^[a-z0-9_]{1,20}$/', $q)) jsonResponse(200, ['users' => []]);
        $r = supabaseQuery('users', ['username' => 'ilike.' . $q . '*', 'id' => 'neq.' . $uid, 'select' => 'username', 'limit' => 5]);
        jsonResponse(200, ['users' => $r['status'] < 300 ? $r['data'] : []]);
    }
    $r = supabaseQuery('invites', ['or' => '(sender_id.eq.' . $uid . ',receiver_id.eq.' . $uid . ')',
        'select' => 'id,status,board_id,sender_id,receiver_id,boards(name),sender:users!invites_sender_id_fkey(username),receiver:users!invites_receiver_id_fkey(username)',
        'order' => 'created_at.desc', 'limit' => 30]);
    jsonResponse(200, ['invites' => $r['status'] < 300 ? $r['data'] : []]);
}
requireMethod('POST');
$i = input(); $a = isset($i['action']) ? $i['action'] : '';
if ($a === 'send') {
    $id = sendInvite($u, isset($i['username']) ? $i['username'] : '', isset($i['board_id']) ? $i['board_id'] : '');
    jsonResponse(201, ['id' => $id]);
}
$iid = isset($i['invite_id']) ? $i['invite_id'] : '';
if (!isUuid($iid)) jsonResponse(422, ['error' => 'invalid']);
$r = supabaseQuery('invites', ['id' => 'eq.' . $iid, 'select' => '*', 'limit' => 1]);
$inv = isset($r['data'][0]) ? $r['data'][0] : null;
if (!$inv || ($inv['sender_id'] !== $uid && $inv['receiver_id'] !== $uid)) jsonResponse(404, ['error' => 'not_found']);
$new = inviteTransition($inv['status'], $a, $inv['sender_id'] === $uid);
if (!$new) jsonResponse(409, ['error' => 'invalid_state']);
// Atomik: hanya berhasil bila status MASIH pending (accept vs cancel bersamaan -> salah satu kalah).
$c = supabaseQuery('invites', ['id' => 'eq.' . $iid, 'status' => 'eq.pending'], 'PATCH', ['status' => $new, 'updated_at' => nowTs()]);
if ($c['status'] >= 300 || empty($c['data'][0])) jsonResponse(409, ['error' => 'invalid_state']);
$d = ['u' => $u['username'], 'b' => boardName($inv['board_id'])];
if ($new === 'accepted') {
    supabaseQuery('board_members', [], 'POST', ['board_id' => $inv['board_id'], 'user_id' => $uid]);
    logActivity($inv['board_id'], $uid, 'member_joined', $u['username']);
    notify($inv['sender_id'], 'invite_accepted', $d);
} elseif ($new === 'rejected') notify($inv['sender_id'], 'invite_rejected', $d);
else notify($inv['receiver_id'], 'invite_canceled', $d);
jsonResponse(200, ['status' => $new]);
