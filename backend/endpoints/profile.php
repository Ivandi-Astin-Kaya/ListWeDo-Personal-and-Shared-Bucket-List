<?php
require __DIR__ . '/../config/env.php';
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../middleware/auth.php';
require __DIR__ . '/../middleware/rpg.php';
$u = requireAuthenticatedUser();
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $i = input(); $timezone = isset($i['timezone']) ? trim($i['timezone']) : '';
    $r = supabaseRpc('set_user_timezone', ['p_user_id' => $u['id'], 'p_timezone' => $timezone]);
    if ($r['status'] >= 300) {
        $message = isset($r['data']['message']) ? $r['data']['message'] : '';
        if (strpos($message, 'timezone_cooldown') !== false) jsonResponse(422, ['error' => 'timezone_cooldown']);
        jsonResponse(422, ['error' => 'invalid_timezone']);
    }
    jsonResponse(200, $r['data']);
}
$r = supabaseQuery('users', ['id' => 'eq.' . $u['id'], 'select' => 'xp_total,timezone,streak_quest_current,streak_quest_best,last_quest_date,quest_safety_week,streak_login_current,streak_login_best', 'limit' => 1]);
if (empty($r['data'][0])) jsonResponse(500, ['error' => 'generic']);
$total = (int)$r['data'][0]['xp_total'];
$level = questLevel($total);
$row = $r['data'][0];
$ach = supabaseQuery('user_achievements', ['user_id' => 'eq.' . $u['id'], 'select' => 'code,xp,unlocked_at', 'order' => 'unlocked_at.desc']);
$zoneName = !empty($row['timezone']) ? $row['timezone'] : 'Asia/Jakarta';
try { $zone = new DateTimeZone($zoneName); } catch (Exception $e) { $zone = new DateTimeZone('Asia/Jakarta'); }
$questStreak = (int)$row['streak_quest_current'];
if (!empty($row['last_quest_date'])) {
    $today = new DateTime('today', $zone);
    $last = new DateTime($row['last_quest_date'], $zone);
    $gap = (int)$last->diff($today)->format('%a');
    $weekStart = new DateTime('monday this week', $zone);
    $safeWeek = !empty($row['quest_safety_week']) ? new DateTime($row['quest_safety_week'], $zone) : null;
    if ($gap > 2 || ($gap === 2 && $safeWeek && $safeWeek >= $weekStart)) $questStreak = 0;
}
jsonResponse(200, ['profile' => ['username' => $u['username'], 'xp_total' => $total,
    'level' => $level['level'], 'title' => questTitle($level['level']),
    'xp_in_level' => $level['xp_in_level'], 'xp_to_next' => $level['xp_to_next'],
    'streak_quest_current' => $questStreak, 'streak_quest_best' => (int)$row['streak_quest_best'],
    'streak_login_current' => (int)$row['streak_login_current'], 'streak_login_best' => (int)$row['streak_login_best'],
    'timezone' => $zoneName, 'achievements' => isset($ach['data']) ? $ach['data'] : []]]);
