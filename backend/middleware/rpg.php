<?php
function questXp($size){
    $values = ['small' => 10, 'medium' => 25, 'large' => 50];
    return isset($values[$size]) ? $values[$size] : 25;
}
function mainQuestXp($size){
    $values = ['small' => 50, 'medium' => 100, 'large' => 200, 'epic' => 400];
    return isset($values[$size]) ? $values[$size] : 100;
}
function questLevel($total){
    $level = 1; $left = max(0, (int)$total);
    while (true) {
        $cost = (int)round(50 * pow($level, 1.5));
        if ($left < $cost) return ['level' => $level, 'xp_in_level' => $left, 'xp_to_next' => $cost];
        $left -= $cost; $level++;
    }
}
function questTitle($level){
    $titles = [25 => 'Legend', 20 => 'Hero', 16 => 'Veteran', 12 => 'Dream Chaser', 8 => 'Explorer', 5 => 'Adventurer', 3 => 'Wanderer', 1 => 'Beginner'];
    foreach ($titles as $min => $title) if ($level >= $min) return $title;
    return 'Beginner';
}
function awardXp($uid, $source, $reason, $period, $amount, $questId = null){
    $r = supabaseRpc('award_xp', ['p_user_id' => $uid, 'p_source' => $source, 'p_reason' => $reason,
        'p_period_key' => $period, 'p_amount' => (int)$amount, 'p_quest_id' => $questId]);
    return $r['status'] < 300 && is_array($r['data']) ? $r['data'] : null;
}
