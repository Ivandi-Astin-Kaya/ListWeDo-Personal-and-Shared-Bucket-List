<?php
require __DIR__.'/../config/env.php';
require __DIR__.'/../config/db.php';
require __DIR__.'/../middleware/auth.php';
require __DIR__.'/../middleware/coop.php';
$u = requireAuthenticatedUser(); $uid = $u['id'];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    supabaseQuery('notifications', ['user_id' => 'eq.' . $uid, 'is_read' => 'eq.false'], 'PATCH', ['is_read' => true]);
    jsonResponse(200, ['ok' => true]);
}
$r = supabaseQuery('notifications', ['user_id' => 'eq.' . $uid, 'select' => 'id,type,data,is_read,created_at', 'order' => 'created_at.desc', 'limit' => 30]);
$c = supabaseQuery('notifications', ['user_id' => 'eq.' . $uid, 'is_read' => 'eq.false', 'select' => 'id', 'limit' => 100]);
jsonResponse(200, ['notifications' => $r['status'] < 300 ? $r['data'] : [], 'unread_count' => $c['status'] < 300 ? count($c['data']) : 0]);
