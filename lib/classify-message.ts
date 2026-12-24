export const CHAT_CATEGORIES = [
  'societe',
  'services',
  'prospect_projet',
  'devis_prix',
  'consultation_rdv',
  'conception_3d',
  'stands_sur_mesure',
  'atelier_fabrication',
  'led_eclairage',
  'logistique_montage',
  'pavillon_3d',
  'contact_partenariat',
  'salutation',
  'hors_sujet',
] as const;

export type ChatCategory = (typeof CHAT_CATEGORIES)[number];

const CATEGORY_SET = new Set<string>(CHAT_CATEGORIES);

export function normalizeCategory(raw: string | null | undefined): ChatCategory | null {
  if (!raw) return null;
  const clean = raw.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
  return CATEGORY_SET.has(clean) ? (clean as ChatCategory) : null;
}

/**
 * Strips an optional `[[CAT:<category>]]` prefix produced by the model.
 */
export function extractTaggedCategory(rawReply: string): {
  category: ChatCategory | null;
  reply: string;
} {
  const m = rawReply.match(/^\s*\[{1,2}CAT\s*:\s*([a-z0-9_ -]+)\s*\]{1,2}\s*/i);
  if (!m) return { category: null, reply: rawReply.trim() };
  const category = normalizeCategory(m[1]);
  const reply = rawReply.slice(m[0].length).trim();
  return { category, reply };
}

const RULES: Array<{ cat: ChatCategory; weight: number; re: RegExp }> = [
  {
    cat: 'devis_prix',
    weight: 5,
    re: /\b(devis|prix|tarif|co[uû]t|budget|combien|estimation|quote|pricing|price|cost|quote me|ch7al|chhal|taman|bch7al|bshhal|thaman)\b|ثمن|سعر|ميزانية|كم يكلف/i,
  },
  {
    cat: 'consultation_rdv',
    weight: 5,
    re: /\b(rendez[- ]?vous|rdv|consultation|consulter|rappeler|appel|visioconf[eé]rence|meeting|book a call|schedule|appointment|briefing|audit|conseil|istichara|mawid)\b|استشارة|موعد/i,
  },
  {
    cat: 'prospect_projet',
    weight: 5,
    re: /\b(gitex|sib\b|airshow|wca|siel|salon|foire|congr[eè]s|exhibition|trade show|expo\b|m2|m²|m[eè]tres? carr[eé]s?|sq\s?m|octobre|novembre|prochain salon|notre projet|j'ai un projet|we have a booth|need a stand|need a booth|bghit stand|nsawb stand|mashrou3)\b|معرض|مساحة/i,
  },
  {
    cat: 'societe',
    weight: 4,
    re: /\b(exora events|exora|soci[eé]t[eé]|entreprise|agence|compagnie|qui [eê]tes[- ]vous|who are you|about you|your company|histoire|exp[eé]rience|bas[eé]s? o[uù]|maroc|casablanca|rabat|marrakech|r[eé]f[eé]rences?|clients?|portfolio|r[eé]alisations?|charika)\b|شركة|من أنتم/i,
  },
  {
    cat: 'services',
    weight: 4,
    re: /\b(services?|prestations?|savoir[- ]faire|que faites[- ]vous|proposez[- ]vous|what do you do|offer|capabilities|m[eé]thode|5 [eé]tapes|khadamat)\b|خدمات|ماذا تقدمون/i,
  },
  {
    cat: 'conception_3d',
    weight: 4,
    re: /\b(conception|design|plans?|rendus?|3d|visite virtuelle|maquette 3d|architecture|concept|mod[eé]lisation|render)\b|تصميم|ثلاثي الأبعاد/i,
  },
  {
    cat: 'stands_sur_mesure',
    weight: 4,
    re: /\b(stands? sur mesure|modulables?|pavillons? pays|custom booths?|custom stands?|modular|island booth|double[- ]deck|pavill?ions?|pavillons?)\b|جناح|منصة عرض/i,
  },
  {
    cat: 'atelier_fabrication',
    weight: 4,
    re: /\b(atelier|fabrication|menuiserie|laque|placage|noyer|ch[eê]ne|claustras?|m[eé]tal|laiton|dorure|structures? suspendues?|wood|carpentry|metalwork|build|execute|finitions?|sana3a)\b|تصنيع|نجارة|ورشة/i,
  },
  {
    cat: 'led_eclairage',
    weight: 4,
    re: /\b(led|murs? led|[eé]crans?|audiovisuel|[eé]clairage|lumi[eè]re|projecteurs?|impression grand format|signal[eé]tique|lighting|av\b|signage|print|video wall)\b|شاشة|إضاءة/i,
  },
  {
    cat: 'logistique_montage',
    weight: 4,
    re: /\b(logistique|transport|montage|d[eé]montage|installation|stockage|r[eé]emploi|d[eé]lai|livraison|setup|dismantle|shipping|storage|tarkib)\b|تركيب|نقل|تخزين/i,
  },
  {
    cat: 'pavillon_3d',
    weight: 4,
    re: /\b(comptoir|accueil|lounge|caf[eé]|salle de r[eé]union|table de 4,2|98 pouces|galerie|maquette au 1\/14|enseigne suspendue|kaspersky|ctiba|catic|comen|tr[eé]sorerie|istituto)\b/i,
  },
  {
    cat: 'contact_partenariat',
    weight: 4,
    re: /\b(contact|email|mail|t[eé]l[eé]phone|num[eé]ro|whatsapp|adresse|partenariat|recrutement|emploi|stage|fournisseur|career|job|partner)\b|تواصل|هاتف|بريد|شراكة/i,
  },
  {
    cat: 'salutation',
    weight: 2,
    re: /^(bonjour|bonsoir|salut|coucou|hello|hi|hi again|hey|salam|slm|marhba|merci|thanks|thank you|ok|d'accord|super|parfait|ça va|cv|labas|good morning|good evening|السلام عليكم|شكرا|مرحبا)[\s!?.]*$/i,
  },
];

/**
 * Deterministic multilingual fallback classifier covering Exora Events intents in FR/EN/AR/Darija.
 */
export function classifyMessageFallback(prompt: string): ChatCategory {
  const clean = prompt.trim();
  if (!clean) return 'hors_sujet';

  const scores = new Map<ChatCategory, number>();
  for (const rule of RULES) {
    if (rule.re.test(clean)) {
      scores.set(rule.cat, (scores.get(rule.cat) ?? 0) + rule.weight);
    }
  }

  let best: ChatCategory | null = null;
  let bestScore = 0;
  for (const [cat, score] of scores) {
    if (score > bestScore) {
      best = cat;
      bestScore = score;
    }
  }
  return best ?? 'hors_sujet';
}

