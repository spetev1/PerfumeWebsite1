// D:\perfume-website\backend\models\Perfume.js
const mongoose = require("mongoose");

const PerfumeSchema = new mongoose.Schema(
  {
    name: {
      en: { type: String, required: true, trim: true },
      bg: { type: String, required: true, trim: true },
    },
    description: {
      en: { type: String, required: true, trim: true },
      bg: { type: String, required: true, trim: true },
    },

    brand: { type: String, trim: true, default: "" },
    category: {
      type: String,
      enum: ["men", "women", "unisex"],
      required: true,
    },
    notes: { type: [String], default: [] },

    price: { type: Number, required: true, min: 0 },
    oldPrice: { type: Number, min: 0 },
    promo: { type: Boolean, default: false },

    imageUrl: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

// --- Unique indexes ---

PerfumeSchema.index(
  { "name.en": 1, brand: 1 },
  {
    unique: true,
    collation: { locale: "en", strength: 2 },
    partialFilterExpression: { brand: { $gt: "" } },
  }
);

PerfumeSchema.index(
  { "name.en": 1 },
  {
    unique: true,
    collation: { locale: "en", strength: 2 },
    partialFilterExpression: { brand: "" },
  }
);

module.exports = mongoose.model("Perfume", PerfumeSchema);
