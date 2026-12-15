<?php
require __DIR__.'/../config/env.php';
require __DIR__.'/../config/db.php';
require __DIR__.'/../middleware/auth.php';
require __DIR__.'/../middleware/coop.php';
requireMethod('POST');
$u = requireAuthenticatedUser(); $uid = $u['id']; $i = input();
$a = isset($i['action']) ? $i['action'] : '';
$bid = isset($i['board_id']) ? $i['board_id'] : '';
if (!isMember($uid, $bid)) jsonResponse(403, ['error' => 'forbidden']);
$iid = isset($i['item_id']) ? $i['item_id'] : '';
$exp = isset($i['expected_updated_at']) ? $i['expected_updated_at'] : '';
function coopPhotoUpload($bid, $iid){
    if (empty($_FILES['photo']['tmp_name']) || $_FILES['photo']['error'] !== UPLOAD_ERR_OK) return null;
    $f = $_FILES['photo'];
    $m = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
    $ext = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    if (!isset($ext[$m]) || $f['size'] > 5242880) jsonResponse(422, ['error' => 'bad_photo']);
    $photo = supabaseUpload('coop/' . $bid . '/' . $iid . '-' . time() . '.' . $ext[$m], $f['tmp_name'], $m);
    if (!$photo) jsonResponse(502, ['error' => 'bad_photo']);
    return $photo;
}
if ($a === 'add_item') {
    list($t, $c, $y) = validItem($i);
    $r = supabaseQuery('board_items', [], 'POST', ['board_id' => $bid, 'title' => $t, 'category' => $c, 'target_year' => $y, 'added_by' => $uid, 'updated_at' => nowTs()]);
    if (empty($r['data'][0]['id'])) jsonResponse(500, ['error' => 'generic']);
    $rows = [];
    foreach (cleanSteps($i) as $n => $s) $rows[] = ['board_item_id' => $r['data'][0]['id'], 'title' => $s, 'position' => $n];
    if ($rows) supabaseQuery('board_steps', [], 'POST', $rows);
    logActivity($bid, $uid, 'item_added', $t);
    jsonResponse(201, ['ok' => true]);
}
if ($a === 'toggle_complete') {
    $d = !empty($i['done']) && $i['done'] !== 'false' && $i['done'] !== '0';
    if ($d) {
        if (!isUuid($iid)) jsonResponse(422, ['error' => 'invalid']);
        $rem = supabaseQuery('board_steps', ['board_item_id' => 'eq.' . $iid, 'done' => 'eq.false', 'select' => 'id', 'limit' => 1]);
        if (!empty($rem['data'])) jsonResponse(422, ['error' => 'steps_incomplete']);
    }
    $upd = ['done' => $d];
    if (isset($i['what_you_learn'])) {
        $w = trim((string)$i['what_you_learn']);
        if (strlen($w) > 5000) jsonResponse(422, ['error' => 'invalid']);
        $upd['what_you_learn'] = $w;
    }
    $photo = coopPhotoUpload($bid, $iid);
    if ($photo) $upd['photo_url'] = $photo;
    elseif (!empty($i['remove_photo'])) $upd['photo_url'] = null;
    $it = casItem($bid, $iid, $exp, $upd);
    logActivity($bid, $uid, $d ? 'item_done' : 'item_undone', $it['title']);
    if ($d) notifyMembers($bid, $uid, 'item_done', ['u' => $u['username'], 't' => $it['title']]);
} elseif ($a === 'update_item') {
    $t = trim(isset($i['title']) ? $i['title'] : '');
    if ($t === '' || strlen($t) > 200) jsonResponse(422, ['error' => 'invalid']);
    casItem($bid, $iid, $exp, ['title' => $t]);
    logActivity($bid, $uid, 'title_updated', $t);
} elseif ($a === 'update_micro_step') {
    $sid = isset($i['step_id']) ? $i['step_id'] : '';
    if (!isUuid($sid)) jsonResponse(422, ['error' => 'invalid']);
    $f = [];
    if (isset($i['done'])) $f['done'] = !empty($i['done']);
    if (isset($i['title']) && trim($i['title']) !== '') $f['title'] = substr(trim($i['title']), 0, 200);
    if (!$f) jsonResponse(422, ['error' => 'invalid']);
    $it = casItem($bid, $iid, $exp, []);
    supabaseQuery('board_steps', ['id' => 'eq.' . $sid, 'board_item_id' => 'eq.' . $iid], 'PATCH', $f);
    logActivity($bid, $uid, 'step_updated', $it['title']);
} elseif ($a === 'save_what_you_learn') {
    $w = trim(isset($i['what_you_learn']) ? $i['what_you_learn'] : '');
    if (strlen($w) > 5000) jsonResponse(422, ['error' => 'invalid']);
    $upd = ['what_you_learn' => $w];
    $photo = coopPhotoUpload($bid, $iid);
    if ($photo) $upd['photo_url'] = $photo;
    elseif (!empty($i['remove_photo'])) $upd['photo_url'] = null;
    $it = casItem($bid, $iid, $exp, $upd);
    logActivity($bid, $uid, 'learn_saved', $it['title']);
} elseif ($a === 'delete_item') {
    $it = casItem($bid, $iid, $exp, []);
    $r = supabaseQuery('board_items', ['id' => 'eq.' . $iid, 'board_id' => 'eq.' . $bid], 'DELETE');
    if ($r['status'] === 0 || $r['status'] >= 300) jsonResponse(500, ['error' => 'generic']);
    logActivity($bid, $uid, 'item_deleted', $it['title']);
} else jsonResponse(422, ['error' => 'invalid']);
jsonResponse(200, ['ok' => true]);
