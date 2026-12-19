<?php
require __DIR__ . '/../config/env.php';
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../middleware/auth.php';
require __DIR__ . '/../middleware/rpg.php';
requireMethod('POST');
$u = requireAuthenticatedUser();
$id = isset($_POST['id']) ? $_POST['id'] : '';
$w = trim(isset($_POST['what_you_learn']) ? $_POST['what_you_learn'] : '');
if (!isUuid($id) || strlen($w) > 5000) jsonResponse(422, ['error' => 'invalid']);
$photo = null; // foto opsional
if (!empty($_FILES['photo']['tmp_name']) && $_FILES['photo']['error'] === UPLOAD_ERR_OK) {
    $f = $_FILES['photo'];
    $m = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
    $ext = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    if (!isset($ext[$m]) || $f['size'] > 5242880) jsonResponse(422, ['error' => 'bad_photo']);
    $photo = supabaseUpload($u['id'] . '/' . $id . '-' . time() . '.' . $ext[$m], $f['tmp_name'], $m);
    if (!$photo) jsonResponse(502, ['error' => 'bad_photo']);
}
$r = supabaseRpc('complete_main_quest', ['p_user_id' => $u['id'], 'p_item_id' => $id, 'p_what_you_learn' => $w,
    'p_photo_url' => $photo, 'p_remove_photo' => !empty($_POST['remove_photo'])]);
if ($r['status'] >= 300 || !is_array($r['data']) || empty($r['data']['item'])) {
    $error = is_array($r['data']) && isset($r['data']['message']) ? $r['data']['message'] : '';
    if (strpos($error, 'steps_incomplete') !== false) jsonResponse(422, ['error' => 'steps_incomplete']);
    if (strpos($error, 'not_found') !== false) jsonResponse(404, ['error' => 'not_found']);
    jsonResponse(500, ['error' => 'generic']);
}
$xp = $r['data']['xp'];
$before = questLevel(isset($xp['xp_before']) ? $xp['xp_before'] : 0);
$after = questLevel(isset($xp['xp_after']) ? $xp['xp_after'] : 0);
jsonResponse(200, ['item' => $r['data']['item'], 'xp' => $xp,
    'level_up' => $after['level'] > $before['level'], 'level' => $after['level'], 'title' => questTitle($after['level']),
    'xp_in_level' => $after['xp_in_level'], 'xp_to_next' => $after['xp_to_next']]);
