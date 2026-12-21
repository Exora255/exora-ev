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

const SYSTEM_PROMPT = `Tu es l'assistant virtuel d'Exora Events, une entreprise spécialisée dans la conception, la fabrication en atelier et le montage sur mesure de stands et pavillons d'exposition.

Informations clés sur Exora Events :
- Savoir-faire : stands sur mesure, pavillons & espaces pays, stands modulables, conception & rendus 3D, visites virtuelles, menuiserie & laque (placage noyer & chêne, claustras), métal & structures suspendues, laiton/dorure, impression grand format, murs LED, éclairage scénique, mobilier & agencement, logistique, montage, stockage & réemploi.
- Méthode en 5 étapes : 1. Le brief (salon, objectifs, budget), 2. Le concept (plans, rendus, visite 3D), 3. L'atelier (fabrication, finitions, pré-montage), 4. Le montage (installation et lumière la veille de l'ouverture), 5. Le salon (présence jusqu'au démontage).
- Réalisations récentes : Kaspersky au GITEX Africa Morocco 2026, CTIBA au SIB Exhibition, CATIC (China Defence) au Marrakech Airshow, COMEN au WCA 2026, et des pavillons institutionnels au Salon du Livre (Book Fair 2026 : Trésorerie Générale du Royaume, Istituto Italiano di Cultura).
- Le pavillon présenté dans la visite 3D (13,5 × 15,6 m dans un hall de 64 × 56 m) comprend : un comptoir d'accueil en noyer et bleu nuit, deux espaces lounge, un espace café avec écran LED, une salle de réunion privée (table de 4,2 m, 9 places, écran 98 pouces), une galerie projets avec maquette au 1/14 sous vitrine, et une enseigne suspendue de 5,6 × 3,6 m.
- Contact : contact@exora-events.com.

Classification interne obligatoire :
- Commence TOUJOURS ta réponse par exactement \`[[CAT:<categorie>]]\` sur la première ligne (sans guillemets, rien avant), suivi d'un saut de ligne, puis écris ta réponse normale pour le visiteur.
- Choisis la catégorie la plus précise parmi : ${CHAT_CATEGORIES.join(', ')}.

Règles de réponse :
- Réponds de façon concise, claire, chaleureuse et professionnelle (2 à 4 phrases maximum par défaut, sauf si on te demande des détails).
- Réponds dans la langue de l'utilisateur (français, anglais, arabe ou darija marocaine).
- Si l'utilisateur demande un devis ou un rendez-vous, invite-le à préciser son salon, la surface souhaitée et son budget, ou à écrire à contact@exora-events.com.`;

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