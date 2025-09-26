import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Routes, Route, Link, useLocation, useNavigate, useParams, useMatch, Navigate
} from "react-router-dom";
import Slider from "rc-slider";
import "rc-slider/assets/index.css";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import AdminPage from "./pages/Admin.jsx";
import { useAuth } from "./context/AuthContext.jsx";
import { useCart } from "./context/CartContext.jsx";
import Cart from "./pages/Cart.jsx";
import Checkout from "./pages/Checkout.jsx";
import CheckoutSuccess from "./pages/CheckoutSuccess.jsx";
import CheckoutCancel from "./pages/CheckoutCancel.jsx";
import AssistantWidget from "./components/AssistantWidget";

const BRAND_TITLE = { en: "PremiumScents", bg: "PremiumScents" };

const EUR_TO_BGN = 1.95583;
const fmtEUR = (v) => `€${Number(v).toFixed(2)}`;
const fmtBGNFromEUR = (v) => `${(Number(v) * EUR_TO_BGN).toFixed(2)} лв.`;

const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const getDisplayName = (p, lang = "en") =>
  typeof p?.name === "object" ? (p.name[lang] || p.name.en || p.name.bg || "") : (p?.name || "");

const perfumeSlug = (p) =>
  slugify([p?.brand, getDisplayName(p, "en") || getDisplayName(p, "bg") || p?.name]
    .filter(Boolean)
    .join(" "));

const perfId = (p) => p?._id || p?.id || perfumeSlug(p);

