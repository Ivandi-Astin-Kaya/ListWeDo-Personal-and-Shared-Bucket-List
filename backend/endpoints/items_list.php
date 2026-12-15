<?php
require __DIR__ . '/../config/env.php';
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../middleware/auth.php';
$u = requireAuthenticatedUser();
$q = ['user_id' => 'eq.' . $u['id'], 'select' => '*,micro_steps(*)', 'order' => 'created_at.asc', 'micro_steps.order' => 'position.asc'];
if (!empty($_GET['year'])) $q['target_year'] = 'eq.' . (int)$_GET['year'];
if (!empty($_GET['category']) && in_array($_GET['category'], categories(), true)) $q['category'] = 'eq.' . $_GET['category'];
$r = supabaseQuery('items', $q);
if ($r['status'] >= 300) jsonResponse(500, ['error' => 'generic']);
jsonResponse(200, ['username' => $u['username'], 'items' => $r['data']]);
