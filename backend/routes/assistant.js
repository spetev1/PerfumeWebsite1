// backend/routes/assistant.js
const express = require("express");
const router = express.Router();
const Perfume = require("../models/Perfume");
const openai = require("../lib/openai");

const EUR_TO_BGN = 1.95583;

// ---------------------------- helpers
const norm = (s = "") => String(s).toLowerCase().replace(/\s+/g, " ").trim();
const round2 = (x) => (typeof x === "number" ? Math.round(x * 100) / 100 : x);
const toNum = (v) => {
  if (v == null) return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const n = parseFloat(String(v).replace(/[^\d.,-]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const isBG = (lang) => String(lang || "").toLowerCase().startsWith("bg");

function genderAliases(g) {
  if (!g) return [];
  const v = String(g).toLowerCase();
  if (v === "men" || v === "male" || v === "мъжки") return ["men", "male", "мъжки"];
  if (v === "women" || v === "female" || v === "женски" || v === "дамски") return ["women", "female", "женски", "дамски"];
  if (v === "unisex" || v === "унисекс") return ["unisex", "унисекс"];
  return [];
}
function extractName(p, lang) {
  const en =
    (p.name && typeof p.name === "object" && (p.name.en || p.name.EN)) ||
    (typeof p.name === "string" ? p.name : null) ||
    (p.title && (p.title.en || p.title.EN)) ||
    (typeof p.title === "string" ? p.title : "") || "";
  const bg =
    (p.name && typeof p.name === "object" && (p.name.bg || p.name.BG)) ||
    (p.title && (p.title.bg || p.title.BG)) ||
    en;
  return isBG(lang) ? bg : en;
}
function extractPriceEUR(p) {
  return (
    (typeof p.priceEUR === "number" && p.priceEUR) ??
    (typeof p.price === "number" ? p.price : toNum(p.price)) ??
    toNum(p?.price?.eur) ??
    toNum(p?.price?.EUR) ??
    null
  );
}
function extractGender(p) {
  return (p.gender || p.category || "").toString().toLowerCase();
}
function pickImage(p, brand, name) {
  const direct = p.image || p.imageUrl || (Array.isArray(p.images) && p.images[0]) || null;
  if (direct) return direct;
  const slug = p.slug || slugify(`${brand}-${name}`);
  return `/images/${slug}.jpg`;
}

// ---------- lightweight NL parsing (BG/EN) for notes/budget/gender/promo
const NOTE_MAP = [
  { key: "vanilla", re: /(vanill|ванил)/i },
  { key: "citrus", re: /(citrus|цитрус)/i },
  { key: "rose", re: /(rose|роза)/i },
  { key: "oud", re: /(oud|агар|уд)/i },
  { key: "woody", re: /(wood|дърв)/i },
  { key: "amber", re: /(amber|амбър|кехлибар)/i },
  { key: "musk", re: /(musk|муск)/i },
  { key: "floral", re: /(floral|цвет)/i },
  { key: "sweet", re: /(sweet|слад)/i },
  { key: "fruity", re: /(fruit|плод)/i },
  { key: "aquatic", re: /(aqua|воден|акват)/i },
  { key: "green", re: /(green|зелен)/i },
  { key: "spicy", re: /(spice|подправ)/i },
  { key: "leather", re: /(leather|кожа)/i },
  { key: "gourmand", re: /(gourmand|десерт|сладкар)/i },
];
function parseNotes(text) {
  const t = String(text || "");
  const res = [];
  for (const n of NOTE_MAP) if (n.re.test(t)) res.push(n.key);
  // директно улавяне на „ванилия“
  if (/(ванилия|ванилов|vanilla)/i.test(t) && !res.includes("vanilla")) res.push("vanilla");
  return res.slice(0, 3);
}
function parseBudget(text) {
  const t = String(text || "").toLowerCase();
  const nums = [...t.matchAll(/(\d+[.,]?\d*)/g)].map((m) => Number(m[1].replace(",", ".")));
  if (!nums.length) return null;
  const hasBGN = /(bgn|лв|leva|лев|лева)/i.test(t);
  const hasEUR = /(eur|€|евро)/i.test(t);
  const currency = hasBGN ? "BGN" : "EUR";
  const max = nums[0];
  return { currency, min: null, max };
}
function parseGender(text) {
  const t = String(text || "").toLowerCase();
  if (/(men|male|мъж(ки)?)/i.test(t)) return "men";
  if (/(women|female|жен(ски)?|дамск(и)?)/i.test(t)) return "women";
  if (/(unisex|унисекс)/i.test(t)) return "unisex";
  return null;
}
function parsePromo(text) {
  return /(promo|промо|намал|sale|discount)/i.test(String(text || ""));
}

function buildHeader({ lang, hadNotes, hadBudget, noteLabel, budgetMaxEUR, exact }) {
  const bg = isBG(lang);
  if (bg) {
    if (exact) {
      if (hadNotes && hadBudget) return `Ето ${noteLabel} предложения до €${Math.round(budgetMaxEUR)}:`;
      if (hadNotes) return `Ето ${noteLabel} предложения:`;
      if (hadBudget) return `Ето предложения до €${Math.round(budgetMaxEUR)}:`;
      return "Ето подходящи предложения:";
    } else {
      if (hadNotes && hadBudget)
        return `Няма точни съвпадения за „${noteLabel}“ до €${Math.round(budgetMaxEUR)}. Ето подобни:`;
      if (hadNotes) return `Няма точни съвпадения за „${noteLabel}“. Ето подобни:`;
      if (hadBudget) return `Няма точни съвпадения до €${Math.round(budgetMaxEUR)}. Ето подобни:`;
      return "Няма точни съвпадения. Ето подобни:";
    }
  } else {
    if (exact) {
      if (hadNotes && hadBudget) return `Here are ${noteLabel} picks under €${Math.round(budgetMaxEUR)}:`;
      if (hadNotes) return `Here are ${noteLabel} picks:`;
      if (hadBudget) return `Here are picks under €${Math.round(budgetMaxEUR)}:`;
      return "Here are some suitable picks:";
    } else {
      if (hadNotes && hadBudget)
        return `No exact matches for “${noteLabel}” under €${Math.round(budgetMaxEUR)}. Here are similar picks:`;
      if (hadNotes) return `No exact matches for “${noteLabel}”. Here are similar picks:`;
      if (hadBudget) return `No exact matches under €${Math.round(budgetMaxEUR)}. Here are similar picks:`;
      return "No exact matches. Here are similar picks:";
    }
  }
}

// ---------------------------- TOOL the model will call
async function searchPerfumesTool(args) {
  const { gender, budget, notes, promo, lang = "bg" } = args || {};
  let minEUR = null, maxEUR = null;

  if (budget && (budget.min != null || budget.max != null)) {
    const cur = budget.currency === "BGN" ? "BGN" : "EUR";
    const min = toNum(budget.min);
    const max = toNum(budget.max);
    minEUR = min != null ? (cur === "BGN" ? min / EUR_TO_BGN : min) : null;
    maxEUR = max != null ? (cur === "BGN" ? max / EUR_TO_BGN : max) : null;
  }

  const and = [];
  // винаги игнорираме 0.00 €
  const priceCond = { $gt: 0 };
  if (minEUR != null) priceCond.$gte = round2(minEUR);
  if (maxEUR != null) priceCond.$lte = round2(maxEUR);
  and.push({ priceEUR: priceCond });

  if (gender) {
    const aliases = genderAliases(gender);
    if (aliases.length) and.push({ $or: [{ gender: { $in: aliases } }, { category: { $in: aliases } }] });
  }
  if (promo === true) and.push({ promo: true });

  if (Array.isArray(notes) && notes.length) {
    const safe = notes.map((n) => String(n).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const rx = new RegExp(safe.join("|"), "i");
    and.push({
      $or: [
        { "notes.top": { $elemMatch: { $regex: rx } } },
        { "notes.mid": { $elemMatch: { $regex: rx } } },
        { "notes.base": { $elemMatch: { $regex: rx } } },
        { notes: { $regex: rx } },
        { description: { $regex: rx } },
        { "name.en": { $regex: rx } },
        { "name.bg": { $regex: rx } },
      ],
    });
  }

  const query = and.length ? { $and: and } : {};
  let docs = await Perfume.find(query).sort({ priceEUR: 1, brand: 1 }).limit(24).lean();

  let exact = true;
  if (!docs.length) {
    // 1) Релаксираме бюджет (до ±15%), пазим ноти/джендър/промо
    const and2 = and.map((c) => ({ ...c }));
    const priceIdx = and2.findIndex((c) => c.priceEUR);
    if (priceIdx !== -1) {
      const soft = {};
      if (minEUR != null) soft.$gte = round2(minEUR * 0.85);
      if (maxEUR != null) soft.$lte = round2(maxEUR * 1.15);
      soft.$gt = 0;
      and2[priceIdx] = { priceEUR: soft };
    }
    docs = await Perfume.find({ $and: and2 }).sort({ priceEUR: 1, brand: 1 }).limit(24).lean();
    if (docs.length) exact = false;
  }

  if (!docs.length && Array.isArray(notes) && notes.length) {
    // 2) Махаме нотките, пазим бюджета (ако има)
    const and3 = and.filter((c) => !c.$or); // махаме $or на нотките
    docs = await Perfume.find({ $and: and3 }).sort({ priceEUR: 1, brand: 1 }).limit(24).lean();
    if (docs.length) exact = false;
  }

  if (!docs.length) {
    // 3) Финален fallback — най-достъпните налични
    docs = await Perfume.find({ priceEUR: { $gt: 0 } }).sort({ priceEUR: 1, brand: 1 }).limit(12).lean();
    if (docs.length) exact = false;
  }

  const items = docs.map((p) => {
    const brand = p.brand || "";
    const name = extractName(p, lang);
    const eur = extractPriceEUR(p) ?? 0;
    const image = pickImage(p, brand, name);
    return {
      _id: p._id,
      brand,
      name,
      gender: extractGender(p) || null,
      priceEUR: round2(eur),
      priceBGN: round2(eur * EUR_TO_BGN),
      image,
      imageUrl: image, // alias за фронтенда
      slug: p.slug || slugify(`${brand}-${name}`),
      promo: !!p.promo,
    };
  });

  return { items, exact };
}

const tools = [
  {
    type: "function",
    function: {
      name: "search_perfumes",
      description: "Query the catalog with gender/budget/notes/promo and return up to 24 perfumes sorted by price.",
      parameters: {
        type: "object",
        properties: {
          gender: { type: "string", enum: ["men", "women", "unisex"] },
          budget: {
            type: "object",
            properties: {
              currency: { type: "string", enum: ["EUR", "BGN"] },
              min: { type: ["number", "null"] },
              max: { type: ["number", "null"] },
            },
            additionalProperties: false,
          },
          notes: { type: "array", items: { type: "string" }, maxItems: 3 },
          promo: { type: "boolean" },
          lang: { type: "string", enum: ["bg", "en"] },
        },
        additionalProperties: false,
      },
    },
  },
];

// ---------------------------- health
router.get("/ping", (_req, res) => res.json({ ok: true }));
router.get("/health", (_req, res) => res.json({ ok: true, llm: "enabled" }));

// ---------------------------- main (OpenAI tool-calling with robust fallbacks)
router.post("/ask", async (req, res) => {
  try {
    const { message = "", lang = "bg" } = req.body || {};
    const userText = String(message || "");
    const bg = isBG(lang);

    // локални hint-ове (помагат на модела и служат за fallback)
    const hints = {
      gender: parseGender(userText),
      budget: parseBudget(userText),
      notes: parseNotes(userText),
      promo: parsePromo(userText),
      lang: bg ? "bg" : "en",
    };

    const systemPrompt = isBG(lang)
  ? `Ти си AI асистент за парфюми за PremiumScents.
Използвай задължително инструмента "search_perfumes", за да върнеш резултати.
Върни отговора само като JSON със следната структура:
{ "header": string, "items": array, "exact": boolean }
- Винаги пиши "header" на български.
- Ако exact=true: "Ето подходящи предложения:" или подобно.
- Ако exact=false или няма резултати: "Няма точни съвпадения. Ето подобни:".
- Не включвай нищо извън JSON.`
  : `You are an AI perfume assistant for PremiumScents.
You must call the "search_perfumes" tool to get results.
Return ONLY valid JSON with this schema:
{ "header": string, "items": array, "exact": boolean }
- Always write "header" in English.
- If exact=true: "Here are some suitable picks:".
- If exact=false or empty: "No exact matches. Here are similar picks:".
- Do NOT include anything outside JSON.`;

    // 1) първи пас: моделът решава tool call
    const first = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      tools,
      tool_choice: "auto",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: JSON.stringify({ message: userText, lang: bg ? "bg" : "en", hints }) },
      ],
    });

    const toolMsg = first.choices[0].message;
    const convo = [
      { role: "system", content: systemPrompt },
      { role: "user", content: JSON.stringify({ message: userText, lang: bg ? "bg" : "en", hints }) },
      toolMsg,
    ];

    // 2) обслужваме tool calls
    if (Array.isArray(toolMsg.tool_calls) && toolMsg.tool_calls.length) {
      for (const call of toolMsg.tool_calls) {
        if (call.type === "function" && call.function?.name === "search_perfumes") {
          let args = {};
          try { args = JSON.parse(call.function.arguments || "{}"); } catch { args = {}; }
          // допълваме липсващи със hint-ове
          if (!args.lang) args.lang = hints.lang;
          if ((!args.notes || !args.notes.length) && hints.notes?.length) args.notes = hints.notes;
          if (!args.gender && hints.gender) args.gender = hints.gender;
          if (!args.promo && hints.promo) args.promo = true;
          if (!args.budget && hints.budget) args.budget = hints.budget;

          const result = await searchPerfumesTool(args);
          convo.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
        }
      }
    } else {
      // Моделът не е извикал tool-а -> извикваме го сами с hint-овете
      const result = await searchPerfumesTool({
        gender: hints.gender,
        budget: hints.budget,
        notes: hints.notes,
        promo: hints.promo,
        lang: hints.lang,
      });
      convo.push({ role: "tool", tool_call_id: "manual-fallback", content: JSON.stringify(result) });
    }

    // 3) финален пас: връщаме UI payload
    const final = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: convo,
    });

    let payload;
    try {
      payload = JSON.parse(final.choices?.[0]?.message?.content || "{}");
    } catch {
      payload = { header: "No exact matches. Here are similar picks:", items: [], exact: false };
    }

    // sanity + локален последен fallback, ако items са празни
    const ensureItems = async () => {
      if (Array.isArray(payload.items) && payload.items.length) return;
      const result = await searchPerfumesTool({
        gender: hints.gender,
        budget: hints.budget,
        notes: hints.notes,
        promo: hints.promo,
        lang: hints.lang,
      });
      payload.items = result.items || [];
      if (typeof payload.exact !== "boolean") payload.exact = !!result.exact;
    };
    await ensureItems();

    if (!Array.isArray(payload.items)) payload.items = [];
    payload.items = payload.items.map((it) => ({
      _id: it._id,
      brand: it.brand || "",
      name: it.name || "",
      gender: it.gender || null,
      priceEUR: typeof it.priceEUR === "number" ? it.priceEUR : 0,
      priceBGN: typeof it.priceBGN === "number" ? it.priceBGN : round2((it.priceEUR || 0) * EUR_TO_BGN),
      image: it.image || it.imageUrl || null,
      imageUrl: it.imageUrl || it.image || null, // alias за фронтенда
      slug: it.slug || null,
      promo: !!it.promo,
    }));

    const hadNotes = hints.notes && hints.notes.length > 0;
    const hadBudget = !!hints.budget && toNum(hints.budget.max) != null;
    const noteLabel = hadNotes
      ? (isBG(lang) ? "ванилови" : "vanilla") // основният кейс тук; ще се обобщи ако не е vanilla
      : (isBG(lang) ? "подходящи" : "suitable");

    if (typeof payload.exact !== "boolean") payload.exact = payload.items.length > 0;
    if (typeof payload.header !== "string" || !payload.header.trim()) {
      payload.header = buildHeader({
        lang,
        hadNotes,
        hadBudget,
        noteLabel,
        budgetMaxEUR: hints.budget?.max ? (hints.budget.currency === "BGN" ? hints.budget.max / EUR_TO_BGN : hints.budget.max) : 0,
        exact: payload.exact,
      });
    }

    // съвместимост за фронтенда
    payload.replyText = payload.header;

    return res.json(payload);
  } catch (err) {
    console.error("[assistant.ask] LLM error:", err);
    const bg = isBG(err?.lang || "bg");
    return res.status(200).json({
      header: bg ? "Няма точни съвпадения. Ето подобни:" : "No exact matches. Here are similar picks:",
      replyText: bg ? "Няма точни съвпадения. Ето подобни:" : "No exact matches. Here are similar picks:",
      items: [],
      exact: false,
    });
  }
});

module.exports = router;
