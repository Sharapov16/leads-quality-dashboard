const ALLOWED_PREFIXES = [
  'user.',
  'department.',
  'crm.lead.',
  'crm.deal.',
  'crm.status.',
  'crm.activity.',
  'voximplant.',
  'profile',
  'batch',
];

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const password = (process.env.DASHBOARD_PASSWORD || '').trim();
  if (password) {
    const provided = (req.headers['x-dashboard-password'] || '').trim();
    if (provided !== password) {
      return res.status(401).json({ error: 'AUTH_REQUIRED', error_description: 'Неверный пароль доступа к дашборду' });
    }
  }

  const baseUrl = (process.env.BITRIX_WEBHOOK_URL || '').trim();
  if (!baseUrl) {
    return res.status(500).json({
      error: 'WEBHOOK_NOT_CONFIGURED',
      error_description: 'Переменная окружения BITRIX_WEBHOOK_URL не задана на сервере',
    });
  }

  const rawMethod = Array.isArray(req.query.method) ? req.query.method.join('/') : String(req.query.method || '');
  const cleanMethod = rawMethod.replace(/^\/+/, '').replace(/\.json$/i, '');

  const isAllowed = ALLOWED_PREFIXES.some((p) => cleanMethod === p || cleanMethod.startsWith(p));
  if (!cleanMethod || !isAllowed) {
    return res.status(403).json({
      error: 'METHOD_NOT_ALLOWED',
      error_description: `Метод "${cleanMethod}" запрещён политикой прокси`,
    });
  }

  const cleanBase = baseUrl.endsWith('/') ? baseUrl : baseUrl + '/';
  const urlObj = new URL(req.url, 'http://localhost');
  urlObj.searchParams.delete('method');
  const qs = urlObj.searchParams.toString();
  const targetUrl = `${cleanBase}${cleanMethod}.json${qs ? '?' + qs : ''}`;

  try {
    const fetchOptions = {
      method: req.method === 'GET' ? 'GET' : 'POST',
      headers: { Accept: 'application/json' },
    };

    if (fetchOptions.method === 'POST' && req.body !== undefined && req.body !== null) {
      fetchOptions.headers['Content-Type'] = 'application/json';
      fetchOptions.body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    }

    const upstream = await fetch(targetUrl, fetchOptions);
    const text = await upstream.text();

    res
      .status(upstream.status)
      .setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json; charset=utf-8')
      .send(text);
  } catch (err) {
    res.status(502).json({
      error: 'UPSTREAM_ERROR',
      error_description: 'Не удалось соединиться с Bitrix24: ' + (err && err.message ? err.message : String(err)),
    });
  }
};