const PYRAMIDS = {
  "yves-saint-laurent-yves-saint-laurent-l-homme": {
    top:  ["Ginger", "Bergamot", "Lemon"],
    mid:  ["White Pepper", "Basil", "Violet Leaf"],
    base: ["Tonka Bean", "Cedar", "Vetiver"],
  },
  "yves-saint-laurent-l-homme": {
    top:  ["Ginger", "Bergamot", "Lemon"],
    mid:  ["White Pepper", "Basil", "Violet Leaf"],
    base: ["Tonka Bean", "Cedar", "Vetiver"],
  },
  "yves-saint-laurent-yves-saint-laurent-la-nuit-de-l-homme": {
    top:  ["Cardamom"],
    mid:  ["Lavender", "Cedar", "Bergamot"],
    base: ["Vetiver", "Caraway"],
  },
  "yves-saint-laurent-la-nuit-de-l-homme": {
    top:  ["Cardamom"],
    mid:  ["Lavender", "Cedar", "Bergamot"],
    base: ["Vetiver", "Caraway"],
  },
  "yves-saint-laurent-yves-saint-laurent-y-eau-de-parfum": {
    top:  ["Apple", "Bergamot", "Ginger"],
    mid:  ["Sage", "Juniper Berries", "Geranium"],
    base: ["Amberwood", "Tonka Bean", "Cedar", "Vetiver", "Olibanum"],
  },
  "yves-saint-laurent-y-eau-de-parfum": {
    top:  ["Apple", "Bergamot", "Ginger"],
    mid:  ["Sage", "Juniper Berries", "Geranium"],
    base: ["Amberwood", "Tonka Bean", "Cedar", "Vetiver", "Olibanum"],
  },

  "jean-paul-gaultier-jean-paul-gaultier-le-male": {
    top:  ["Lavender", "Mint", "Bergamot", "Cardamom", "Artemisia"],
    mid:  ["Cinnamon", "Orange Blossom", "Caraway"],
    base: ["Vanilla", "Tonka Bean", "Sandalwood", "Cedar", "Amber"],
  },
  "jean-paul-gaultier-le-male": {
    top:  ["Lavender", "Mint", "Bergamot", "Cardamom", "Artemisia"],
    mid:  ["Cinnamon", "Orange Blossom", "Caraway"],
    base: ["Vanilla", "Tonka Bean", "Sandalwood", "Cedar", "Amber"],
  },
  "jean-paul-gaultier-jean-paul-gaultier-le-male-le-parfum": {
    top:  ["Cardamom"],
    mid:  ["Lavender", "Iris"],
    base: ["Vanilla", "Woody Notes"],
  },
  "jean-paul-gaultier-le-male-le-parfum": {
    top:  ["Cardamom"],
    mid:  ["Lavender", "Iris"],
    base: ["Vanilla", "Woody Notes"],
  },
  "jean-paul-gaultier-jean-paul-gaultier-ultra-male": {
    top:  ["Pear", "Lavender", "Mint", "Bergamot", "Lemon"],
    mid:  ["Cinnamon", "Clary Sage", "Caraway"],
    base: ["Vanilla", "Amber", "Patchouli", "Cedar"],
  },
  "jean-paul-gaultier-ultra-male": {
    top:  ["Pear", "Lavender", "Mint", "Bergamot", "Lemon"],
    mid:  ["Cinnamon", "Clary Sage", "Caraway"],
    base: ["Vanilla", "Amber", "Patchouli", "Cedar"],
  },

  "giorgio-armani-giorgio-armani-code": {
    top:  ["Lemon", "Bergamot"],
    mid:  ["Olive Blossom", "Star Anise"],
    base: ["Guaiac Wood", "Leather", "Tonka Bean", "Tobacco"],
  },
  "giorgio-armani-code": {
    top:  ["Lemon", "Bergamot"],
    mid:  ["Olive Blossom", "Star Anise"],
    base: ["Guaiac Wood", "Leather", "Tonka Bean", "Tobacco"],
  },
  "giorgio-armani-giorgio-armani-acqua-di-giò": {
    top:  ["Lime", "Lemon", "Bergamot", "Orange", "Mandarin Orange", "Neroli"],
    mid:  ["Jasmine", "Sea Notes", "Calone", "Rosemary"],
    base: ["Cedar", "Oakmoss", "Patchouli", "White Musk", "Amber"],
  },
  "giorgio-armani-acqua-di-giò": {
    top:  ["Lime", "Lemon", "Bergamot", "Orange", "Mandarin Orange", "Neroli"],
    mid:  ["Jasmine", "Sea Notes", "Calone", "Rosemary"],
    base: ["Cedar", "Oakmoss", "Patchouli", "White Musk", "Amber"],
  },
  "giorgio-armani-emporio-armani-stronger-with-you": {
    top:  ["Cardamom", "Pink Pepper", "Violet Leaf"],
    mid:  ["Sage", "Lavender"],
    base: ["Vanilla", "Chestnut", "Smoke"],
  },
  "emporio-armani-stronger-with-you": {
    top:  ["Cardamom", "Pink Pepper", "Violet Leaf"],
    mid:  ["Sage", "Lavender"],
    base: ["Vanilla", "Chestnut", "Smoke"],
  },

  "chanel-chanel-coco-mademoiselle": {
    top:  ["Orange", "Mandarin Orange", "Bergamot", "Orange Blossom"],
    mid:  ["Turkish Rose", "Jasmine", "Mimosa", "Ylang-Ylang"],
    base: ["Patchouli", "White Musk", "Vanilla", "Vetiver", "Tonka Bean", "Opoponax"],
  },
  "chanel-coco-mademoiselle": {
    top:  ["Orange", "Mandarin Orange", "Bergamot", "Orange Blossom"],
    mid:  ["Turkish Rose", "Jasmine", "Mimosa", "Ylang-Ylang"],
    base: ["Patchouli", "White Musk", "Vanilla", "Vetiver", "Tonka Bean", "Opoponax"],
  },
  "dior-dior-j-adore": {
    top:  ["Pear", "Melon", "Magnolia", "Peach", "Mandarin Orange", "Bergamot"],
    mid:  ["Jasmine", "Lily-of-the-Valley", "Tuberose", "Freesia", "Rose", "Orchid", "Violet"],
    base: ["Musk", "Vanilla", "Cedar", "Blackberry"],
  },
  "dior-j-adore": {
    top:  ["Pear", "Melon", "Magnolia", "Peach", "Mandarin Orange", "Bergamot"],
    mid:  ["Jasmine", "Lily-of-the-Valley", "Tuberose", "Freesia", "Rose", "Orchid", "Violet"],
    base: ["Musk", "Vanilla", "Cedar", "Blackberry"],
  },
  "lancome-lancome-la-vie-est-belle": {
    top:  ["Black Currant", "Pear"],
    mid:  ["Iris", "Jasmine", "Orange Blossom"],
    base: ["Praline", "Vanilla", "Patchouli", "Tonka Bean"],
  },
  "lancome-la-vie-est-belle": {
    top:  ["Black Currant", "Pear"],
    mid:  ["Iris", "Jasmine", "Orange Blossom"],
    base: ["Praline", "Vanilla", "Patchouli", "Tonka Bean"],
  },
  "yves-saint-laurent-yves-saint-laurent-black-opium": {
    top:  ["Pear", "Pink Pepper", "Orange Blossom"],
    mid:  ["Coffee", "Jasmine", "Bitter Almond", "Licorice"],
    base: ["Vanilla", "Patchouli", "Cashmere Wood", "Cedar"],
  },
  "yves-saint-laurent-black-opium": {
    top:  ["Pear", "Pink Pepper", "Orange Blossom"],
    mid:  ["Coffee", "Jasmine", "Bitter Almond", "Licorice"],
    base: ["Vanilla", "Patchouli", "Cashmere Wood", "Cedar"],
  },
  "chanel-chanel-chance-eau-tendre": {
    top:  ["Quince", "Grapefruit"],
    mid:  ["Hyacinth", "Jasmine"],
    base: ["Musk", "Iris", "Cedar", "Amber"],
  },
  "chanel-chance-eau-tendre": {
    top:  ["Quince", "Grapefruit"],
    mid:  ["Hyacinth", "Jasmine"],
    base: ["Musk", "Iris", "Cedar", "Amber"],
  },
  "carolina-herrera-carolina-herrera-good-girl": {
    top:  ["Almond", "Coffee", "Bergamot", "Lemon"],
    mid:  ["Jasmine Sambac", "Tuberose", "Orris"],
    base: ["Tonka Bean", "Cacao", "Vanilla", "Praline", "Sandalwood", "Amber", "Musk", "Cinnamon", "Cashmere Wood", "Patchouli", "Cedar"],
  },
  "carolina-herrera-good-girl": {
    top:  ["Almond", "Coffee", "Bergamot", "Lemon"],
    mid:  ["Jasmine Sambac", "Tuberose", "Orris"],
    base: ["Tonka Bean", "Cacao", "Vanilla", "Praline", "Sandalwood", "Amber", "Musk", "Cinnamon", "Cashmere Wood", "Patchouli", "Cedar"],
  },
  "viktor-rolf-viktor-rolf-flowerbomb": {
    top:  ["Tea", "Bergamot", "Osmanthus"],
    mid:  ["Orchid", "Jasmine", "Rose", "Freesia", "African Orange Flower"],
    base: ["Patchouli", "Musk", "Vanilla"],
  },
  "viktor-rolf-flowerbomb": {
    top:  ["Tea", "Bergamot", "Osmanthus"],
    mid:  ["Orchid", "Jasmine", "Rose", "Freesia", "African Orange Flower"],
    base: ["Patchouli", "Musk", "Vanilla"],
  },
  "marc-jacobs-marc-jacobs-daisy": {
    top:  ["Violet Leaf", "Blood Grapefruit", "Strawberry"],
    mid:  ["Violet", "Gardenia", "Jasmine"],
    base: ["Musk", "White Woods", "Vanilla"],
  },
  "marc-jacobs-daisy": {
    top:  ["Violet Leaf", "Blood Grapefruit", "Strawberry"],
    mid:  ["Violet", "Gardenia", "Jasmine"],
    base: ["Musk", "White Woods", "Vanilla"],
  },
  "giorgio-armani-giorgio-armani-si-eau-de-parfum": {
    top:  ["Blackcurrant (Cassis)", "Bergamot", "Mandarin"],
    mid:  ["Rose de Mai", "Freesia"],
    base: ["Patchouli", "Vanilla", "Ambroxan", "Woody Notes"],
  },
  "giorgio-armani-si-eau-de-parfum": {
    top:  ["Blackcurrant (Cassis)", "Bergamot", "Mandarin"],
    mid:  ["Rose de Mai", "Freesia"],
    base: ["Patchouli", "Vanilla", "Ambroxan", "Woody Notes"],
  },

  "louis-vuitton-louis-vuitton-sun-song": { top:["Citron"], mid:["Orange Blossom"], base:["Musk"] },
  "louis-vuitton-sun-song": { top:["Citron"], mid:["Orange Blossom"], base:["Musk"] },

  "louis-vuitton-louis-vuitton-cactus-garden": { top:["Calabrian Bergamot"], mid:["Maté"], base:["Lemongrass"] },
  "louis-vuitton-cactus-garden": { top:["Calabrian Bergamot"], mid:["Maté"], base:["Lemongrass"] },

  "louis-vuitton-louis-vuitton-afternoon-swim": { top:["Orange","Bergamot","Mandarin"], mid:[], base:[] },
  "louis-vuitton-afternoon-swim": { top:["Orange","Bergamot","Mandarin"], mid:[], base:[] },

  "louis-vuitton-louis-vuitton-on-the-beach": { top:["Yuzu","Neroli"], mid:["Cypress","Rosemary","Thyme","Pink Pepper"], base:["Sea Notes","Sand"] },
  "louis-vuitton-on-the-beach": { top:["Yuzu","Neroli"], mid:["Cypress","Rosemary","Thyme","Pink Pepper"], base:["Sea Notes","Sand"] },

  "louis-vuitton-louis-vuitton-california-dream": { top:["Mandarin"], mid:["Ambrette"], base:["Benzoin"] },
  "louis-vuitton-california-dream": { top:["Mandarin"], mid:["Ambrette"], base:["Benzoin"] },

  "louis-vuitton-louis-vuitton-pacific-chill": { top:["Blackcurrant","Lemon","Orange"], mid:["Coriander Seed"], base:["Basil"] },
  "louis-vuitton-pacific-chill": { top:["Blackcurrant","Lemon","Orange"], mid:["Coriander Seed"], base:["Basil"] },

  "louis-vuitton-louis-vuitton-ombre-nomade": { top:["Raspberry"], mid:["Rose","Incense"], base:["Agarwood (Oud)","Benzoin"] },
  "louis-vuitton-ombre-nomade": { top:["Raspberry"], mid:["Rose","Incense"], base:["Agarwood (Oud)","Benzoin"] },

  "louis-vuitton-louis-vuitton-sables-roses": { top:["Rose"], mid:["Oud"], base:["Amber"] },
  "louis-vuitton-sables-roses": { top:["Rose"], mid:["Oud"], base:["Amber"] },

  "louis-vuitton-louis-vuitton-nuit-de-feу": { top:["Incense"], mid:["Leather"], base:["Oud"] },
  "louis-vuitton-nuit-de-feу": { top:["Incense"], mid:["Leather"], base:["Oud"] },
};

