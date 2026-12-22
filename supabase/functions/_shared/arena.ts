import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

export const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const allowedOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  if (!origin) return {};
  if (allowedOrigins.length > 0 && !allowedOrigins.includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

export class HttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function requireActiveMember(req: Request): Promise<{ id: string; email?: string }> {
  const auth = req.headers.get('Authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) throw new HttpError(401, 'unauthenticated', 'Missing bearer token');

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) {
    throw new HttpError(401, 'unauthenticated', 'Invalid or expired session');
  }

  const { data: member, error: mErr } = await admin
    .from('members')
    .select('id, account_status, deleted_at')
    .eq('id', data.user.id)
    .maybeSingle();

  if (mErr || !member || member.account_status !== 'active' || member.deleted_at) {
    throw new HttpError(403, 'forbidden', 'Active Sundarbans membership required');
  }
  return { id: data.user.id, email: data.user.email };
}

export async function requireArenaAdmin(req: Request): Promise<string> {
  const user = await requireActiveMember(req);
  const { error } = await admin.rpc('svc_assert_arena_admin', { p_actor: user.id });
  if (error) {
    throw new HttpError(403, 'forbidden', 'Arena admin privileges required');
  }
  return user.id;
}

export async function readJson(req: Request, maxBytes = 100_000): Promise<Record<string, unknown>> {
  const ct = req.headers.get('Content-Type') ?? '';
  if (!ct.includes('application/json')) {
    throw new HttpError(415, 'unsupported_media_type', 'Content-Type must be application/json');
  }
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, 'too_large', 'Request body too large');
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    return parsed as Record<string, unknown>;
  } catch {
    throw new HttpError(400, 'invalid_input', 'Invalid JSON object');
  }
}

export function serveArena(name: string, handler: (req: Request) => Promise<unknown>) {
  Deno.serve(async (req) => {
    const cors = corsHeaders(req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const reply = (status: number, body: unknown) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });

    if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

    try {
      return reply(200, await handler(req));
    } catch (e) {
      if (e instanceof HttpError) return reply(e.status, { error: e.code, message: e.message });
      console.error(`${name}:`, e);
      return reply(500, { error: 'internal_error', message: 'Unexpected server error' });
    }
  });
}

export function istDateString(d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}
