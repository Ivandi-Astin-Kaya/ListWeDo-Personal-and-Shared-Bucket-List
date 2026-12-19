<?php
require __DIR__ . '/../config/env.php';
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../middleware/auth.php';
require __DIR__ . '/../middleware/coop.php';
requireMethod('POST');
$u = requireAuthenticatedUser();
$i = input();
$bid = isset($i['board_id']) ? $i['board_id'] : '';
$aid = isset($i['activity_id']) ? $i['activity_id'] : '';
if (!isUuid($bid) || !isUuid($aid) || !isMember($u['id'], $bid)) jsonResponse(403, ['error' => 'forbidden']);
$activity = supabaseQuery('coop_activity_logs', ['id' => 'eq.' . $aid, 'board_id' => 'eq.' . $bid,
    'select' => 'id,user_id,action,detail', 'limit' => 1]);
if (empty($activity['data'][0]) || !in_array($activity['data'][0]['action'], ['item_done','step_completed'], true)) jsonResponse(404, ['error' => 'not_found']);
$old = supabaseQuery('cheers', ['activity_id' => 'eq.' . $aid, 'user_id' => 'eq.' . $u['id'], 'select' => 'id', 'limit' => 1]);
if (!empty($old['data'][0]['id'])) {
    supabaseQuery('cheers', ['id' => 'eq.' . $old['data'][0]['id']], 'DELETE');
    $cheered = false;
} else {
    $add = supabaseQuery('cheers', [], 'POST', ['board_id' => $bid, 'activity_id' => $aid, 'user_id' => $u['id']]);
    if ($add['status'] === 0 || $add['status'] >= 300) jsonResponse(500, ['error' => 'generic']);
    $cheered = true;
    $owner = $activity['data'][0]['user_id'];
    if ($owner && $owner !== $u['id']) notify($owner, 'cheer', ['u' => $u['username'], 't' => $activity['data'][0]['detail']]);
}
$all = supabaseQuery('cheers', ['activity_id' => 'eq.' . $aid, 'select' => 'id']);
jsonResponse(200, ['cheered' => $cheered, 'count' => count((array)$all['data'])]);
