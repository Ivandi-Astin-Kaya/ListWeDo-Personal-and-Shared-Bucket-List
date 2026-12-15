<?php
function loadEnv($path){
    $e = [];
    if (!is_file($path)) return $e;
    foreach (file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $l) {
        $l = trim($l);
        if ($l === '' || $l[0] === '#' || strpos($l, '=') === false) continue;
        list($k, $v) = explode('=', $l, 2);
        $e[trim($k)] = trim($v, " \"'");
    }
    return $e;
}
function env($k){
    static $e = null;
    if ($e === null) $e = loadEnv(__DIR__ . '/../../.env');
    return isset($e[$k]) ? $e[$k] : '';
}
ini_set('session.cookie_httponly', '1');
ini_set('session.use_strict_mode', '1');
if (session_status() !== PHP_SESSION_ACTIVE) session_start();
