<?php
require __DIR__.'/../config/env.php';
require __DIR__.'/../config/db.php';
require __DIR__.'/../middleware/auth.php';
require __DIR__.'/../middleware/coop.php';
requireMethod('POST');
$u = requireAuthenticatedUser(); $uid = $u['id']; $i = input();
$xp = ['awarded' => false, 'amount' => 0];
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
    list($t, $c, $y, $mainSize) = validItem($i);
    $r = supabaseQuery('board_items', [], 'POST', ['board_id' => $bid, 'title' => $t, 'category' => $c, 'target_year' => $y, 'main_xp_size' => $mainSize, 'added_by' => $uid, 'updated_at' => nowTs()]);
    if (empty($r['data'][0]['id'])) jsonResponse(500, ['error' => 'generic']);
    $rows = [];
    $sideSize = isset($i['side_xp_size']) && in_array($i['side_xp_size'], ['small','medium','large'], true) ? $i['side_xp_size'] : 'medium';
    foreach (cleanSteps($i) as $n => $s) $rows[] = ['board_item_id' => $r['data'][0]['id'], 'title' => $s, 'position' => $n, 'xp_size' => $sideSize];
    if ($rows) supabaseQuery('board_steps', [], 'POST', $rows);
    logActivity($bid, $uid, 'item_added', $t);
    jsonResponse(201, ['ok' => true]);
}
if ($a === 'toggle_complete') {
    $d = !empty($i['done']) && $i['done'] !== 'false' && $i['done'] !== '0';
    if ($d) {
        if (!isUuid($iid)) jsonResponse(422, ['error' => 'invalid']);
    }
    $upd = ['done' => $d];
    if (isset($i['what_you_learn'])) {
        $w = trim((string)$i['what_you_learn']);
        if (strlen($w) > 5000) jsonResponse(422, ['error' => 'invalid']);
        $upd['what_you_learn'] = $w;
    }
    $photo = coopPhotoUpload($bid, $iid);
    if ($d) {
        $done = supabaseRpc('complete_board_main_quest', ['p_user_id' => $uid, 'p_board_id' => $bid, 'p_item_id' => $iid,
            'p_expected_updated_at' => $exp, 'p_what_you_learn' => isset($upd['what_you_learn']) ? $upd['what_you_learn'] : '',
            'p_photo_url' => $photo, 'p_remove_photo' => !empty($i['remove_photo'])]);
        if ($done['status'] >= 300 || !is_array($done['data'])) {
            $msg = isset($done['data']['message']) ? $done['data']['message'] : '';
            if (strpos($msg, 'conflict') !== false) jsonResponse(409, ['error' => 'conflict']);
            if (strpos($msg, 'quest_closed') !== false) jsonResponse(409, ['error' => 'quest_closed']);
            if (strpos($msg, 'steps_incomplete') !== false) jsonResponse(422, ['error' => 'steps_incomplete']);
            if (strpos($msg, 'not_found') !== false) jsonResponse(404, ['error' => 'not_found']);
            jsonResponse(500, ['error' => 'generic']);
        }
        foreach ((array)$done['data']['rewards'] as $reward) if (isset($reward['user_id']) && $reward['user_id'] === $uid) $xp = $reward;
        $it = ['title' => ''];
        $rows = supabaseQuery('board_items', ['id' => 'eq.' . $iid, 'board_id' => 'eq.' . $bid, 'select' => 'title']);
        if (!empty($rows['data'][0])) $it = $rows['data'][0];
    } else {
        if ($photo) $upd['photo_url'] = $photo;
        elseif (!empty($i['remove_photo'])) $upd['photo_url'] = null;
        $it = casItem($bid, $iid, $exp, $upd);
    }
    $detail = $it['title'] . ($d && !empty($xp['amount']) ? ' (+' . $xp['amount'] . ' XP)' : '');
    logActivity($bid, $uid, $d ? 'item_done' : 'item_undone', $detail);
    if ($d) notifyMembers($bid, $uid, 'item_done', ['u' => $u['username'], 't' => $it['title']]);
} elseif ($a === 'update_item') {
    $t = trim(isset($i['title']) ? $i['title'] : '');
    if ($t === '' || strlen($t) > 200) jsonResponse(422, ['error' => 'invalid']);
    casItem($bid, $iid, $exp, ['title' => $t]);
    logActivity($bid, $uid, 'title_updated', $t);
} elseif ($a === 'update_micro_step') {
    $sid = isset($i['step_id']) ? $i['step_id'] : '';
    if (!isUuid($sid)) jsonResponse(422, ['error' => 'invalid']);
    if (isset($i['done']) && !empty($i['done'])) {
        $done = supabaseRpc('complete_board_side_quest', ['p_user_id' => $uid, 'p_board_id' => $bid, 'p_item_id' => $iid,
            'p_step_id' => $sid, 'p_expected_updated_at' => $exp]);
        if ($done['status'] >= 300 || !is_array($done['data'])) {
            $msg = isset($done['data']['message']) ? $done['data']['message'] : '';
            if (strpos($msg, 'conflict') !== false) jsonResponse(409, ['error' => 'conflict']);
            if (strpos($msg, 'quest_closed') !== false) jsonResponse(409, ['error' => 'quest_closed']);
            if (strpos($msg, 'not_found') !== false) jsonResponse(404, ['error' => 'not_found']);
            jsonResponse(500, ['error' => 'generic']);
        }
        $xp = $done['data'];
        $it = supabaseQuery('board_items', ['id' => 'eq.' . $iid, 'board_id' => 'eq.' . $bid]);
        $title = !empty($it['data'][0]['title']) ? $it['data'][0]['title'] : '';
        logActivity($bid, $uid, 'step_completed', $title . (!empty($xp['amount']) ? ' (+' . $xp['amount'] . ' XP)' : ''));
        jsonResponse(200, ['ok' => true, 'xp' => $xp]);
    }
    $f = [];
    if (isset($i['done'])) { $f['done'] = false; $f['completed_by'] = null; $f['closed_without_xp'] = false; }
    if (isset($i['title']) && trim($i['title']) !== '') $f['title'] = substr(trim($i['title']), 0, 200);
    if (!$f) jsonResponse(422, ['error' => 'invalid']);
    $it = casItem($bid, $iid, $exp, []);
    if (!empty($it['done'])) jsonResponse(409, ['error' => 'quest_closed']);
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
    $ach = supabaseRpc('check_achievements', ['p_user_id' => $uid, 'p_learning_now' => $w !== '']);
    if ($ach['status'] < 300 && is_array($ach['data'])) {
        $extra = 0;
        foreach ($ach['data'] as $award) if (isset($award['amount'])) $extra += (int)$award['amount'];
        $xp = ['awarded' => $extra > 0, 'amount' => $extra, 'achievements' => $ach['data']];
    }
} elseif ($a === 'delete_item') {
    $it = casItem($bid, $iid, $exp, []);
    $r = supabaseQuery('board_items', ['id' => 'eq.' . $iid, 'board_id' => 'eq.' . $bid], 'DELETE');
    if ($r['status'] === 0 || $r['status'] >= 300) jsonResponse(500, ['error' => 'generic']);
    logActivity($bid, $uid, 'item_deleted', $it['title']);
} else jsonResponse(422, ['error' => 'invalid']);
jsonResponse(200, ['ok' => true, 'xp' => $xp]);
