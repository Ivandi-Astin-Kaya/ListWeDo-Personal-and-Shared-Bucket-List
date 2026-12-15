<?php
require __DIR__ . '/../config/env.php';
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../middleware/auth.php';
requireMethod('POST');
$i = input();
$u = strtolower(trim(isset($i['username']) ? $i['username'] : ''));
$p = isset($i['password']) ? (string)$i['password'] : '';
if (!preg_match('/^[a-z0-9_]{3,20}$/', $u) || strlen($p) < 8) jsonResponse(422, ['error' => 'invalid']);
$x = supabaseQuery('users', ['username' => 'eq.' . $u, 'select' => 'id']);
if ($x['status'] === 0 || $x['status'] >= 300) jsonResponse(500, ['error' => 'generic']);
if (!empty($x['data'])) jsonResponse(409, ['error' => 'username_taken']);
$r = supabaseQuery('users', [], 'POST', ['username' => $u, 'password_hash' => password_hash($p, PASSWORD_DEFAULT)]);
if ($r['status'] === 409) jsonResponse(409, ['error' => 'username_taken']);
if ($r['status'] === 0 || $r['status'] >= 300 || empty($r['data'][0]['id'])) jsonResponse(500, ['error' => 'generic']);
session_regenerate_id(true);
$_SESSION['uid'] = $r['data'][0]['id'];
$_SESSION['uname'] = $u;
jsonResponse(201, ['username' => $u]);
