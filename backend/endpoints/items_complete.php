<?php
require __DIR__ . '/../config/env.php';
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../middleware/auth.php';
requireMethod('POST');
$u = requireAuthenticatedUser();
$id = isset($_POST['id']) ? $_POST['id'] : '';
$w = trim(isset($_POST['what_you_learn']) ? $_POST['what_you_learn'] : '');
if (!isUuid($id) || strlen($w) > 5000) jsonResponse(422, ['error' => 'invalid']);
$rem = supabaseQuery('micro_steps', ['item_id' => 'eq.' . $id, 'done' => 'eq.false', 'select' => 'id', 'limit' => 1]);
if (!empty($rem['data'])) jsonResponse(422, ['error' => 'steps_incomplete']);
$photo = null; // foto opsional
if (!empty($_FILES['photo']['tmp_name']) && $_FILES['photo']['error'] === UPLOAD_ERR_OK) {
    $f = $_FILES['photo'];
    $m = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
    $ext = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    if (!isset($ext[$m]) || $f['size'] > 5242880) jsonResponse(422, ['error' => 'bad_photo']);
    $photo = supabaseUpload($u['id'] . '/' . $id . '-' . time() . '.' . $ext[$m], $f['tmp_name'], $m);
    if (!$photo) jsonResponse(502, ['error' => 'bad_photo']);
}
$body = ['done' => true, 'what_you_learn' => $w, 'updated_at' => gmdate('c')];
if ($photo) $body['photo_url'] = $photo;
elseif (!empty($_POST['remove_photo'])) $body['photo_url'] = null;
$r = supabaseQuery('items', ['id' => 'eq.' . $id, 'user_id' => 'eq.' . $u['id']], 'PATCH', $body);
if (empty($r['data'])) jsonResponse(404, ['error' => 'not_found']);
jsonResponse(200, ['item' => $r['data'][0]]);
