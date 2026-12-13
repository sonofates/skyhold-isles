import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { isIP } from 'node:net';
import { URL } from 'node:url';
import process from 'node:process';
import { landing, card } from './social.ts';
import { Pool } from 'pg';
import { checkCode, details, personalize, Problem, start, submit } from './challenges.ts';

const limits = {
  start: [30, 12],
  score: [20, 6],
  share: [40, 15],
  invite: [120, 60],
  play: [120, 60],
  image: [60, 20],
  invalid: [20, 10],
} as const;
type Route = keyof typeof limits;
const cookieName = '__Host-skyhold';
const mac = (key: string, text: string) => createHmac('sha256', key).update(text).digest('hex');

function playerFor(request: Request, secret: string) {
  const raw = request.headers
    .get('cookie')
    ?.split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith(cookieName + '='))
    ?.slice(cookieName.length + 1);
  const match = raw?.match(/^([a-f0-9]{32})\.([a-f0-9]{64})$/);
  if (match && timingSafeEqual(Buffer.from(match[2]), Buffer.from(mac(secret, 'auth:' + match[1]))))
    return { id: match[1] };
  const id = randomBytes(16).toString('hex');
  return {
    id,
    cookie:
      cookieName +
      '=' +
      id +
      '.' +
      mac(secret, 'auth:' + id) +
      '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000',
  };
}

async function charge(db: Pool, route: Route, ip: string, player: string) {
  // A single statement increments both shared counters, including invalid attempts.
  const { rows } = await db.query<{ subject: string; hits: number }>(
    `with expired as (
       delete from skyhold.quota where bucket < now()-interval '3 minutes'
     )
     insert into skyhold.quota(route,subject,bucket,hits)
     values ($1,$2,date_trunc('minute',now()),1),($1,$3,date_trunc('minute',now()),1)
     on conflict(route,subject,bucket) do update set hits=skyhold.quota.hits+1
     returning subject,hits`,
    [route, ip, player],
  );
  if (rows.some((r) => r.hits > limits[route][r.subject === ip ? 0 : 1])) throw new Problem(429, 'rate');
}

async function payload(req: Request, url: URL) {
  if (req.method !== 'POST') throw new Problem(405, 'method');
  const origin = req.headers.get('origin');
  if (origin && origin !== url.origin) throw new Problem(403, 'origin');
  if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json')
    throw new Problem(415, 'json');
  const max = 256 * 1024;
  if (Number(req.headers.get('content-length')) > max) throw new Problem(413, 'size');
  const raw = await req.arrayBuffer();
  if (raw.byteLength > max) throw new Problem(413, 'size');
  try {
    return JSON.parse(Buffer.from(raw).toString('utf8')) as unknown;
  } catch {
    throw new Problem(400, 'json');
  }
}

export async function serve(request: Request, db: Pool, secret: string, address: string) {
  const headers = new Headers({ 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' });
  const json = (value: unknown, status = 200) => Response.json(value, { status, headers });
  try {
    if (!isIP(address) || secret.length < 32) throw new Problem(503, 'unavailable');
    const url = new URL(request.url);
    const query = url.searchParams;
    const path = /^\/(play|og)\/([\w-]{16})(?:\.jpg)?$/.exec(url.pathname);
    const op = path ? (path[1] === 'play' ? 'play' : 'image') : query.get('op') ?? '';
    const route: Route = Object.hasOwn(limits, op) ? (op as Route) : 'invalid';
    const user = playerFor(request, secret);
    if (user.cookie) headers.set('set-cookie', user.cookie);
    const player = mac(secret, 'player:' + user.id);
    await charge(db, route, mac(secret, 'ip:' + address), player);

    switch (route) {
      case 'start':
        return json(await start(db, player, await payload(request, url)), 201);
      case 'share':
        return json(await personalize(db, player, await payload(request, url)));
      case 'score':
        return json(await submit(db, player, query.get('attempt'), await payload(request, url)));
      case 'play':
      case 'image': {
        if (request.method !== 'GET') throw new Problem(405, 'method');
        const info = await details(db, checkCode(path?.[2] ?? query.get('code')));
        if (route === 'image') {
          headers.set('content-type', 'image/jpeg');
          headers.set('cache-control', 'private, max-age=3600');
          return new Response(await card(info), { headers });
        }
        headers.set('content-type', 'text/html; charset=utf-8');
        headers.set(
          'content-security-policy',
          "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'",
        );
        return new Response(landing(info, url.origin), { headers });
      }
      case 'invite': {
        if (request.method !== 'GET') throw new Problem(405, 'method');
        const { attempts, wins } = await details(db, checkCode(query.get('code')));
        return json({ attempts, wins });
      }
      default:
        throw new Problem(404, 'route');
    }
  } catch (e) {
    if (e instanceof Problem) {
      if (e.status === 429) headers.set('retry-after', '60');
      return json({ error: e.message }, e.status);
    }
    return json({ error: 'unavailable' }, 503);
  }
}

let pool: Pool | undefined;
export async function handle(req: Request) {
  const connectionString = process.env.SKYHOLD_DATABASE_URL;
  const secret = process.env.SKYHOLD_SECRET;
  // Only the Vercel ingress supplies this address. Local integration tests
  // inject a loopback address directly into serve, never through this header.
  const ip = process.env.VERCEL === '1' ? req.headers.get('x-vercel-forwarded-for') : null;
  if (!connectionString || !secret || !ip)
    return Response.json({ error: 'unavailable' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  pool ??= new Pool({
    connectionString,
    max: 3,
    connectionTimeoutMillis: 3000,
    idleTimeoutMillis: 10000,
    ssl: { rejectUnauthorized: true },
  });
  return serve(req, pool, secret, ip);
}
