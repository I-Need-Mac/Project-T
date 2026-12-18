import { readFileSync } from 'node:fs';
import { validRoute } from '../lib/desk-route.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (!['GET', 'HEAD'].includes(req.method) || !validRoute(req.query?.desk)) {
    return res.status(404).end();
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).end(req.method === 'HEAD' ? undefined : readFileSync(new URL('../lib/desk.html', import.meta.url)));
}
