module.exports = async function handler(req, res) {
  const raw = (process.env.BITRIX_WEBHOOK_URL || '').trim();
  let portalOrigin = 'https://bitrix.mcbro.uz';
  if (raw) {
    try {
      portalOrigin = new URL(raw).origin;
    } catch (_) {}
  }

  const password = (process.env.DASHBOARD_PASSWORD || '').trim();
  const authRequired = Boolean(password);

  if (authRequired) {
    const provided = (req.headers['x-dashboard-password'] || '').trim();
    if (provided !== password) {
      return res.status(200).json({
        ok: true,
        configured: Boolean(raw),
        portalOrigin,
        authRequired: true,
        authenticated: false,
      });
    }
  }

  return res.status(200).json({
    ok: true,
    configured: Boolean(raw),
    portalOrigin,
    authRequired,
    authenticated: true,
  });
};
