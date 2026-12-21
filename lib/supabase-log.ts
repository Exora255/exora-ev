import type { NextRequest } from 'next/server';
import { postJson } from '@/lib/http-json';

export interface ChatLogEntry {
  ip: string;
  visitorId?: string | null;
  sessionId?: string | null;
  category?: string | null;
  prompt: string;
  reply?: string | null;
  model?: string | null;
  status?: 'ok' | 'error';
  turnCount?: number;
  userAgent?: string | null;
}

function cleanIpCandidate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let ip = raw.trim().replace(/^"+|"+$/g, '');
  if (!ip) return null;

  // Handle bracketed IPv6 like [::1]:1234
  if (ip.startsWith('[')) {
    const endBracket = ip.indexOf(']');
    if (endBracket !== -1) ip = ip.slice(1, endBracket);
  } else {
    // Strip optional port on IPv4 like 203.0.113.42:54321
    const ipv4Port = ip.match(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/);
    if (ipv4Port) ip = ipv4Port[1];
  }

  ip = ip.replace(/^::ffff:/i, '');
  if (!ip || ip.toLowerCase() === 'unknown') return null;
  return ip.slice(0, 100);
}

/**
 * Extracts the best-effort client IP address from reverse-proxy request headers.
 */
export function getClientIp(req: Pick<NextRequest, 'headers'>): string {
  const singleHeaders = ['cf-connecting-ip', 'x-vercel-forwarded-for', 'x-real-ip'];
  for (const name of singleHeaders) {
    const val = req.headers.get(name);
    if (!val) continue;
    const first = name === 'x-vercel-forwarded-for' ? val.split(',')[0] : val;
    const cleaned = cleanIpCandidate(first);
    if (cleaned) return cleaned;
  }

  const xForwardedFor = req.headers.get('x-forwarded-for');
  if (xForwardedFor) {
    for (const part of xForwardedFor.split(',')) {
      const cleaned = cleanIpCandidate(part);
      if (cleaned) return cleaned;
    }
  }

  const forwarded = req.headers.get('forwarded');
  if (forwarded) {
    const match = forwarded.match(/for=([^;,\s]+)/i);
    const cleaned = cleanIpCandidate(match?.[1]);
    if (cleaned) return cleaned;
  }

  return 'unknown';
}

function getSupabaseConfig() {
  const rawUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  const url = rawUrl
    .replace(/\/+$/, '')
    .replace(/\/rest\/v1$/i, '')
    .replace(/\/+$/, '');
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  const rawTable = process.env.SUPABASE_CHAT_TABLE?.trim() || 'chat_logs';
  const table = /^[a-zA-Z0-9_]+$/.test(rawTable) ? rawTable : 'chat_logs';

  if (!url || !key || (!url.startsWith('https://') && !url.startsWith('http://'))) {
    return null;
  }
  return { url, key, table };
}

/**
 * Inserts one chatbot prompt log row into Supabase via PostgREST.
 * Never throws so database issues or missing credentials do not break chat replies.
 */
export async function logChatPrompt(entry: ChatLogEntry): Promise<boolean> {
  const cfg = getSupabaseConfig();
  if (!cfg) return false;

  const headers: Record<string, string> = {
    apikey: cfg.key,
    'Content-Type': 'application/json',
    Prefer: 'return=minimal',
  };
  // Legacy Supabase JWT keys require Authorization Bearer; newer sb_secret_/sb_publishable_ keys must only use apikey.
  if (cfg.key.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${cfg.key}`;
  }

  const baseBody = {
    ip: entry.ip.slice(0, 100),
    prompt: entry.prompt.slice(0, 4000),
    reply: entry.reply ? entry.reply.slice(0, 8000) : null,
    model: entry.model ?? null,
    status: entry.status ?? 'ok',
    turn_count: Math.max(1, entry.turnCount ?? 1),
    user_agent: entry.userAgent ? entry.userAgent.slice(0, 500) : null,
  };
  const fullBody = {
    ...baseBody,
    visitor_id: entry.visitorId ? entry.visitorId.slice(0, 64) : null,
    session_id: entry.sessionId ? entry.sessionId.slice(0, 64) : null,
    category: entry.category ? entry.category.slice(0, 64) : null,
  };

  try {
    let res = await postJson(`${cfg.url}/rest/v1/${cfg.table}`, {
      headers,
      timeoutMs: 7000,
      retries: 2,
      body: fullBody,
    });

    // If new columns haven't been added via SQL migration yet, fall back cleanly so no prompt is lost.
    if ((res.status === 400 || res.status === 404) && /PGRST204|visitor_id|session_id|category/i.test(res.text)) {
      console.warn('[supabase-log] Run supabase/chat_logs.sql to add visitor_id, session_id and category columns; saving without them for now.');
      res = await postJson(`${cfg.url}/rest/v1/${cfg.table}`, {
        headers,
        timeoutMs: 7000,
        retries: 2,
        body: baseBody,
      });
    }

    if (res.status < 200 || res.status >= 300) {
      console.warn('[supabase-log] Failed to insert chat log:', res.status, res.text.slice(0, 200));
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[supabase-log] Error inserting chat log:', err instanceof Error ? err.message : 'unknown error');
    return false;
  }
}

