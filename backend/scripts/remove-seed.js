// D:\perfume-website\backend\scripts\remove-seed.js
require("dotenv").config();
const mongoose = require("mongoose");

(async () => {
  try {
    const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/perfumes";
    await mongoose.connect(uri, { dbName: "perfumes" });

    // load model AFTER connecting
    const Perfume = require("../models/Perfume");

    const names = [
      "Rose Elegance",
      "Ocean Breeze",
      "Cedar Night",
      "Vanilla Dream",
    ];

    // case-insensitive match on the English name
    const collation = { locale: "en", strength: 2 };

    const toDelete = await Perfume.find({ "name.en": { $in: names } })
      .collation(collation)
      .select({ "name.en": 1, brand: 1 });

    console.log("Will delete:", toDelete.map(d => `${d.brand || "(no brand)"} - ${d.name.en}`));

    const res = await Perfume.deleteMany({ "name.en": { $in: names } }).collation(collation);
    console.log("Deleted documents:", res.deletedCount ?? res?.result?.n ?? 0);
  } catch (e) {
    console.error(e);
  } finally {
    await mongoose.disconnect();
  }
})();
