// POST: an invitation saves a guest's reply (public).
// GET: the replies page reads them all (needs ADMIN_PASSWORD).
const crypto = require('node:crypto');

const KEY = 'wedding:rsvp';
const MAX_REPLIES = 5000;

async function redis(...command) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error('Redis is not connected to this project');
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(command),
  });
  const data = await r.json();
  if (!r.ok || data.error) throw new Error(data.error || `Redis returned ${r.status}`);
  return data.result;
}

const digest = s => crypto.createHash('sha256').update(s).digest();

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'POST') {
      const b = req.body || {};
      const name = String(b.name || '').trim().slice(0, 60);
      const coming = b.coming === 'Yes';
      const people = Number(b.people);
      const arrival = String(b.arrival || '').trim().slice(0, 40);
      const valid = ['groom', 'bride'].includes(b.side) && name && ['Yes', 'No'].includes(b.coming) &&
        (!coming || (Number.isInteger(people) && people >= 1 && people <= 50 && arrival));
      if (!valid) return res.status(400).json({ error: 'Invalid reply' });
      if (await redis('LLEN', KEY) >= MAX_REPLIES) return res.status(429).json({ error: 'Reply list is full' });
      await redis('RPUSH', KEY, JSON.stringify({
        at: new Date().toISOString(), side: b.side, name, coming: b.coming,
        people: coming ? people : 0, arrival: coming ? arrival : '',
      }));
      return res.status(201).json({ ok: true });
    }

    if (req.method === 'GET') {
      const password = process.env.ADMIN_PASSWORD;
      if (!password) return res.status(503).json({ error: 'ADMIN_PASSWORD is not set' });
      const given = String(req.headers.authorization || '').replace(/^Bearer /, '');
      if (!crypto.timingSafeEqual(digest(given), digest(password)))
        return res.status(401).json({ error: 'Wrong password' });
      const rows = await redis('LRANGE', KEY, 0, -1);
      return res.status(200).json({ replies: rows.map(r => JSON.parse(r)) });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Could not reach the reply store' });
  }
};
