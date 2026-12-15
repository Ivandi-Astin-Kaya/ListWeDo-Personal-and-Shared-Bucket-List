<?php
// Jalankan: php backend/tests/test_backend_contracts.php (tidak butuh Supabase)
function env($k){ return 'https://p.supabase.co'; }
require __DIR__ . '/../middleware/auth.php';
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../middleware/coop.php';
$fail = 0;
function ok($c, $m){ global $fail; echo ($c ? 'PASS ' : 'FAIL ') . $m . "\n"; if (!$c) $fail++; }

function test_env_and_query_encoding_prevents_injection(){
    $u = supabaseUrl('users', ['username' => "eq.' OR 1=1 --"]);
    ok(strpos($u, 'OR 1=1') === false && strpos($u, '%27%20OR%201%3D1%20--') !== false, 'payload SQL di-encode sebagai parameter');
    ok(!isUuid("x' or 1=1") && isUuid('123e4567-e89b-12d3-a456-426614174000'), 'isUuid menolak payload');
    $o = shell_exec(escapeshellarg(PHP_BINARY) . ' -r ' . escapeshellarg("require '" . __DIR__ . "/../middleware/auth.php'; requireAuthenticatedUser();"));
    ok(strpos((string)$o, 'unauthorized') !== false, '401 saat session kosong');
}
function test_canceled_invite_cannot_be_accepted(){
    ok(inviteTransition('canceled', 'accept', false) === null, 'accept pada undangan canceled ditolak');
    ok(inviteTransition('accepted', 'cancel', true) === null, 'cancel setelah accepted ditolak');
    ok(inviteTransition('pending', 'accept', false) === 'accepted', 'penerima boleh accept saat pending');
    ok(inviteTransition('pending', 'reject', false) === 'rejected', 'penerima boleh reject saat pending');
    ok(inviteTransition('pending', 'cancel', true) === 'canceled', 'pengirim boleh cancel saat pending');
    ok(inviteTransition('pending', 'accept', true) === null, 'pengirim tidak boleh accept undangannya sendiri');
    ok(inviteTransition('pending', 'cancel', false) === null, 'penerima tidak boleh cancel');
}
function test_stale_updated_at_rejects_silent_overwrite(){
    $p = casParams('i1', 'b1', 'T1');
    ok($p['updated_at'] === 'eq.T1' && $p['id'] === 'eq.i1' && $p['board_id'] === 'eq.b1', 'update dikondisikan pada updated_at yang diharapkan');
    ok(preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/', nowTs()) === 1, 'nowTs presisi mikrodetik');
}
test_env_and_query_encoding_prevents_injection();
test_canceled_invite_cannot_be_accepted();
test_stale_updated_at_rejects_silent_overwrite();
echo $fail ? "\n$fail GAGAL\n" : "\nSEMUA LULUS\n";
exit($fail ? 1 : 0);
