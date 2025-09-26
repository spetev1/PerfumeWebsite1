// D:\perfume-website\backend\scripts\dedupe.js
require("dotenv").config();
const mongoose = require("mongoose");
const Perfume = require("../models/Perfume");

const MONGO = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/perfumes";

function keyName(p) {
  return (p?.name?.en || "").trim().toLowerCase();
}
function hasBrand(p) {
  return !!(p.brand && p.brand.trim());
}

(async () => {
  try {
    await mongoose.connect(MONGO, { dbName: "perfumes" });

    const all = await Perfume.find().lean();

    const groups = new Map(); // key = normalized name.en
    for (const p of all) {
      const k = keyName(p);
      if (!k) continue;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(p);
    }

    let toDelete = [];
    for (const [k, arr] of groups.entries()) {
      if (arr.length <= 1) continue;

      // Prefer branded rows; among those, keep newest
      const branded = arr.filter(hasBrand);
      const pool = branded.length ? branded : arr;

      const sorted = pool.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const keep = sorted[0];

      // Everything else is a duplicate
      const dupes = arr.filter(p => String(p._id) !== String(keep._id));

      // Small merge: fill missing imageUrl on keeper from any dupe
      if ((!keep.imageUrl || !keep.imageUrl.trim())) {
        const donor = dupes.find(d => d.imageUrl && d.imageUrl.trim());
        if (donor) {
          await Perfume.updateOne({ _id: keep._id }, { $set: { imageUrl: donor.imageUrl } });
        }
      }

      toDelete.push(...dupes.map(d => d._id));
      console.log(`Keeping: ${keep.brand || "(no brand)"} - ${keep.name.en}; deleting ${dupes.length} dup(s)`);
    }

    if (toDelete.length) {
      const out = await Perfume.deleteMany({ _id: { $in: toDelete } });
      console.log("Deleted duplicates:", out.deletedCount);
    } else {
      console.log("No duplicates found.");
    }
  } catch (e) {
    console.error("Dedupe error:", e);
  } finally {
    await mongoose.disconnect();
  }
})();
