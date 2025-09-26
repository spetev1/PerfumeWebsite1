// backend/seed.js
require("dotenv").config({ path: require("path").join(__dirname, ".env") });
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

const Perfume = require("./models/Perfume"); // ← правилният път

const DATA_PATH =
  path.join(__dirname, "data", "catalog.json");
const MONGO =
  process.env.MONGODB_URI ||
  process.env.MONGO_URI ||
  "mongodb://127.0.0.1:27017/premiumscents";

// helpers
const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

function normalizeNotesArray(arr) {
  const seen = new Set();
  const out = [];
  for (const raw of arr || []) {
    const v = String(raw || "").trim().toLowerCase();
    if (!v || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
  }
  return out;
}

// приемаме или обект {top,mid,base}, или масив; връщаме плосък масив
function normalizeNotes(n) {
  if (Array.isArray(n)) return normalizeNotesArray(n);
  if (n && typeof n === "object") {
    return normalizeNotesArray([...(n.top || []), ...(n.mid || []), ...(n.base || [])]);
  }
  return [];
}

(async () => {
  try {
    console.log("👉 Connecting to:", MONGO);
    await mongoose.connect(MONGO, {});

    if (!fs.existsSync(DATA_PATH)) {
      throw new Error(`catalog.json not found at ${DATA_PATH}`);
    }

    const data = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
    if (!Array.isArray(data)) throw new Error("catalog.json трябва да е масив от продукти.");
    console.log(`📦 Loaded ${data.length} items from data/catalog.json`);

    // Динамично: има ли 'slug' в схемата?
    const hasSlug = !!Perfume.schema.path("slug");

    let upserts = 0,
      skipped = 0;

    for (const item of data) {
      const nameEn = String(item?.name?.en || "").trim();
      const nameBg = String(item?.name?.bg || nameEn).trim();
      if (!nameEn) {
        console.warn("⏭ Пропускам елемент без name.en");
        skipped++;
        continue;
      }

      const brand = String(item?.brand || "").trim();
      const descriptionEn = String(item?.description?.en || "").trim();
      const descriptionBg = String(item?.description?.bg || descriptionEn).trim();
      const category = String(item?.category || "").trim().toLowerCase();

      // В проекта цената е priceEUR (числова). Падаме обратно към item.price ако има стари данни.
      const priceEUR = Number(item?.priceEUR ?? item?.price ?? 0);
      if (!Number.isFinite(priceEUR) || priceEUR <= 0) {
        console.warn(`⏭ Пропускам "${brand} - ${nameEn}" заради невалидна цена (priceEUR=${item?.priceEUR})`);
        skipped++;
        continue;
      }

      const promo = !!item?.promo;
      const imageUrl = String(item?.imageUrl || "").trim() || null;
      const computedSlug = slugify(`${brand} ${nameEn}`);
      const slug = String(item?.slug || "").trim() || computedSlug;
      const notes = normalizeNotes(item?.notes);

      // Базов документ – само полета, които знаем, че са в модела
      const doc = {
        brand,
        name: { en: nameEn, bg: nameBg },
        description: { en: descriptionEn, bg: descriptionBg },
        category, // men | women | unisex
        notes,    // [String]
        priceEUR,
        promo,
        imageUrl,
      };
      // Добавяме slug само ако схемата го има (за да избегнем StrictModeError)
      if (hasSlug) doc.slug = slug;

      // Upsert ключ:
      // - ако има slug в схемата → по slug
      // - иначе → по комбинация name.en + brand (както е било при теб)
      const filter = hasSlug
        ? { slug }
        : (brand ? { "name.en": nameEn, brand } : { "name.en": nameEn, brand: "" });

      const updated = await Perfume.findOneAndUpdate(
        filter,
        { $set: doc },
        {
          new: true,
          upsert: true,
          setDefaultsOnInsert: true,
          collation: { locale: "en", strength: 2 }, // case-insensitive за fallback филтъра
        }
      ).lean();

      upserts++;
      console.log(
        `✔ upsert: ${updated?._id || "new"} | ${brand ? brand + " - " : ""}${nameEn}` +
          (hasSlug ? ` (slug: ${slug})` : "")
      );
    }

    console.log(`✅ Done. Upserted: ${upserts}, skipped: ${skipped}`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (e) {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  }
})();
