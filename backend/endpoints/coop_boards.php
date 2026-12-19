<?php
require __DIR__.'/../config/env.php';
require __DIR__.'/../config/db.php';
require __DIR__.'/../middleware/auth.php';
require __DIR__.'/../middleware/coop.php';
$u = requireAuthenticatedUser(); $uid = $u['id'];
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (empty($_GET['id'])) {
        $r = supabaseQuery('board_members', ['user_id' => 'eq.' . $uid, 'select' => 'boards(id,name,owner_id)']);
        $bs = [];
        foreach ((array)$r['data'] as $m) if (!empty($m['boards'])) $bs[] = $m['boards'];
        jsonResponse(200, ['boards' => $bs]);
    }
    $id = $_GET['id'];
    if (!isMember($uid, $id)) jsonResponse(403, ['error' => 'forbidden']);
    $b = supabaseQuery('boards', ['id' => 'eq.' . $id, 'select' => 'id,name,owner_id']);
    $m = supabaseQuery('board_members', ['board_id' => 'eq.' . $id, 'select' => 'user_id,users(username)']);
    $it = supabaseQuery('board_items', ['board_id' => 'eq.' . $id, 'select' => '*,board_steps(*)', 'order' => 'created_at.asc', 'board_steps.order' => 'position.asc']);
    $lg = supabaseQuery('coop_activity_logs', ['board_id' => 'eq.' . $id, 'select' => 'id,user_id,action,detail,created_at,users(username)', 'order' => 'created_at.desc', 'limit' => 30]);
    $ch = supabaseQuery('cheers', ['board_id' => 'eq.' . $id, 'select' => 'activity_id,user_id,users(username)', 'order' => 'created_at.asc']);
    $cheers = isset($ch['data']) ? (array)$ch['data'] : [];
    foreach ($cheers as &$cheer) $cheer['mine'] = isset($cheer['user_id']) && $cheer['user_id'] === $uid;
    unset($cheer);
    if (empty($b['data'][0])) jsonResponse(404, ['error' => 'not_found']);
    jsonResponse(200, ['board' => $b['data'][0], 'members' => $m['data'], 'items' => $it['data'], 'logs' => $lg['data'], 'cheers' => $cheers]);
}
requireMethod('POST');
$i = input(); $a = isset($i['action']) ? $i['action'] : '';
if ($a === 'create_board') {
    $n = trim(isset($i['name']) ? $i['name'] : '');
    if ($n === '' || strlen($n) > 80) jsonResponse(422, ['error' => 'invalid']);
    $r = supabaseQuery('boards', [], 'POST', ['name' => $n, 'owner_id' => $uid]);
    if (empty($r['data'][0]['id'])) jsonResponse(500, ['error' => 'generic']);
    $id = $r['data'][0]['id'];
    supabaseQuery('board_members', [], 'POST', ['board_id' => $id, 'user_id' => $uid]);
    logActivity($id, $uid, 'board_created', $n);
    if (!empty($i['username'])) sendInvite($u, $i['username'], $id);
    jsonResponse(201, ['id' => $id]);
}
if ($a === 'add_member') {
    sendInvite($u, isset($i['username']) ? $i['username'] : '', isset($i['board_id']) ? $i['board_id'] : '');
    jsonResponse(201, ['ok' => true]);
}
if ($a === 'delete_board') {
    $bid = isset($i['board_id']) ? $i['board_id'] : '';
    if (!isUuid($bid)) jsonResponse(422, ['error' => 'invalid']);
    $b = supabaseQuery('boards', ['id' => 'eq.' . $bid, 'select' => 'id,owner_id']);
    if (empty($b['data'][0])) jsonResponse(404, ['error' => 'not_found']);
    if ($b['data'][0]['owner_id'] !== $uid) jsonResponse(403, ['error' => 'forbidden']);
    $r = supabaseQuery('boards', ['id' => 'eq.' . $bid, 'owner_id' => 'eq.' . $uid], 'DELETE');
    if ($r['status'] === 0 || $r['status'] >= 300) jsonResponse(500, ['error' => 'generic']);
    jsonResponse(200, ['ok' => true]);
}
jsonResponse(422, ['error' => 'invalid']);
