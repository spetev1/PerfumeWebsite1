// backend/scripts/normalize-prices.js
require("dotenv").config();
const mongoose = require("mongoose");

const EUR_TO_BGN = 1.95583;

const toNum = (v) => {
  if (v == null) return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const n = parseFloat(String(v).replace(/[^\d.,-]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

function* candidatesFrom(obj) {
  if (!obj) return;
  // директни
  if (typeof obj === "number") yield obj;
  const flat = toNum(obj);
  if (flat != null) yield flat;

  // вложени ключове
  if (typeof obj === "object") {
    if (obj.eur != null) { const n = toNum(obj.eur); if (n != null) yield n; }
    if (obj.EUR != null) { const n = toNum(obj.EUR); if (n != null) yield n; }
    if (obj.bgn != null) { const n = toNum(obj.bgn); if (n != null) yield n / EUR_TO_BGN; }
    if (obj.BGN != null) { const n = toNum(obj.BGN); if (n != null) yield n / EUR_TO_BGN; }
  }
}

function* candidatesFromArray(arr) {
  if (!Array.isArray(arr)) return;
  for (const v of arr) {
    // опит за { priceEUR / price / price.eur / priceBGN }
    if (v == null) continue;
    const directEUR = toNum(v.priceEUR);
    if (directEUR != null) yield directEUR;

    const priceCandidate =
      toNum(v.price) ??
      toNum(v?.price?.eur) ?? toNum(v?.price?.EUR) ??
      (v.priceBGN != null ? toNum(v.priceBGN) / EUR_TO_BGN : null);
    if (priceCandidate != null) yield priceCandidate;

    // ако самият елемент е число/стринг с валута
    const flat = toNum(v);
    if (flat != null) yield flat;
  }
}

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const col = mongoose.connection.db.collection("perfumes");
    console.log("Connected DB:", mongoose.connection.name);

    const docs = await col.find({}, { projection: {
      brand:1, name:1, priceEUR:1, price:1, priceBGN:1,
      variants:1, sizes:1, options:1, offers:1
    }}).toArray();

    let modified = 0, zeros = 0, setFrom = { price:0, priceBGN:0, variants:0, sizes:0, options:0, offers:0 };

    const ops = [];
    for (const p of docs) {
      // вече имаме число > 0? оставяме го
      if (typeof p.priceEUR === "number" && p.priceEUR > 0) continue;

      const cands = [];

      // 1) от price (число / стринг / вложени)
      for (const n of candidatesFrom(p.price)) if (n != null) cands.push(n);

      // 2) от priceBGN → EUR
      const bgn = toNum(p.priceBGN);
      if (bgn != null) { cands.push(bgn / EUR_TO_BGN); setFrom.priceBGN++; }

      // 3) от variants/sizes/options/offers (масиви с възможни полета)
      for (const n of candidatesFromArray(p.variants)) { cands.push(n); setFrom.variants++; }
      for (const n of candidatesFromArray(p.sizes))    { cands.push(n); setFrom.sizes++; }
      for (const n of candidatesFromArray(p.options))  { cands.push(n); setFrom.options++; }
      for (const n of candidatesFromArray(p.offers))   { cands.push(n); setFrom.offers++; }

      // избираме най-малката ПОЛОЖИТЕЛНА като базова цена
      const positive = cands.filter((x) => typeof x === "number" && x > 0);
      const eur = positive.length ? Math.min(...positive) : null;

      if (eur == null) { zeros++; continue; }

      ops.push({
        updateOne: {
          filter: { _id: p._id },
          update: { $set: { priceEUR: Math.round(eur * 100) / 100 } }
        }
      });
    }

    if (ops.length) {
      const res = await col.bulkWrite(ops, { ordered: false });
      modified = res.modifiedCount ?? 0;
    }

    console.log("Modified priceEUR:", modified);
    console.log("Still without price:", zeros);
    console.log("Set sources:", setFrom);
    process.exit(0);
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
})();
