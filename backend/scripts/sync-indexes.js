// D:\perfume-website\backend\scripts\sync-indexes.js
require("dotenv").config();
const mongoose = require("mongoose");

(async () => {
  try {
    const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/perfumes";
    await mongoose.connect(uri, { dbName: "perfumes" });

    // load model AFTER connecting
    const Perfume = require("../models/Perfume");

    // try to drop any conflicting old indexes (ignore errors)
    try {
      const existing = await Perfume.collection.indexes();
      for (const name of ["name.en_1_brand_1", "name.en_1"]) {
        if (existing.some(i => i.name === name)) {
          try { await Perfume.collection.dropIndex(name); console.log("Dropped index:", name); } catch (_) {}
        }
      }
    } catch (_) {}

    if (typeof Perfume.syncIndexes === "function") {
      await Perfume.syncIndexes();
      console.log("Indexes synced via Model.syncIndexes()");
    } else if (typeof Perfume.createIndexes === "function") {
      await Perfume.createIndexes();
      console.log("Indexes created via Model.createIndexes()");
    } else if (typeof Perfume.ensureIndexes === "function") {
      await Perfume.ensureIndexes();
      console.log("Indexes ensured via Model.ensureIndexes()");
    } else {
      // last resort: create from scratch
      await Perfume.collection.createIndex(
        { "name.en": 1, brand: 1 },
        {
          unique: true,
          collation: { locale: "en", strength: 2 },
          partialFilterExpression: { brand: { $gt: "" } }
        }
      );
      await Perfume.collection.createIndex(
        { "name.en": 1 },
        {
          unique: true,
          collation: { locale: "en", strength: 2 },
          partialFilterExpression: { brand: "" }
        }
      );
      console.log("Indexes created manually.");
    }
  } catch (e) {
    console.error(e);
  } finally {
    await mongoose.disconnect();
  }
})();
