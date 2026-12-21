import http from 'node:http';
import https from 'node:https';

export interface PostJsonOptions {
  headers?: Record<string, string>;
  body: unknown;
  timeoutMs?: number;
  retries?: number;
}

export interface PostJsonResult {
  status: number;
  text: string;
}

const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const IPV4_FALLBACK_CODES = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ENETUNREACH', 'EHOSTUNREACH', 'EADDRNOTAVAIL']);

function sendOnce(
  parsed: URL,
  payload: string,
  headers: Record<string, string>,
  timeoutMs: number,
  family?: 4,
): Promise<PostJsonResult> {
  const client = parsed.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };

    const req = client.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || undefined,
        path: `${parsed.pathname}${parsed.search}`,
        method: 'POST',
        headers,
        ...(family ? { family } : {}),
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => {
          finish(() =>
            resolve({
              status: res.statusCode ?? 0,
              text: Buffer.concat(chunks).toString('utf8'),
            }),
          );
        });
        res.on('error', (err) => finish(() => reject(err)));
      },
    );

    const timer = setTimeout(() => {
      const err = new Error(`Request timed out after ${timeoutMs}ms`);
      req.destroy(err);
      finish(() => reject(err));
    }, timeoutMs);

    req.on('error', (err) => finish(() => reject(err)));
    req.write(payload);
    req.end();
  });
}

/**
 * Posts JSON over Node http/https using IPv4 first to avoid Node 18 fetch/undici IPv6 stalls,
 * falling back to system default DNS if IPv4 is unavailable, with optional retries.
 */
export async function postJson(url: string, opts: PostJsonOptions): Promise<PostJsonResult> {
  const parsed = new URL(url);
  const payload = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
  const timeoutMs = opts.timeoutMs ?? 7000;
  const maxAttempts = Math.max(1, (opts.retries ?? 0) + 1);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Content-Length': String(Buffer.byteLength(payload)),
    ...opts.headers,
  };

  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      let res: PostJsonResult;
      try {
        res = await sendOnce(parsed, payload, headers, timeoutMs, 4);
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code;
        if (code && IPV4_FALLBACK_CODES.has(code)) {
          res = await sendOnce(parsed, payload, headers, timeoutMs);
        } else {
          throw err;
        }
      }

      if (!RETRYABLE_STATUSES.has(res.status) || attempt === maxAttempts) {
        return res;
      }
      lastErr = new Error(`HTTP ${res.status}: ${res.text.slice(0, 200)}`);
    } catch (err) {
      lastErr = err;
      if (attempt === maxAttempts) throw err;
    }

    await new Promise((r) => setTimeout(r, 350 * attempt));
  }

  throw lastErr instanceof Error ? lastErr : new Error('Request failed');
}
