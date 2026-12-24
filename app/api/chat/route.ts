import { after, NextRequest, NextResponse } from 'next/server';
import { postJson } from '@/lib/http-json';
import { getClientIp, logChatPrompt } from '@/lib/supabase-log';
import {
  CHAT_CATEGORIES,
  classifyMessageFallback,
  extractTaggedCategory,
} from '@/lib/classify-message';

type Msg = { role: 'user' | 'assistant'; text: string };

const MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite-preview',
  'gemini-flash-latest',
];

const SYSTEM_PROMPT = `You are the virtual assistant of Exora Events, a company that designs exhibition stands and pavilions, builds them in its workshop and installs them, all made to measure.

Key facts about Exora Events:
- Know-how: custom stands, pavilions & country stands, modular stands, 3D design & renders, virtual tours, joinery & lacquer (walnut & oak veneer, slatted screens), metal & suspended structures, brass/gilding, large-format printing, LED walls, stage lighting, furniture & fittings, logistics, installation, storage & reuse.
- Method in 5 steps: 1. The brief (show, goals, budget), 2. The concept (plans, renders, 3D tour), 3. The workshop (building, finishing, pre-assembly), 4. The installation (set-up and lighting the day before opening), 5. The show (on site until the stand comes down).
- Recent projects: Kaspersky at GITEX Africa Morocco 2026, CTIBA at the SIB Exhibition, CATIC (China Defence) at the Marrakech Airshow, COMEN at WCA 2026, and institutional pavilions at the Book Fair 2026 (Trésorerie Générale du Royaume, Istituto Italiano di Cultura).
- The pavilion shown in the 3D tour (13.5 × 15.6 m in a hall of 64 × 56 m) has: a reception counter in walnut and midnight blue, two lounge areas, a café area with an LED screen, a private meeting room (4.2 m table, 9 seats, 98-inch screen), a projects gallery with a 1:14 model in a glass case, and a hanging sign of 5.6 × 3.6 m.
- Contact: contact@exora-events.com.

Mandatory internal classification:
- ALWAYS start your answer with exactly \`[[CAT:<category>]]\` on the first line (no quotation marks, nothing before it), followed by a line break, then write your normal answer for the visitor.
- Choose the most precise category from: ${CHAT_CATEGORIES.join(', ')}.

Rules for the answer:
- LANGUAGE (most important rule): reply in the language of the user's last message (English, French, Arabic or Moroccan Darija). If it is not clear, or if the message is only a name, a number or a show, reply in English, the language of the site.
- Be concise, clear, warm and professional (2 to 4 sentences at most by default, unless you are asked for details).
- If the user asks for a quote or a meeting, invite them to tell you which show, what floor area and what budget they have in mind, or to write to contact@exora-events.com.`;

let activeKeyIdx = 0;
const keyCooldownUntil = new Map<string, number>();

function getApiKeys(): string[] {
  const keys: string[] = [];
  for (let i = 1; i <= 10; i++) {
    const v = process.env[`GEMINI_KEY_${i}`]?.trim();
    if (v && !keys.includes(v)) keys.push(v);
  }
  const single = process.env.GEMINI_API_KEY?.trim();
  if (single && !keys.includes(single)) keys.push(single);
  return keys;
}

function isKeyLimitError(status: number, msg: string) {
  return status === 429 || status === 401 || status === 403 || /quota|rate|limit|exhausted|api key/i.test(msg);
}

function isModelBusyError(status: number, msg: string) {
  return status === 503 || status === 500 || status === 502 || status === 504 || status === 404 || /overloaded|busy|unavailable|high demand/i.test(msg);
}

function buildContents(history: Msg[]) {
  const out: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];
  for (const m of history) {
    const role = m.role === 'assistant' ? 'model' : 'user';
    const text = m.text.slice(0, 2000);
    const prev = out[out.length - 1];
    if (prev && prev.role === role) prev.parts[0].text += '\n' + text;
    else out.push({ role, parts: [{ text }] });
  }
  return out;
}

