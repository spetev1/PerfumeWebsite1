// backend/scripts/seed-catalog.js
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

// load env (MONGODB_URI etc.)
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

// use your existing Mongoose model
const Perfume = require("../models/Perfume");

const DATA_PATH = path.join(__dirname, "..", "data", "catalog.json");

async function run() {
  const uri = process.env.MONGODB_URI || "mongodb://localhost:27017/premiumscents";
  console.log("Connecting to", uri);
  await mongoose.connect(uri);

  // read JSON
  const raw = JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));
  if (!Array.isArray(raw)) throw new Error("catalog.json must be a JSON array");

  // (optional) wipe existing perfumes so you start clean
  await Perfume.deleteMany({});
  console.log("Cleared old perfumes");

  // normalize a bit
  const docs = raw.map((p) => ({
    ...p,
    price: Number(p.price ?? p.price_eur ?? 0),
    promo: Boolean(p.promo),
    oldPrice: p.oldPrice != null ? Number(p.oldPrice) : undefined,
  }));

  const res = await Perfume.insertMany(docs, { ordered: false });
  console.log(`Inserted ${res.length} perfumes`);

  const count = await Perfume.countDocuments();
  console.log("Total perfumes in DB:", count);

  await mongoose.disconnect();
  console.log("Done.");
}

run().catch((e) => {
  console.error("Seed failed:", e.message);
  process.exit(1);
});
