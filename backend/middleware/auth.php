<?php
function jsonResponse($status, array $p){
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($p);
    exit;
}
function requireAuthenticatedUser(){
    if (empty($_SESSION['uid'])) jsonResponse(401, ['error' => 'unauthorized']);
    return ['id' => $_SESSION['uid'], 'username' => $_SESSION['uname']];
}
function requireMethod($m){ if ($_SERVER['REQUEST_METHOD'] !== $m) jsonResponse(405, ['error' => 'method']); }
function input(){ $j = json_decode(file_get_contents('php://input'), true); return is_array($j) ? $j : $_POST; }
function categories(){ return ['travel', 'career', 'health', 'learning', 'life', 'other']; }
function isUuid($s){ return is_string($s) && preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/', $s); }
