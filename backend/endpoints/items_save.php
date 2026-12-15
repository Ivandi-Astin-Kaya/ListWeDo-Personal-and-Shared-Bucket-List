<?php
require __DIR__ . '/../config/env.php';
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../middleware/auth.php';
requireMethod('POST');
$u = requireAuthenticatedUser();
$i = input();
$uid = $u['id'];
$own = function ($id) use ($uid) {
    if (!isUuid($id)) jsonResponse(422, ['error' => 'invalid']);
    $r = supabaseQuery('items', ['id' => 'eq.' . $id, 'user_id' => 'eq.' . $uid, 'select' => 'id']);
    if (empty($r['data'])) jsonResponse(404, ['error' => 'not_found']);
};
if (isset($i['action']) && $i['action'] === 'toggle_step') {
    $own(isset($i['item_id']) ? $i['item_id'] : '');
    if (!isUuid(isset($i['step_id']) ? $i['step_id'] : '')) jsonResponse(422, ['error' => 'invalid']);
    supabaseQuery('micro_steps', ['id' => 'eq.' . $i['step_id'], 'item_id' => 'eq.' . $i['item_id']], 'PATCH', ['done' => !empty($i['done'])]);
    jsonResponse(200, ['ok' => true]);
}
if (isset($i['action']) && $i['action'] === 'delete_item') {
    $id = isset($i['item_id']) ? $i['item_id'] : '';
    $own($id);
    $r = supabaseQuery('items', ['id' => 'eq.' . $id, 'user_id' => 'eq.' . $uid], 'DELETE');
    if ($r['status'] === 0 || $r['status'] >= 300) jsonResponse(500, ['error' => 'generic']);
    jsonResponse(200, ['ok' => true]);
}
$t = trim(isset($i['title']) ? $i['title'] : '');
$c = isset($i['category']) ? $i['category'] : '';
$y = (int)(isset($i['target_year']) ? $i['target_year'] : 0);
if ($t === '' || strlen($t) > 200 || !in_array($c, categories(), true) || $y < 2000 || $y > 2100) jsonResponse(422, ['error' => 'invalid']);
$steps = array_values(array_filter(array_map('trim', isset($i['steps']) && is_array($i['steps']) ? $i['steps'] : []), 'strlen'));
$data = ['title' => $t, 'category' => $c, 'target_year' => $y, 'updated_at' => gmdate('c')];
if (!empty($i['id'])) {
    $own($i['id']);
    $id = $i['id'];
    supabaseQuery('items', ['id' => 'eq.' . $id, 'user_id' => 'eq.' . $uid], 'PATCH', $data);
    if (isset($i['steps'])) supabaseQuery('micro_steps', ['item_id' => 'eq.' . $id], 'DELETE');
} else {
    $data['user_id'] = $uid;
    $r = supabaseQuery('items', [], 'POST', $data);
    if (empty($r['data'][0]['id'])) jsonResponse(500, ['error' => 'generic']);
    $id = $r['data'][0]['id'];
}
if ($steps && (empty($i['id']) || isset($i['steps']))) {
    $rows = [];
    foreach ($steps as $n => $s) $rows[] = ['item_id' => $id, 'title' => substr($s, 0, 200), 'position' => $n];
    supabaseQuery('micro_steps', [], 'POST', $rows);
}
jsonResponse(200, ['id' => $id]);
