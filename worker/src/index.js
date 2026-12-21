/* Tagesform KI-Coach: Cloudflare Worker.
   Prüft das Firebase-Login-Token, ruft Mistral (Standard) oder Claude auf und gibt den Text zurück. Der API-Key bleibt hier geheim. */
import Anthropic from '@anthropic-ai/sdk';

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const MAX_PROMPT = 60000;
let jwks = { keys: null, until: 0 };

const b64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const jsonPart = s => JSON.parse(new TextDecoder().decode(b64url(s)));

async function googleKeys() {
  if (jwks.keys && Date.now() < jwks.until) return jwks.keys;
  const r = await fetch(JWKS_URL);
  if (!r.ok) throw new Error('jwks');
  const m = /max-age=(\d+)/.exec(r.headers.get('cache-control') || '');
  jwks = { keys: (await r.json()).keys, until: Date.now() + (m ? +m[1] : 3600) * 1000 };
  return jwks.keys;
}

/* Firebase-ID-Token prüfen (RS256, Aussteller, Zielgruppe, Ablauf) */
async function verifyIdToken(token, projectId) {
  const parts = (token || '').split('.');
  if (parts.length !== 3) return null;
  const [h, p, sig] = parts;
  let header, payload;
  try { header = jsonPart(h); payload = jsonPart(p); } catch { return null; }
  if (header.alg !== 'RS256') return null;
  const jwk = (await googleKeys()).find(k => k.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(sig), new TextEncoder().encode(h + '.' + p));
  const now = Math.floor(Date.now() / 1000);
  if (!ok || payload.aud !== projectId || payload.iss !== 'https://securetoken.google.com/' + projectId) return null;
  if (!(payload.exp > now) || payload.iat > now + 300 || !payload.sub) return null;
  return payload;
}

/* Mistral (Chat Completions, JSON-Modus) */
async function askMistral(env, prompt, reply) {
  if (!env.MISTRAL_API_KEY) return reply(502, { error: 'api_key' });
  let r;
  try {
    r = await fetch('https://api.mistral.ai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.MISTRAL_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: env.MISTRAL_MODEL || 'mistral-large-latest',
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: 'json_object' },
        max_tokens: 4000
      })
    });
  } catch { return reply(502, { error: 'upstream' }); }
  if (r.status === 429) return reply(429, { error: 'rate_limited' });
  if (r.status === 401 || r.status === 403) return reply(502, { error: 'api_key' });
  if (!r.ok) return reply(502, { error: 'upstream', status: r.status });
  const j = await r.json();
  const c = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
  const text = typeof c === 'string' ? c : Array.isArray(c) ? c.map(x => x.text || '').join('') : '';
  return reply(200, { text, model: j.model });
}

const list = s => (s || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = list(env.ALLOWED_ORIGINS);
    const cors = {
      'Access-Control-Allow-Origin': allowed.includes(origin.toLowerCase()) ? origin : allowed[0] || '',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin'
    };
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return reply(405, { error: 'method' });
    if (origin && !allowed.includes(origin.toLowerCase())) return reply(403, { error: 'origin' });

    const user = await verifyIdToken((request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''), env.FIREBASE_PROJECT_ID).catch(() => null);
    if (!user) return reply(401, { error: 'login' });
    const emails = list(env.ALLOWED_EMAILS);
    if (emails.length && !(user.email && user.email_verified !== false && emails.includes(user.email.toLowerCase()))) return reply(403, { error: 'not_allowed' });

    let prompt;
    try { ({ prompt } = await request.json()); } catch { return reply(400, { error: 'body' }); }
    if (typeof prompt !== 'string' || !prompt || prompt.length > MAX_PROMPT) return reply(400, { error: 'prompt' });

    if ((env.PROVIDER || 'mistral') === 'mistral') return askMistral(env, prompt, reply);

    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    try {
      const msg = await client.beta.messages.create({
        model: env.MODEL || 'claude-opus-5-5',
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'medium' },
        messages: [{ role: 'user', content: prompt }]
      });
      if (msg.stop_reason === 'refusal') return reply(422, { error: 'refusal' });
      const text = msg.content.filter(b => b.type === 'text').map(b => b.text).join('');
      return reply(200, { text, model: msg.model });
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError) return reply(429, { error: 'rate_limited' });
      if (e instanceof Anthropic.AuthenticationError) return reply(502, { error: 'api_key' });
      if (e instanceof Anthropic.APIError) return reply(502, { error: 'upstream', status: e.status });
      return reply(500, { error: 'internal' });
    }
  }
};
