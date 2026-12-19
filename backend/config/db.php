<?php
// Semua nilai query di-encode (RFC3986) -> tidak ada SQL/filter mentah.
function supabaseUrl($table, array $params = []){
    $url = rtrim(env('SUPABASE_URL'), '/') . '/rest/v1/' . rawurlencode($table);
    return $params ? $url . '?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986) : $url;
}
function supabaseQuery($table, array $params = [], $method = 'GET', array $body = null){
    static $ch = null;
    if ($ch === null) $ch = curl_init();
    $url = supabaseUrl($table, $params);
    $k = env('SUPABASE_SERVICE_KEY');
    curl_setopt_array($ch, [
        CURLOPT_URL => $url,
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_ENCODING => '',
        CURLOPT_TCP_KEEPALIVE => 1,
        CURLOPT_IPRESOLVE => CURL_IPRESOLVE_V4,
        CURLOPT_POSTFIELDS => $body !== null ? json_encode($body) : null,
        CURLOPT_HTTPHEADER => ['apikey: ' . $k, 'Authorization: Bearer ' . $k, 'Content-Type: application/json', 'Prefer: return=representation'],
    ]);
    $r = curl_exec($ch);
    $s = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    return ['status' => $s, 'data' => json_decode($r, true)];
}
function supabaseRpc($name, array $body){
    $ch = curl_init(rtrim(env('SUPABASE_URL'), '/') . '/rest/v1/rpc/' . rawurlencode($name));
    $k = env('SUPABASE_SERVICE_KEY');
    curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15,
        CURLOPT_IPRESOLVE => CURL_IPRESOLVE_V4, CURLOPT_POSTFIELDS => json_encode($body),
        CURLOPT_HTTPHEADER => ['apikey: ' . $k, 'Authorization: Bearer ' . $k, 'Content-Type: application/json']]);
    $r = curl_exec($ch);
    $s = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return ['status' => $s, 'data' => json_decode($r, true)];
}
function supabaseUpload($path, $file, $mime){
    $b = env('SUPABASE_BUCKET_PHOTOS'); $k = env('SUPABASE_SERVICE_KEY'); $base = rtrim(env('SUPABASE_URL'), '/');
    $ch = curl_init($base . '/storage/v1/object/' . $b . '/' . $path);
    curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 30,
        CURLOPT_IPRESOLVE => CURL_IPRESOLVE_V4,
        CURLOPT_POSTFIELDS => file_get_contents($file),
        CURLOPT_HTTPHEADER => ['apikey: ' . $k, 'Authorization: Bearer ' . $k, 'Content-Type: ' . $mime]]);
    curl_exec($ch);
    $s = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return $s < 300 ? $base . '/storage/v1/object/public/' . $b . '/' . $path : null;
}
