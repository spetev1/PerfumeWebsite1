// D:\perfume-website\backend\scripts\import-perfumes.js
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const Perfume = require("../models/Perfume");

const MONGO = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/perfumes";
const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/import-perfumes.js <path-to-json>");
  process.exit(1);
}

function normStr(v) {
  return (v == null ? "" : String(v)).trim();
}

(async () => {
  try {
    await mongoose.connect(MONGO, { dbName: "perfumes" });

    const raw = fs.readFileSync(path.resolve(file), "utf8");
    const items = JSON.parse(raw);

    let inserted = 0, updated = 0;

    for (const p of items) {
      // normalize incoming doc
      p.brand = normStr(p.brand);
      if (p.name && p.name.en) p.name.en = normStr(p.name.en);
      if (p.name && p.name.bg) p.name.bg = normStr(p.name.bg);
      if (p.imageUrl) p.imageUrl = normStr(p.imageUrl);

      // 1) try exact (name+brand) case-insensitive
      let existing = await Perfume.findOne(
        { "name.en": p.name.en, brand: p.brand }
      ).collation({ locale: "en", strength: 2 });

      // 2) if not found and we have a brand, try brandless row for same name
      if (!existing && p.brand) {
        existing = await Perfume.findOne({
          "name.en": p.name.en,
          $or: [{ brand: "" }, { brand: { $exists: false } }]
        }).collation({ locale: "en", strength: 2 });
      }

      if (existing) {
        await Perfume.updateOne({ _id: existing._id }, { $set: p });
        updated++;
      } else {
        await Perfume.create(p);
        inserted++;
      }
    }

    console.log(`✅ Done. Inserted: ${inserted}, Updated: ${updated}`);
  } catch (e) {
    console.error("Import error:", e);
  } finally {
    await mongoose.disconnect();
  }
})();
