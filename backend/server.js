const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });

const express = require("express");
const cors = require("cors");
const compression = require("compression");
const cookieParser = require("cookie-parser");
const ordersRoutes = require('./routes/orders');
const mongoose = require("mongoose");

const { authOptional } = require("./middleware/auth"); 
const Perfume = require("./models/Perfume");

// ------------ App & Config ------------
const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/premiumscents";
const CORS_ORIGIN = process.env.CORS_ORIGIN || `http://localhost:${PORT}`;
const { spawn } = require("child_process");



app.use(compression());


app.use(
  cors({
    origin: CORS_ORIGIN,
    credentials: true, 
  })
);

app.use(express.json());
app.use('/api/assistant', require('./routes/assistant'));
app.use(cookieParser());

// закачаме req.user, ако има валидна сесия
app.use(authOptional);

// ------------ DB Connect ------------
mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log("✅ MongoDB connected");

    // Авто-seed само в dev и само ако е поискано
    if (
      process.env.NODE_ENV !== "production" &&
      process.env.SEED_ON_BOOT === "1" &&
      !global.__seed_started // предпазва от двойно стартиране при nodemon
    ) {
      global.__seed_started = true;
      const child = spawn(process.execPath, [path.join(__dirname, "seed.js")], {
        stdio: "inherit",
        env: process.env,
      });
      child.on("exit", (code) => console.log("seed.js finished with code", code));
    }

    // стартирай сървъра след connect (ако не е стартиран другаде)
    app.listen(PORT, () => console.log("API up on port", PORT));
  })
  .catch((e) => {
    console.error("MongoDB error:", e.message);
    process.exit(1);
  });

// ------------ Helpers ------------
const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const perfumeSlug = (p) => {
  const name =
    (p && p.name && (p.name.en || p.name.bg)) ||
    (p && typeof p.name === "string" && p.name) ||
    "";
  return slugify([p?.brand, name].filter(Boolean).join(" "));
};

// ------------ API Routes ------------

// Health
app.get("/api/health", (_req, res) => res.json({ ok: true }));

// List perfumes 
app.get("/api/perfumes", async (req, res) => {
  try {
    const { category, promo, limit } = req.query;
    const filter = {};
    if (category) filter.category = String(category);
    if (promo === "true") filter.promo = true;

    let q = Perfume.find(filter).sort({ createdAt: -1 });
    if (limit) q = q.limit(parseInt(limit, 10) || 0);

    const items = await q.lean();
    res.json(items);
  } catch (e) {
    console.error("GET /api/perfumes error:", e);
    res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/perfumes/:id", async (req, res) => {
  try {
    const { id } = req.params;

    let item = null;
    // опит 1: _id
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      item = await Perfume.findById(id).lean();
    }
    // опит 2: slug (brand + name)
    if (!item) {
      const all = await Perfume.find({}).lean();
      item = all.find((p) => perfumeSlug(p) === String(id));
    }

    if (!item) return res.status(404).json({ error: "Not found" });
    res.json(item);
  } catch (e) {
    console.error("GET /api/perfumes/:id error:", e);
    res.status(500).json({ error: "Server error" });
  }
});

// Simple bot endpoint (използва се от UI-то)
app.post("/api/chat", async (req, res) => {
  try {
    const { message = "", lang = "en" } = req.body || {};
    const m = String(message).toLowerCase();

    const wantSweet = /sweet|слад/.test(m);
    const wantFloral = /floral|флорал/.test(m);
    const wantWoody = /woody|дърв/.test(m);
    const budgetMatch = m.match(/under\s*(\d+)/) || m.match(/под\s*(\d+)/);
    const budget = budgetMatch ? Number(budgetMatch[1]) : Infinity;

    let list = await Perfume.find().lean();
    list = list.filter((p) => (Number(p.price) || Number(p.price_eur) || 0) <= budget);

    const has = (p, tag) => Array.isArray(p.notes) && p.notes.map(String).includes(tag);
    if (wantSweet) list = list.filter((p) => has(p, "amber") || has(p, "jasmine") || has(p, "vanilla") || has(p, "caramel"));
    if (wantFloral) list = list.filter((p) => has(p, "floral") || has(p, "rose") || has(p, "jasmine"));
    if (wantWoody) list = list.filter((p) => has(p, "woody") || has(p, "cedar"));

    const t = (en, bg) => (lang === "bg" ? bg : en);

    if (!list.length) {
      return res.json({
        reply: t(
          "I didn’t find a perfect match. Try floral/woody/sweet or give me a budget like 'under 60'.",
          "Не открих точен мач. Опитайте с флорален/дървесен/сладък или задайте бюджет като 'под 60'."
        ),
      });
    }

    const lines = list.slice(0, 3).map((p) => {
      const name = (p.name && (p.name.en || p.name.bg)) || p.name || "";
      const desc = (p.description && (p.description.en || p.description.bg)) || p.description || "";
      const price = (Number(p.price) || Number(p.price_eur) || 0).toFixed(2);
      return `• ${name} — ${desc} (${price})`;
    });

    res.json({
      reply: t("Here are some suggestions:\n", "Ето няколко предложения:\n") + lines.join("\n"),
    });
  } catch (e) {
    console.error("POST /api/chat error:", e);
    res.status(500).json({ reply: "Server error" });
  }
});

app.use('/api/orders', ordersRoutes);

// Auth routes (по избор) – монтират се ако файлът съществува
try {
  const authRoute = require("./routes/auth");
  app.use("/api/auth", authRoute);
  console.log("✅ Auth routes enabled (/api/auth)");
} catch (e) {
  console.log("ℹ️ Auth routes not found. To enable login/register, add backend/routes/auth.js");
}

// Admin routes – безопасно монтиране с try/catch (ако файлът липсва, няма да крашне)
try {
  const adminRoutes = require("./routes/admin");
  app.use("/api/admin", adminRoutes);
  console.log("✅ Admin routes enabled (/api/admin)");
} catch (e) {
  console.log("ℹ️ Admin routes not found. To enable admin CRUD, add backend/routes/admin.js");
}

// ------------ Static Files ------------


const publicImages = path.resolve(__dirname, "../frontend/public/images");
app.use("/images", express.static(publicImages, { maxAge: "1y", etag: false }));


const distPath = path.resolve(__dirname, "../frontend/dist");
app.use(express.static(distPath));


app.get(/^\/(?!api).*/, (_req, res) => {
  res.sendFile(path.join(distPath, "index.html"));
});

// ------------ Start ------------
app.listen(PORT, () => {
  console.log(`✅ Backend running at http://localhost:${PORT}`);
});
