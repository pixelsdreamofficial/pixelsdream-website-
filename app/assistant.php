<?php
/* Studio Job Tracker — assistant endpoint.
   Lets signed-in studio members ask Claude about their jobs. The Claude API key stays on the server,
   in assistant-key.php next to this file (never in the code repository). */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

$cfgFile = __DIR__ . '/assistant-key.php';
$cfg = is_file($cfgFile) ? (include $cfgFile) : [];
$key   = is_array($cfg) ? trim($cfg['anthropic_key'] ?? '') : '';
$sbUrl = is_array($cfg) ? rtrim($cfg['supabase_url'] ?? '', '/') : '';
$sbKey = is_array($cfg) ? trim($cfg['supabase_anon_key'] ?? '') : '';
$model = is_array($cfg) && !empty($cfg['model']) ? $cfg['model'] : 'claude-haiku-5-5';
$daily = is_array($cfg) && !empty($cfg['daily_limit']) ? (int)$cfg['daily_limit'] : 400;
$ready = $key !== '' && $sbUrl !== '' && $sbKey !== '';

function out($code, $data){ http_response_code($code); echo json_encode($data); exit; }

if ($_SERVER['REQUEST_METHOD'] === 'GET') out(200, ['ready' => $ready]);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['error' => 'POST only']);
if (!$ready) out(503, ['error' => 'Assistant is not set up yet']);

// 1. who is asking: check the Supabase sign-in token
$auth = $_SERVER['HTTP_AUTHORIZATION'] ?? ($_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
if (!preg_match('/^Bearer\s+([A-Za-z0-9\-_.]+)$/', $auth, $m)) out(401, ['error' => 'Sign in first']);
$ch = curl_init($sbUrl . '/auth/v1/user');
curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10,
  CURLOPT_HTTPHEADER => ['apikey: ' . $sbKey, 'Authorization: Bearer ' . $m[1]]]);
$userJson = curl_exec($ch); $userCode = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
$user = json_decode($userJson ?: 'null', true);
if ($userCode !== 200 || empty($user['id'])) out(401, ['error' => 'Sign in again']);

// 2. a simple daily limit per person, so a lost phone can't run up a bill
$dir = sys_get_temp_dir() . '/sjt-assistant'; @mkdir($dir, 0700, true);
$counter = $dir . '/' . date('Ymd') . '-' . preg_replace('/[^a-f0-9-]/', '', $user['id']);
$n = (int)@file_get_contents($counter);
if ($n >= $daily) out(429, ['error' => 'Daily limit reached']);
@file_put_contents($counter, (string)($n + 1), LOCK_EX);

// 3. the question, checked and size-limited
$raw = file_get_contents('php://input');
if (strlen($raw) > 400000) out(413, ['error' => 'Too much text']);
$in = json_decode($raw, true);
if (!is_array($in) || !is_array($in['messages'] ?? null) || !count($in['messages'])) out(400, ['error' => 'Bad request']);
$system = mb_substr((string)($in['system'] ?? ''), 0, 120000);
$tools = is_array($in['tools'] ?? null) ? array_slice($in['tools'], 0, 12) : [];
$messages = array_slice($in['messages'], -30);

// 4. ask Claude
$body = ['model' => $model, 'max_tokens' => 1200, 'system' => $system, 'messages' => $messages];
if ($tools) $body['tools'] = $tools;
$ch = curl_init('https://api.anthropic.com/v1/messages');
curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 90, CURLOPT_POST => true,
  CURLOPT_POSTFIELDS => json_encode($body),
  CURLOPT_HTTPHEADER => ['content-type: application/json', 'x-api-key: ' . $key, 'anthropic-version: 2023-06-01']]);
$resp = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); $err = curl_error($ch); curl_close($ch);
if ($resp === false) out(502, ['error' => 'Could not reach Claude: ' . $err]);
$d = json_decode($resp, true);
if ($code !== 200) out($code === 429 ? 429 : 502, ['error' => ($d['error']['message'] ?? 'Claude returned ' . $code)]);
out(200, ['content' => $d['content'] ?? [], 'stop_reason' => $d['stop_reason'] ?? 'end_turn']);
