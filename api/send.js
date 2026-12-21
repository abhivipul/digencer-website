// Digencer Consulting - contact form handler (Vercel serverless function)
// The form on the site posts here; this sends the enquiry to info@digencer.com through Brevo.
// Set these in Vercel > Project > Settings > Environment Variables (never in the code or in git):
//   BREVO_API_KEY      your Brevo API key (required)
//   BREVO_SENDER_EMAIL abhishek.mishra@digencer.com (optional, this is the default)
//   FORM_TO_EMAIL      vedansh.sahu@digencer.com (optional, this is the default)
//   FORM_BCC_EMAIL     abhishekmishra8674@gmail.com,vedanshseo25@gmail.com (optional default; set it to an empty value for no BCC)

const hits = new Map(); // simple per-instance rate limit: 5 messages per IP per hour

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
const FAIL = 'Sorry, the message could not be sent. Please call +91 72238 28180 or email info@digencer.com.';

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed.' });

  const key = process.env.BREVO_API_KEY;
  if (!key) return res.status(500).json({ ok: false, error: 'The form is not set up yet. Please call +91 72238 28180 or email info@digencer.com.' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};

  // spam trap: real visitors never fill the hidden "website" field
  if (clean(body.website, 200)) return res.status(200).json({ ok: true });

  const name = clean(body.name, 120), email = clean(body.email, 160), phone = clean(body.phone, 30);
  const business = clean(body.business, 160), message = clean(body.message, 5000);

  if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(422).json({ ok: false, error: 'Please fill in your name, a valid email and your message.' });
  }
  if (phone && !/^(\+[0-9]{1,4}\s)?[0-9]{10}$/.test(phone)) {
    return res.status(422).json({ ok: false, error: 'Please enter a valid 10-digit contact number.' });
  }

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => t > now - 3600e3);
  if (list.length >= 5) return res.status(429).json({ ok: false, error: 'Too many messages. Please try again later or call +91 72238 28180.' });
  list.push(now); hits.set(ip, list);

  const row = (label, value) => `<tr><td style="padding:8px 12px;background:#F1EBFA;font-weight:bold;color:#290B55;width:140px">${label}</td><td style="padding:8px 12px;border-bottom:1px solid #eee">${value ? esc(value).replace(/\n/g, '<br>') : '-'}</td></tr>`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#24152F"><h2 style="color:#290B55;margin:0 0 12px">New enquiry from digencer.com</h2><table cellspacing="0" style="border-collapse:collapse;width:100%;max-width:640px">${row('Name', name)}${row('Email', email)}${row('Contact number', phone)}${row('Business name', business)}${row('Message', message)}</table><p style="color:#77717F;font-size:13px;margin-top:16px">Sent from the contact form on digencer.com. Reply to this email to answer ${esc(name)} directly.</p></div>`;
  const text = `New enquiry from digencer.com\n\nName: ${name}\nEmail: ${email}\nContact number: ${phone || '-'}\nBusiness name: ${business || '-'}\n\nMessage:\n${message}\n`;

  const sender = { name: 'Digencer Website', email: process.env.BREVO_SENDER_EMAIL || 'abhishek.mishra@digencer.com' };
  const toEmail = (process.env.FORM_TO_EMAIL || 'vedansh.sahu@digencer.com').trim();
  const seen = new Set([toEmail.toLowerCase()]);
  const bccList = (process.env.FORM_BCC_EMAIL ?? 'abhishekmishra8674@gmail.com,vedanshseo25@gmail.com')
    .split(',').map(s => s.trim()).filter(e => e && !seen.has(e.toLowerCase()) && seen.add(e.toLowerCase()));
  const basePayload = {
    sender,
    replyTo: { email, name },
    subject: `New website enquiry: ${name}${business ? ` (${business})` : ''}`,
    htmlContent: html,
    textContent: text
  };
  const sendMail = async to => {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json', 'api-key': key },
      body: JSON.stringify({ ...basePayload, to })
    });
    if (r.ok) return { ok: true };
    const t = await r.text();
    let m = ''; try { const e = JSON.parse(t); m = [e.code, e.message].filter(Boolean).join(': '); } catch { m = t.slice(0, 200); }
    return { ok: false, status: r.status, raw: t, detail: `Brevo ${r.status} ${m}`.trim() };
  };

  try {
    // Send main mail and each copy separately so neither recipient sees the other in To/Cc/Bcc
    const mainRes = await sendMail([{ email: toEmail, name: 'Digencer Consulting' }]);
    if (!mainRes.ok) {
      console.error('Brevo error', mainRes.status, mainRes.raw);
      return res.status(502).json({ ok: false, error: FAIL, detail: mainRes.detail });
    }
    for (const copyEmail of bccList) {
      const copyRes = await sendMail([{ email: copyEmail }]);
      if (!copyRes.ok) console.error('Brevo copy error', copyRes.status, copyRes.raw);
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Brevo request failed', err);
    return res.status(502).json({ ok: false, error: FAIL, detail: 'Could not reach Brevo: ' + (err && err.message) });
  }
};
