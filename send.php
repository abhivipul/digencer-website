<?php
/*
 * Digencer Consulting - contact form handler
 * Receives the website form and emails it to info@digencer.com through the Brevo API.
 * The Brevo API key is read from brevo-config.php (never put it in the HTML or JavaScript).
 */

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function reply($code, $data) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    reply(405, ['ok' => false, 'error' => 'Method not allowed.']);
}

/* Settings: keep brevo-config.php one folder above public_html if you can (see SETUP.txt) */
$configPaths = [__DIR__ . '/../brevo-config.php', __DIR__ . '/brevo-config.php'];
$config = null;
foreach ($configPaths as $p) {
    if (is_file($p)) { $config = require $p; break; }
}
if (!is_array($config) || empty($config['api_key']) || strpos($config['api_key'], 'PASTE') === 0) {
    reply(500, ['ok' => false, 'error' => 'The form is not set up yet. Please call +91 72238 28180 or email info@digencer.com.']);
}

/* Read JSON body (or normal form post) */
$raw = file_get_contents('php://input');
$in = json_decode($raw, true);
if (!is_array($in)) { $in = $_POST; }

$clean = function ($key, $max) use ($in) {
    $v = isset($in[$key]) ? trim((string)$in[$key]) : '';
    $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v);
    return mb_substr($v, 0, $max);
};

/* Spam trap: real visitors never fill the hidden "website" field */
if ($clean('website', 200) !== '') {
    reply(200, ['ok' => true]);
}

$name     = $clean('name', 120);
$email    = $clean('email', 160);
$phone    = $clean('phone', 30);
$business = $clean('business', 160);
$message  = $clean('message', 5000);

if ($name === '' || $message === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    reply(422, ['ok' => false, 'error' => 'Please fill in your name, a valid email and your message.']);
}
if ($phone !== '' && !preg_match('/^(\+[0-9]{1,4}\s)?[0-9]{10}$/', $phone)) {
    reply(422, ['ok' => false, 'error' => 'Please enter a valid 10-digit contact number.']);
}

/* Simple rate limit: 5 messages per visitor IP per hour */
$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$rlFile = sys_get_temp_dir() . '/dg_form_' . md5($ip);
$now = time();
$hits = [];
if (is_file($rlFile)) {
    $hits = array_filter(array_map('intval', explode(',', (string)file_get_contents($rlFile))), function ($t) use ($now) { return $t > $now - 3600; });
}
if (count($hits) >= 5) {
    reply(429, ['ok' => false, 'error' => 'Too many messages. Please try again later or call +91 72238 28180.']);
}
$hits[] = $now;
@file_put_contents($rlFile, implode(',', $hits));

$e = function ($s) { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); };
$row = function ($label, $value) use ($e) {
    return '<tr><td style="padding:8px 12px;background:#F1EBFA;font-weight:bold;color:#290B55;width:140px">' . $label . '</td>'
         . '<td style="padding:8px 12px;border-bottom:1px solid #eee">' . ($value === '' ? '-' : nl2br($e($value))) . '</td></tr>';
};
$html = '<div style="font-family:Arial,sans-serif;font-size:15px;color:#24152F">'
      . '<h2 style="color:#290B55;margin:0 0 12px">New enquiry from digencer.com</h2>'
      . '<table cellspacing="0" style="border-collapse:collapse;width:100%;max-width:640px">'
      . $row('Name', $name) . $row('Email', $email) . $row('Contact number', $phone)
      . $row('Business name', $business) . $row('Message', $message)
      . '</table><p style="color:#77717F;font-size:13px;margin-top:16px">Sent from the contact form on digencer.com. Reply to this email to answer ' . $e($name) . ' directly.</p></div>';

$text = "New enquiry from digencer.com\n\nName: $name\nEmail: $email\nContact number: " . ($phone ?: '-') .
        "\nBusiness name: " . ($business ?: '-') . "\n\nMessage:\n$message\n";

$basePayload = [
    'sender'      => ['name' => $config['sender_name'], 'email' => $config['sender_email']],
    'replyTo'     => ['email' => $email, 'name' => $name],
    'subject'     => 'New website enquiry: ' . $name . ($business !== '' ? ' (' . $business . ')' : ''),
    'htmlContent' => $html,
    'textContent' => $text,
];

function sendBrevoMail($apiKey, $payload) {
    $ch = curl_init('https://api.brevo.com/v3/smtp/email');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 15,
        CURLOPT_HTTPHEADER     => [
            'accept: application/json',
            'content-type: application/json',
            'api-key: ' . $apiKey,
        ],
        CURLOPT_POSTFIELDS     => json_encode($payload),
    ]);
    $res  = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err  = curl_error($ch);
    curl_close($ch);
    return [$code >= 200 && $code < 300, $code, $err, $res];
}

// Send main mail and hidden copy separately so neither recipient sees the other in To/Cc/Bcc
[$ok, $code, $err, $res] = sendBrevoMail($config['api_key'], $basePayload + [
    'to' => [['email' => $config['to_email'], 'name' => 'Digencer Consulting']],
]);

if (!$ok) {
    error_log('Digencer form: Brevo error ' . $code . ' ' . $err . ' ' . $res);
    $bj = json_decode((string)$res, true);
    $detail = 'Brevo ' . $code . ' ' . (is_array($bj) ? trim(($bj['code'] ?? '') . ': ' . ($bj['message'] ?? ''), ': ') : ($err ?: substr((string)$res, 0, 200)));
    reply(502, ['ok' => false, 'error' => 'Sorry, the message could not be sent. Please call +91 72238 28180 or email info@digencer.com.', 'detail' => $detail]);
}

$rawBcc = $config['bcc_email'] ?? '';
$bccItems = is_array($rawBcc) ? $rawBcc : explode(',', (string)$rawBcc);
$seen = [strtolower($config['to_email']) => true];
foreach ($bccItems as $item) {
    $bcc = trim((string)$item);
    $key = strtolower($bcc);
    if ($bcc !== '' && filter_var($bcc, FILTER_VALIDATE_EMAIL) && !isset($seen[$key])) {
        $seen[$key] = true;
        [$copyOk, $copyCode, $copyErr, $copyRes] = sendBrevoMail($config['api_key'], $basePayload + [
            'to' => [['email' => $bcc]],
        ]);
        if (!$copyOk) {
            error_log('Digencer form: Brevo copy error ' . $copyCode . ' ' . $copyErr . ' ' . $copyRes);
        }
    }
}

reply(200, ['ok' => true]);
