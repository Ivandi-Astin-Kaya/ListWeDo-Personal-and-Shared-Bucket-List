<?php
require __DIR__ . '/../config/env.php';
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../middleware/auth.php';
requireMethod('POST');
$_SESSION = [];
session_destroy();
jsonResponse(200, ['ok' => true]);
