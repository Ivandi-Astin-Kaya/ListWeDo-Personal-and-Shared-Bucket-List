<?php
require __DIR__ . '/../config/env.php';
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../middleware/auth.php';
requireMethod('POST');
$i = input();
$u = strtolower(trim(isset($i['username']) ? $i['username'] : ''));
$p = isset($i['password']) ? (string)$i['password'] : '';
if (!preg_match('/^[a-z0-9_]{3,20}$/', $u)) jsonResponse(401, ['error' => 'bad_credentials']);
$r = supabaseQuery('users', ['username' => 'eq.' . $u, 'select' => 'id,password_hash', 'limit' => 1]);
$row = isset($r['data'][0]) ? $r['data'][0] : null;
if (!$row || !password_verify($p, $row['password_hash'])) jsonResponse(401, ['error' => 'bad_credentials']);
session_regenerate_id(true);
$_SESSION['uid'] = $row['id'];
$_SESSION['uname'] = $u;
jsonResponse(200, ['username' => $u]);
