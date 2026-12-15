// This endpoint is intentionally public. Fail closed for any other key type.
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).end();
  const key = process.env.STUDIO_PUBLISHABLE_KEY?.trim();
  if (!/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(key ?? '')) return res.status(503).end();
  return res.json({ publishableKey: key });
}
