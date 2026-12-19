<?php
require __DIR__ . '/../config/env.php';
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../middleware/auth.php';
requireMethod('POST');
$u = requireAuthenticatedUser();
$r = supabaseRpc('touch_daily_login', ['p_user_id' => $u['id']]);
if ($r['status'] >= 300 || !is_array($r['data'])) jsonResponse(500, ['error' => 'generic']);
jsonResponse(200, $r['data']);