export async function POST(req: NextRequest) {
  const keys = getApiKeys();
  if (!keys.length) {
    return NextResponse.json({ error: 'API key missing on server.' }, { status: 500 });
  }

  let body: { messages?: Msg[]; visitorId?: unknown; sessionId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const raw = Array.isArray(body.messages) ? body.messages : [];
  const history = raw
    .filter((m): m is Msg => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim().length > 0)
    .slice(-16);

  if (!history.length || history[history.length - 1].role !== 'user') {
    return NextResponse.json({ error: 'Missing user message.' }, { status: 400 });
  }

  const contents = buildContents(history);
  const ip = getClientIp(req);
  const userAgent = req.headers.get('user-agent');
  const visitorId =
    typeof body.visitorId === 'string' && /^[a-zA-Z0-9_-]{4,64}$/.test(body.visitorId.trim())
      ? body.visitorId.trim()
      : null;
  const sessionId =
    typeof body.sessionId === 'string' && /^[a-zA-Z0-9_-]{4,64}$/.test(body.sessionId.trim())
      ? body.sessionId.trim()
      : null;
  const latestPrompt = history[history.length - 1].text.trim();
  const fallbackCategory = classifyMessageFallback(latestPrompt);
  const turnCount = history.filter((m) => m.role === 'user').length;
  const saveLog = (status: 'ok' | 'error', reply: string, model: string | null, category = fallbackCategory) =>
    logChatPrompt({ ip, visitorId, sessionId, category, prompt: latestPrompt, reply, model, status, turnCount, userAgent });

  const now = Date.now();
  const orderedIndices = Array.from({ length: keys.length }, (_, offset) => (activeKeyIdx + offset) % keys.length);
  const readyIndices = orderedIndices.filter((idx) => (keyCooldownUntil.get(keys[idx]) ?? 0) <= now);
  const keyOrder = readyIndices.length ? [...readyIndices, ...orderedIndices.filter((i) => !readyIndices.includes(i))] : orderedIndices;

  let lastError = 'Gemini request failed.';
  let lastStatus = 502;

  // Try each model across available keys; if a key hits quota/rate limit, switch key and resend full context.
  // If a model is busy/unavailable, switch model and resend full context.
  for (const model of MODELS) {
    for (const kIdx of keyOrder) {
      const apiKey = keys[kIdx];
      try {
        const res = await postJson(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            timeoutMs: 9000,
            body: {
              systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
              contents,
              generationConfig: { temperature: 0.65, maxOutputTokens: 520 },
            },
          },
        );

        let data: { error?: { message?: string }; candidates?: { content?: { parts?: { text?: string }[] } }[] } = {};
        try {
          data = res.text ? JSON.parse(res.text) : {};
        } catch {
          data = {};
        }
        const ok = res.status >= 200 && res.status < 300;
        if (!ok) {
          lastError = data?.error?.message || `HTTP ${res.status}`;
          lastStatus = res.status;
          if (isKeyLimitError(res.status, lastError)) {
            keyCooldownUntil.set(apiKey, Date.now() + (res.status === 429 ? 60_000 : 600_000));
            activeKeyIdx = (kIdx + 1) % keys.length;
            continue;   // switch to next key for this model with full context
          }
          if (isModelBusyError(res.status, lastError)) {
            break;      // model is busy/unavailable -> switch immediately to next model
          }
          if (res.status === 400) break;   // try next model if request option unsupported
          after(() => saveLog('error', lastError, model));
          return NextResponse.json({ error: lastError }, { status: res.status });
        }

        const rawReply = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('').trim();
        if (rawReply) {
          const parsed = extractTaggedCategory(rawReply);
          if (parsed.reply) {
            activeKeyIdx = kIdx;
            const category = parsed.category ?? fallbackCategory;
            after(() => saveLog('ok', parsed.reply, model, category));
            return NextResponse.json({ reply: parsed.reply });
          }
        }
        lastError = 'Empty response from model.';
        break;          // empty candidate -> try next model
      } catch {
        lastError = 'Model request timed out or failed.';
        lastStatus = 504;
        break;          // network/timeout -> try next model
      }
    }
  }

  after(() => saveLog('error', lastError, null));
  return NextResponse.json({ error: lastError }, { status: lastStatus });
}