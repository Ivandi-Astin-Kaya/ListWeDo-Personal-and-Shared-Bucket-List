<?php
require __DIR__ . '/../config/env.php';
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../middleware/auth.php';
$u = requireAuthenticatedUser();
$z = supabaseQuery('users', ['id' => 'eq.' . $u['id'], 'select' => 'timezone', 'limit' => 1]);
$name = !empty($z['data'][0]['timezone']) ? $z['data'][0]['timezone'] : 'Asia/Jakarta';
try { $zone = new DateTimeZone($name); } catch (Exception $e) { $zone = new DateTimeZone('Asia/Jakarta'); }
$today = new DateTime('today', $zone);
$todayKey = $today->format('Y-m-d');
function expandFocusRows($rows){
    $result = [];
    foreach ((array)$rows as $f) {
        $id = $f['side_quest_id'];
        if ($f['quest_type'] === 'personal') {
            $s = supabaseQuery('micro_steps', ['id' => 'eq.' . $id, 'select' => 'id,title,done,closed_without_xp,item_id,items(id,title,done,target_year)', 'limit' => 1]);
            if (empty($s['data'][0])) continue;
            $step = $s['data'][0]; $parent = isset($step['items']) ? $step['items'] : [];
            $f['title'] = $step['title']; $f['done'] = !empty($step['done']); $f['closed_without_xp'] = !empty($step['closed_without_xp']); $f['parent_title'] = isset($parent['title']) ? $parent['title'] : '';
            $f['item_id'] = $step['item_id']; $f['parent_done'] = !empty($parent['done']); $f['target_year'] = isset($parent['target_year']) ? $parent['target_year'] : null;
        } else {
            $s = supabaseQuery('board_steps', ['id' => 'eq.' . $id, 'select' => 'id,title,done,closed_without_xp,board_item_id,board_items(id,title,done,board_id,updated_at)', 'limit' => 1]);
            if (empty($s['data'][0])) continue;
            $step = $s['data'][0]; $parent = isset($step['board_items']) ? $step['board_items'] : [];
            $f['title'] = $step['title']; $f['done'] = !empty($step['done']); $f['closed_without_xp'] = !empty($step['closed_without_xp']); $f['parent_title'] = isset($parent['title']) ? $parent['title'] : '';
            $f['item_id'] = $step['board_item_id']; $f['parent_done'] = !empty($parent['done']); $f['board_id'] = isset($parent['board_id']) ? $parent['board_id'] : '';
            $f['expected_updated_at'] = isset($parent['updated_at']) ? $parent['updated_at'] : '';
        }
        $result[] = $f;
    }
    return $result;
}
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $yesterday = clone $today; $yesterday->modify('-1 day');
    $now = supabaseQuery('focus_today', ['user_id' => 'eq.' . $u['id'], 'local_date' => 'eq.' . $todayKey,
        'select' => 'side_quest_id,quest_type', 'order' => 'created_at.asc']);
    $old = supabaseQuery('focus_today', ['user_id' => 'eq.' . $u['id'], 'local_date' => 'eq.' . $yesterday->format('Y-m-d'),
        'select' => 'side_quest_id,quest_type', 'order' => 'created_at.asc']);
    jsonResponse(200, ['today' => expandFocusRows($now['data']), 'suggestions' => expandFocusRows($old['data'])]);
}
requireMethod('POST');
$i = input();
$id = isset($i['side_quest_id']) ? $i['side_quest_id'] : '';
$type = isset($i['quest_type']) ? $i['quest_type'] : '';
if (!isUuid($id) || !in_array($type, ['personal','board'], true)) jsonResponse(422, ['error' => 'invalid']);
$r = supabaseRpc('set_focus_today', ['p_user_id' => $u['id'], 'p_side_quest_id' => $id, 'p_quest_type' => $type,
    'p_selected' => !empty($i['selected'])]);
if ($r['status'] >= 300) {
    $message = isset($r['data']['message']) ? $r['data']['message'] : '';
    if (strpos($message, 'focus_limit') !== false) jsonResponse(422, ['error' => 'focus_limit']);
    if (strpos($message, 'not_found') !== false) jsonResponse(404, ['error' => 'not_found']);
    jsonResponse(500, ['error' => 'generic']);
}
jsonResponse(200, ['ok' => true]);