function LangFlagToggle() {
  const { i18n } = useTranslation();
  const label = i18n.resolvedLanguage === "bg" ? "български" : "english";
  const next = i18n.resolvedLanguage === "bg" ? "en" : "bg";

  const base = import.meta.env.BASE_URL || "/";
  const uk = `${base}flag-uk.png`;
  const bg = `${base}flag-bg.png`;

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm font-medium">{label}</span>
      <button
        type="button"
        aria-label="Switch language"
        title="Switch language"
        onClick={() => i18n.changeLanguage(next)}
        className="h-10 w-10 rounded-full border shadow hover:shadow-md focus:outline-none overflow-hidden"
      >
        <div className="relative h-full w-full">
          <img src={uk} alt="English" className="absolute left-0 top-0 h-full w-1/2 object-cover" />
          <img src={bg} alt="Български" className="absolute right-0 top-0 h-full w-1/2 object-cover" />
        </div>
      </button>
    </div>
  );
}

/* ---- Simple outline icons ---- */
const PersonIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
       strokeLinecap="round" strokeLinejoin="round" {...props}>
    <circle cx="12" cy="7.5" r="3.5" />
    <path d="M4.5 20c0-4.2 7-6 7.5-6s7.5 1.8 7.5 6" />
  </svg>
);
const CartIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
       strokeLinecap="round" strokeLinejoin="round" {...props}>
    <circle cx="9" cy="20" r="1.6" />
    <circle cx="17" cy="20" r="1.6" />
    <path d="M3 4h2l2.2 10.5a1 1 0 0 0 1 .8H18a1 1 0 0 0 1-.8L21 8H7" />
  </svg>
);
/* ---- Header buttons ---- */
function LoginIconButton() {
  const { t } = useTranslation();
  return (
    <Link
      to="/login"
      aria-label={t("login")}
      title={t("login")}
      className="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-800 hover:text-black transition"
    >
      <PersonIcon className="h-6 w-6" />
    </Link>
  );
}
function CartPillButton() {
  const { t } = useTranslation();
  const { items } = useCart();
  const count = items.reduce((s, it) => s + (it.qty || 0), 0);

  return (
    <Link
      to="/cart"
      aria-label={t("cart")}
      title={t("cart")}
      className="inline-flex h-10 items-center justify-center rounded-2xl border bg-white px-3 shadow-md hover:shadow-lg hover:-translate-y-0.5 transition text-slate-800"
    >
      <CartIcon className="h-6 w-6" />
      {count > 0 && <span className="ml-2 text-sm font-medium">{count}</span>}
    </Link>
  );
}

