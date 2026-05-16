const TELEGRAM_API = 'https://api.telegram.org/bot';

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const token = process.env.TELEGRAM_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.error('Missing TELEGRAM_TOKEN or TELEGRAM_CHAT_ID env vars');
    return res.status(500).json({ ok: false, error: 'Server configuration error' });
  }

  let body;
  try {
    if (typeof req.body === 'object' && req.body !== null) {
      body = req.body;
    } else {
      body = JSON.parse(req.body);
    }
  } catch {
    return res.status(400).json({ ok: false, error: 'Invalid JSON' });
  }

  const { name, phone, email, service, date, message } = body;

  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ ok: false, error: 'Name is required' });
  }

  if (!phone || typeof phone !== 'string' || !phone.trim()) {
    return res.status(400).json({ ok: false, error: 'Phone is required' });
  }

  const maxLen = 200;
  const safeName = escapeHtml(name.trim().slice(0, maxLen));
  const safePhone = escapeHtml(phone.trim().slice(0, maxLen));
  const safeEmail = email ? escapeHtml(email.trim().slice(0, maxLen)) : '—';
  const safeService = service ? escapeHtml(service.trim().slice(0, maxLen)) : '—';
  const safeDate = date ? escapeHtml(date.trim().slice(0, 30)) : '—';
  const safeMessage = message ? escapeHtml(message.trim().slice(0, 500)) : '—';

  const text = [
    '📋 <b>Новая заявка — LUMIÈRE</b>',
    '',
    `👤 <b>Имя:</b> ${safeName}`,
    `📞 <b>Телефон:</b> ${safePhone}`,
    `📧 <b>E-mail:</b> ${safeEmail}`,
    `💆 <b>Услуга:</b> ${safeService}`,
    `📅 <b>Дата:</b> ${safeDate}`,
    `💬 <b>Комментарий:</b> ${safeMessage}`,
  ].join('\n');

  const url = `${TELEGRAM_API}${token}/sendMessage`;

  let tgResponse;
  try {
    tgResponse = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
      }),
    });
  } catch (err) {
    console.error('Telegram API network error:', err.message);
    return res.status(502).json({ ok: false, error: 'Failed to reach Telegram API' });
  }

  if (!tgResponse.ok) {
    const errBody = await tgResponse.text();
    console.error(`Telegram API error ${tgResponse.status}:`, errBody);
    return res.status(502).json({ ok: false, error: 'Telegram API rejected the request' });
  }

  const result = await tgResponse.json();

  if (!result.ok) {
    console.error('Telegram API returned not ok:', result);
    return res.status(502).json({ ok: false, error: 'Telegram API returned error' });
  }

  return res.status(200).json({ ok: true });
}