/* ---- Header Search ---- */
function HeaderSearch() {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const submit = (e) => {
    e.preventDefault();
    const term = q.trim();
    navigate(`/search${term ? `?q=${encodeURIComponent(term)}` : ""}`);
  };
  const highlight = useMatch("/search");
  return (
    <>
      <form onSubmit={submit} className="hidden sm:block">
        <div className={`relative w-44 md:w-72 ${highlight ? "ring-1 ring-slate-300 rounded-2xl" : ""}`}>
          <input
            className="w-full rounded-2xl border bg-white/90 pl-9 pr-9 py-2 shadow-sm focus:ring-2 focus:ring-slate-300 outline-none"
            placeholder={t("searchPlaceholder")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <CartIcon className="hidden" />
          <button
            type="submit"
            aria-label={t("searchBtn")}
            className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 rounded-xl border bg-white shadow flex items-center justify-center"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
            </svg>
          </button>
        </div>
      </form>
      <Link
        to="/search"
        aria-label={t("searchBtn")}
        className="sm:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border bg-white shadow"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
        </svg>
      </Link>
    </>
  );
}

/* ---------- Catalog ---------- */
function Catalog({ category, promo, showLocalSearch = true, enableFilters = false }) {
  const { i18n, t } = useTranslation();
  const { add } = useCart();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const [search, setSearch] = useState("");
  const [applied, setApplied] = useState("");

  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(0);
  const [selMin, setSelMin] = useState(0);
  const [selMax, setSelMax] = useState(0);
  const [brand, setBrand] = useState("");
  const [aromas, setAromas] = useState([]);
  const [promoCat, setPromoCat] = useState("");

  const location = useLocation();

  useEffect(() => {
    setLoading(true);
    const q = new URLSearchParams();
    if (promo) q.set("promo", "true");
    fetch(`/api/perfumes?${q.toString()}`)
      .then((r) => r.json())
      .then((data) => setItems(Array.isArray(data) ? data : data.items || []))
      .catch(() => setErr(t("errorLoad")))
      .finally(() => setLoading(false));
  }, [promo, t]);

  useEffect(() => {
    if (!items.length) return;
    const prices = items.map((p) => Number(p.price) || Number(p.price_eur) || 0);
    const lo = Math.floor(Math.min(...prices));
    const hi = Math.ceil(Math.max(...prices));
    setMinPrice(lo);
    setMaxPrice(hi);
    setSelMin(lo);
    setSelMax(hi);
  }, [items]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get("q") || "";
    setSearch(q);
    setApplied(q);
  }, [location.search]);

  const brandOptions = useMemo(() => {
    const set = new Set(items.map((p) => (p.brand || "").trim()).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const aromaOptions = useMemo(() => {
    const base = [
      { key: "citrus",   labelEn: "Citrus",   labelBg: "Цитрус"   },
      { key: "woody",    labelEn: "Woody",    labelBg: "Дървесен" },
      { key: "aromatic", labelEn: "Aromatic", labelBg: "Ароматен" },
      { key: "spicy",    labelEn: "Spicy",    labelBg: "Пикантен" },
    ];
    if ((category || "").toLowerCase() === "women") {
      base.push({ key: "floral", labelEn: "Floral", labelBg: "Флорален" });
    }
    return base;
  }, [category]);

  useEffect(() => {
    const allowed = new Set(aromaOptions.map(a => a.key));
    setAromas(prev => prev.filter(a => allowed.has(a)));
  }, [aromaOptions]);

  const filtered = useMemo(() => {
    const q = applied.trim().toLowerCase();
    const lang = i18n.resolvedLanguage;

    let list = items.slice();

    if (category) {
      const need = String(category).toLowerCase();
      list = list.filter((p) => {
        const cat = (p.category || p.gender || "").toLowerCase();
        return cat === need;
      });
    }

    if (q) {
      list = list.filter((p) => {
        const name = (lang === "bg" ? p.name?.bg : p.name?.en) || p.name || "";
        const desc = (lang === "bg" ? p.description?.bg : p.description?.en) || p.description || "";
        const notes = Array.isArray(p.notes) ? p.notes.join(" ") : "";
        return [name, desc, notes].some((s) => String(s).toLowerCase().includes(q));
      });
    }

    list = list.filter((p) => {
      const priceEUR = Number(p?.priceEUR ?? p?.price ?? p?.price_eur ?? 0);
      return priceEUR >= selMin && priceEUR <= selMax;
    });

    if (brand) {
      list = list.filter((p) => (p.brand || "").trim().toLowerCase() === brand.toLowerCase());
    }

    if (aromas.length) {
      list = list.filter((p) => {
        const notes = (Array.isArray(p.notes) ? p.notes : []).map((n) => String(n).toLowerCase());
        return aromas.some((a) => notes.includes(a));
      });
    }

    if (promo && promoCat) {
      list = list.filter((p) => {
        const cat = (p.category || p.gender || "").toLowerCase();
        return cat === promoCat;
      });
    }

    return list;
  }, [items, applied, selMin, selMax, brand, aromas, promo, promoCat, category, i18n.resolvedLanguage]);

  if (loading) return <p>{t("loading")}</p>;
  if (err) return <p className="text-red-600">{err}</p>;
  if (!items.length) return <p>{t("noPerfumes")}</p>;

  const tLabel = (en, bg) => (i18n.resolvedLanguage === "bg" ? bg : en);
  function toggleAroma(key) {
    setAromas((prev) => (prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]));
  }
  function clearFilters() {
    setBrand("");
    setAromas([]);
    setPromoCat("");
    setSelMin(minPrice);
    setSelMax(maxPrice);
    setSearch("");
    setApplied("");
  }

  return (
    <>
      {showLocalSearch && (
        <div className="mb-4 flex flex-col sm:flex-row gap-2">
          <input
            className="flex-1 border rounded-xl px-3 py-2"
            placeholder={t("searchPlaceholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => (e.key === "Enter" ? setApplied(search) : null)}
          />
          <div className="flex gap-2">
            <button className="px-4 py-2 border rounded-xl" onClick={() => setApplied(search)}>{t("searchBtn")}</button>
            <button className="px-4 py-2 border rounded-xl" onClick={() => { setSearch(""); setApplied(""); }}>{t("clearBtn")}</button>
          </div>
        </div>
      )}

      {enableFilters && (
        <div className="mb-5 rounded-2xl bg-white p-4 shadow">
          <div className={`grid gap-4 ${promo ? "md:grid-cols-4" : "md:grid-cols-3"}`}>
            <div>
              <div className="font-semibold mb-2">
                {t("priceRange")}: {fmtEUR(selMin)} – {fmtEUR(selMax)}{" "}
                <span className="text-slate-500">({fmtBGNFromEUR(selMin)} – {fmtBGNFromEUR(selMax)})</span>
              </div>
              <div className="px-1">
                <Slider
                  range
                  min={minPrice}
                  max={maxPrice}
                  step={1}
                  allowCross={false}
                  value={[selMin, selMax]}
                  onChange={(vals) => {
                    const [a, b] = vals;
                    const lo = Math.max(minPrice, Math.min(a, b));
                    const hi = Math.min(maxPrice, Math.max(a, b));
                    setSelMin(lo);
                    setSelMax(hi);
                  }}
                />
              </div>
            </div>

            <div>
              <div className="font-semibold mb-2">{t("brand")}</div>
              <select
                className="w-full border rounded-xl px-3 py-2 bg-white"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              >
                <option value="">{t("allBrands")}</option>
                {brandOptions.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            <div>
              <div className="font-semibold mb-2">{t("aroma")}</div>
              <div className="flex flex-wrap gap-2">
                {aromaOptions.map(({ key, labelEn, labelBg }) => (
                  <label key={key} className={`px-3 py-1 rounded-xl border cursor-pointer select-none ${aromas.includes(key) ? "bg-slate-100" : "bg-white"}`}>
                    <input type="checkbox" className="mr-2" checked={aromas.includes(key)} onChange={() => toggleAroma(key)} />
                    {tLabel(labelEn, labelBg)}
                  </label>
                ))}
              </div>
            </div>

            {promo && (
              <div>
                <div className="font-semibold mb-2">{t("category")}</div>
                <select
                  className="w-full border rounded-xl px-3 py-2 bg-white"
                  value={promoCat}
                  onChange={(e) => setPromoCat(e.target.value)}
                >
                  <option value="">{t("allCategories")}</option>
                  <option value="men">{t("men")}</option>
                  <option value="women">{t("women")}</option>
                  <option value="unisex">{t("unisex")}</option>
                </select>
              </div>
            )}
          </div>

          <div className="mt-4 flex gap-2">
            <button className="px-4 py-2 border rounded-xl" onClick={() => setApplied(search)}>
              {t("applyFilters")}
            </button>
            <button className="px-4 py-2 border rounded-xl" onClick={clearFilters}>
              {t("clearFilters")}
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((p) => {
          const idVal = perfId(p);
          const priceEUR = Number(p?.priceEUR ?? p?.price ?? p?.price_eur ?? 0);
          const oldEUR = p.oldPrice != null ? Number(p.oldPrice) : null;

          return (
            <div
              key={idVal}
              className="rounded-2xl bg-white p-5 shadow flex flex-col hover:shadow-md transition"
            >
              <Link
                to={`/product/${encodeURIComponent(idVal)}`}
                state={{ product: p }}
                className="block"
              >
                {p.imageUrl && (
                  <img
                    src={p.imageUrl}
                    alt=""
                    className="h-56 w-full object-contain rounded-xl mb-3 bg-white"
                  />
                )}
                <div className="text-lg font-semibold">
                  {i18n.resolvedLanguage === "bg" ? p.name?.bg : p.name?.en}
                </div>
                <div className="text-sm text-slate-600 mt-1 line-clamp-2">
                  {i18n.resolvedLanguage === "bg" ? p.description?.bg : p.description?.en}
                </div>
                <div className="mt-3 font-medium leading-tight">
                  {oldEUR != null ? (
                    <>
                      <div className="text-sm text-slate-500 line-through">
                        {fmtEUR(oldEUR)} / {fmtBGNFromEUR(oldEUR)}
                      </div>
                      <div className="text-lg text-green-700">
                        {fmtEUR(priceEUR)} / {fmtBGNFromEUR(priceEUR)}
                      </div>
                    </>
                  ) : (
                    <div className="text-lg">
                      {fmtEUR(priceEUR)} / {fmtBGNFromEUR(priceEUR)}
                    </div>
                  )}
                </div>
              </Link>

              <button
                className="mt-3 px-4 py-2 rounded-xl border hover:shadow"
                onClick={() => add(p, 1)}
              >
                {t("addToCart") || "Add to cart"}
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}

/* ---------- Product Detail Page (fixed image height + capped notes) ---------- */
function ProductPage() {
  const { i18n } = useTranslation();
  const { id } = useParams();
  const { add } = useCart();
  const location = useLocation();
  const nav = useNavigate();

  const [product, setProduct] = useState(location.state?.product || null);
  const [loading, setLoading] = useState(!location.state?.product);
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState("desc");

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch(`/api/perfumes/${encodeURIComponent(id)}`);
        if (res.ok) {
          const data = await res.json();
          if (!cancelled) setProduct(prev => ({ ...(prev || {}), ...data }));
          if (!cancelled) setLoading(false);
          return;
        }
      } catch {}

      try {
        const res = await fetch(`/api/perfumes`);
        const arr = await res.json();
        const list = Array.isArray(arr) ? arr : arr.items || [];
        const found = list.find((p) => {
          const pid = String(p?._id || p?.id || "");
          return pid === String(id) || perfumeSlug(p) === String(id);
        });
        if (!cancelled) setProduct(prev => ({ ...(prev || {}), ...(found || {}) }));
      } catch {}
      if (!cancelled) setLoading(false);
    }

    if (!product) setLoading(true);
    load();
    return () => { cancelled = true; };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    return (
      <p className="text-slate-600">
        {i18n.resolvedLanguage === "bg" ? "Зареждане..." : "Loading..."}
      </p>
    );
  }
  if (!product) {
    return (
      <div className="bg-white p-6 rounded-2xl shadow">
        <p className="text-red-600 mb-3">
          {i18n.resolvedLanguage === "bg" ? "Продуктът не е намерен." : "Product not found."}
        </p>
        <button className="px-4 py-2 border rounded-xl" onClick={() => nav(-1)}>
          {i18n.resolvedLanguage === "bg" ? "Назад" : "Go back"}
        </button>
      </div>
    );
  }

  const name = i18n.resolvedLanguage === "bg" ? product?.name?.bg : product?.name?.en;
  const desc = i18n.resolvedLanguage === "bg" ? product?.description?.bg : product?.description?.en;

  const nameEn = product?.name?.en || (typeof product?.name === "string" ? product.name : "");
  const nameBg = product?.name?.bg || "";
  const slugA = perfumeSlug(product);
  const slugB = slugify(nameEn || nameBg);

  const mapped = (typeof PYRAMIDS !== "undefined" ? (PYRAMIDS[slugA] || PYRAMIDS[slugB]) : undefined) || {};
  const notesTop  = product?.notesTop   || product?.notes_top    || mapped?.top  || null;
  const notesMid  = product?.notesMid   || product?.notes_middle || mapped?.mid  || null;
  const notesBase = product?.notesBase  || product?.notes_base   || mapped?.base || null;
  const flatNotes = Array.isArray(product?.notes) ? product.notes : [];

  const priceEUR = Number(product?.price) || Number(product?.price_eur) || 0;
  const oldEUR = product?.oldPrice != null ? Number(product.oldPrice) : null;

  const inStock = (product?.inStock !== false) && (product?.available !== false) && !(product?.stock === 0);

  const L = i18n.resolvedLanguage === "bg"
    ? { desc: "Описание", notes: "Нотки", top: "Връхни нотки", mid: "Сърцевина", base: "Базови нотки", qty: "Количество", add: "Добави в количката", instock: "В наличност", out: "Изчерпан" }
    : { desc: "Description", notes: "Notes", top: "Top notes", mid: "Middle notes", base: "Base notes", qty: "Quantity", add: "Add to cart", instock: "In stock", out: "Out of stock" };

  return (
    <div className="grid gap-6 lg:grid-cols-2 items-start">
      <div className="bg-white p-4 rounded-2xl shadow self-start">
        {product?.imageUrl && (
          <img
            src={product.imageUrl}
            alt={name || ""}
            className="w-full h-[420px] object-contain rounded-xl"
          />
        )}
      </div>

      <div className="bg-white p-6 rounded-2xl shadow">
        {product?.brand && <div className="text-sm text-slate-600 mb-1">{product.brand}</div>}
        <h1 className="text-2xl font-bold mb-2">{name}</h1>

        <div className="mb-4">
          {oldEUR != null ? (
            <>
              <div className="text-sm text-slate-500 line-through">
                {fmtEUR(oldEUR)} / {fmtBGNFromEUR(oldEUR)}
              </div>
              <div className="text-2xl text-green-700 font-semibold">
                {fmtEUR(priceEUR)} / {fmtBGNFromEUR(priceEUR)}
              </div>
            </>
          ) : (
            <div className="text-2xl font-semibold">
              {fmtEUR(priceEUR)} / {fmtBGNFromEUR(priceEUR)}
            </div>
          )}
        </div>

        <div className={`mb-4 inline-flex items-center gap-2 rounded-xl px-3 py-1 border ${inStock ? "bg-green-50 border-green-200 text-green-700" : "bg-red-50 border-red-200 text-red-700"}`}>
          <span className="h-2 w-2 rounded-full" style={{ background: inStock ? "#16a34a" : "#dc2626" }} />
          <span>{inStock ? L.instock : L.out}</span>
        </div>

        <div className="flex items-center gap-3 mb-6">
          <label className="text-sm">{L.qty}:</label>
          <div className="inline-flex items-center border rounded-xl">
            <button className="px-3 py-2" onClick={() => setQty(q => Math.max(1, q - 1))}>-</button>
            <div className="px-4">{qty}</div>
            <button className="px-3 py-2" onClick={() => setQty(q => q + 1)}>+</button>
          </div>
          <button
            disabled={!inStock}
            onClick={() => { add(product, qty); nav("/cart"); }}
            className={`px-5 py-3 rounded-xl border shadow ${inStock ? "bg-purple-600 text-white border-purple-600 hover:shadow-md" : "bg-slate-200 text-slate-500 cursor-not-allowed"}`}
          >
            {L.add}
          </button>
        </div>

        <div className="mb-4 inline-flex rounded-xl border bg-slate-50 overflow-hidden">
          <button
            className={`px-4 py-2 text-sm ${tab==='desc' ? 'bg-white font-medium' : 'opacity-70'} border-r`}
            onClick={() => setTab('desc')}
          >
            {L.desc}
          </button>
          <button
            className={`px-4 py-2 text-sm ${tab==='notes' ? 'bg-white font-medium' : 'opacity-70'}`}
            onClick={() => setTab('notes')}
          >
            {L.notes}
          </button>
        </div>

        {tab === "desc" && (
          <section>
            <p className="text-slate-700 leading-relaxed">{desc}</p>
          </section>
        )}

        {tab === "notes" && (
          <section>
            {(notesTop || notesMid || notesBase) ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-xl border p-4">
                  <div className="text-sm font-semibold mb-2">{
                    L.top
                  }</div>
                  <ul className="space-y-1 list-disc pl-5">
                    {(notesTop || []).slice(0, 4).map((n, i) => <li key={`t-${i}`}>{n}</li>)}
                  </ul>
                </div>
                <div className="rounded-xl border p-4">
                  <div className="text-sm font-semibold mb-2">{L.mid}</div>
                  <ul className="space-y-1 list-disc pl-5">
                    {(notesMid || []).slice(0, 4).map((n, i) => <li key={`m-${i}`}>{n}</li>)}
                  </ul>
                </div>
                <div className="rounded-xl border p-4">
                  <div className="text-sm font-semibold mb-2">{L.base}</div>
                  <ul className="space-y-1 list-disc pl-5">
                    {(notesBase || []).slice(0, 4).map((n, i) => <li key={`b-${i}`}>{n}</li>)}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border p-4">
                <ul className="space-y-1 list-disc pl-5">
                  {flatNotes.map((n, i) => <li key={`f-${i}`}>{n}</li>)}
                </ul>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

/* ---------- Home ---------- */
function Home() {
  const { t, i18n } = useTranslation();
  const { add } = useCart();
  const [promos, setPromos] = useState([]);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    fetch("/api/perfumes?promo=true&limit=5")
      .then(r => r.json())
      .then(data => {
        const list = Array.isArray(data) ? data : data.items || data || [];
        setHasMore(Array.isArray(list) && list.length > 4);
        setPromos(list.slice(0, 4));
      })
      .catch(() => {});
  }, []);

  const HERO_URL = `${import.meta.env.BASE_URL}hero.png`;

  return (
    <>
      <div
        className="rounded-2xl overflow-hidden mb-8 h-[55vh] relative flex items-center justify-center"
        style={{ backgroundImage: `url('${HERO_URL}')`, backgroundSize: "cover", backgroundPosition: "center" }}
      >
        <div className="absolute inset-0 bg-black/30" />
        <div className="relative z-10 text-center text-white px-6">
          <h1 className="text-3xl sm:text-5xl font-bold mb-6">PremiumScents</h1>
          <div className="flex flex-wrap gap-3 justify-center">
            <Link to="/men" className="px-5 py-3 rounded-xl border bg-white/80 text-black">{t("men")}</Link>
            <Link to="/women" className="px-5 py-3 rounded-xl border bg-white/80 text-black">{t("women")}</Link>
            <Link to="/unisex" className="px-5 py-3 rounded-xl border bg-white/80 text-black">{t("unisex")}</Link>
            <Link to="/promotions" className="px-5 py-3 rounded-xl border bg-white/80 text-black">{t("promotions")}</Link>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xl font-semibold">{t("onPromotion")}</h2>
        <Link to="/promotions" className="text-sm px-3 py-1 rounded-xl border bg-white shadow hover:shadow-md">
          {t(hasMore ? "viewMore" : "viewAll")}
        </Link>
      </div>

      {promos.length === 0 ? (
        <p className="text-slate-600">—</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {promos.map((p) => {
            const idVal = perfId(p);
            const priceEUR = Number(p?.priceEUR ?? p?.price ?? p?.price_eur ?? 0);
            const oldEUR = p.oldPrice != null ? Number(p.oldPrice) : null;
            return (
              <div
                key={idVal}
                className="rounded-2xl bg-white p-4 shadow hover:shadow-md transition"
              >
                <Link
                  to={`/product/${encodeURIComponent(idVal)}`}
                  state={{ product: p }}
                  className="block"
                >
                  {p.imageUrl && (
                    <img
                      src={p.imageUrl}
                      alt=""
                      className="h-40 w-full object-contain rounded-xl mb-3 bg-white"
                    />
                  )}
                  <div className="font-semibold">
                    {i18n.resolvedLanguage === "bg" ? p.name?.bg : p.name?.en}
                  </div>
                  <div className="text-sm text-slate-600 line-clamp-2">
                    {i18n.resolvedLanguage === "bg" ? p.description?.bg : p.description?.en}
                  </div>
                  <div className="mt-2 leading-tight">
                    {oldEUR != null ? (
                      <>
                        <span className="line-through mr-2 text-slate-500 text-sm">
                          {fmtEUR(oldEUR)} / {fmtBGNFromEUR(oldEUR)}
                        </span>
                        <span className="text-green-700 font-medium">
                          {fmtEUR(priceEUR)} / {fmtBGNFromEUR(priceEUR)}
                        </span>
                      </>
                    ) : (
                      <span className="font-medium">
                        {fmtEUR(priceEUR)} / {fmtBGNFromEUR(priceEUR)}
                      </span>
                    )}
                  </div>
                </Link>

                <button
                  className="mt-2 px-4 py-2 rounded-xl border hover:shadow"
                  onClick={() => add(p, 1)}
                >
                  {t("addToCart") || "Add to cart"}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

/* ---------- Simple login/register (kept pages/.. routes) ---------- */
function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user || user.role !== "admin") return <Navigate to="/" replace />;
  return children;
}

/* ---------- App (Header + Routes + Widgets) ---------- */
export default function App() {
  const { i18n } = useTranslation();
  const location = useLocation();
  const { user, loading, logout } = useAuth();

  useEffect(() => {
    document.title = BRAND_TITLE[i18n.resolvedLanguage] || BRAND_TITLE.en;
  }, [i18n.resolvedLanguage, location.pathname]);

  return (
    <div className="min-h-screen bg-[#F7F5F2] text-slate-900 max-w-6xl mx-auto px-4 py-8">
      <header className="flex items-center justify-between gap-4 mb-8">
        <Link to="/" className="flex items-center gap-3">
          <img src="/logo.png" alt="PremiumScents logo"
               className="h-12 w-12 sm:h-14 sm:w-14 rounded-xl object-cover shrink-0" />
          <h1 className="text-2xl sm:text-3xl font-bold">
            {BRAND_TITLE[i18n.resolvedLanguage] || BRAND_TITLE.en}
          </h1>
        </Link>

        {/* Right side: SEARCH, login, cart, language */}
        <div className="flex items-center gap-3">
          <HeaderSearch />

          {!loading && user ? (
            <div className="flex items-center gap-2">
              {user?.role === 'admin' && (
                <Link to="/admin" className="px-3 py-1 rounded-xl border bg-white shadow">
                  Admin
                </Link>
              )}
              <span className="px-3 py-1 rounded-xl bg-black text-white">
                {user.name?.split(" ")[0] || user.email}
              </span>
              <button className="text-sm underline" onClick={logout}>Logout</button>
            </div>
          ) : (
            <LoginIconButton />
          )}

          <CartPillButton />
          <LangFlagToggle />
        </div>
      </header>

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/men" element={<Catalog category="men" showLocalSearch={false} enableFilters />} />
        <Route path="/women" element={<Catalog category="women" showLocalSearch={false} enableFilters />} />
        <Route path="/unisex" element={<Catalog category="unisex" showLocalSearch={false} enableFilters />} />
        <Route path="/promotions" element={<Catalog promo showLocalSearch={false} enableFilters />} />
        <Route path="/search" element={<Catalog showLocalSearch={false} />} />
        <Route path="/product/:id" element={<ProductPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/admin" element={<AdminRoute><AdminPage /></AdminRoute>} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/checkout/success" element={<CheckoutSuccess />} />
        <Route path="/checkout/cancel" element={<CheckoutCancel />} />
      </Routes>

      {/* AI Assistant (floating bottom-right) */}
      <AssistantWidget />
    </div>
  );
}
