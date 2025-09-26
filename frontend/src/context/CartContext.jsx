import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

/**
 * PremiumScents Cart Context (EN/BG)
 * - Persists to localStorage key `ps_cart_v2`
 * - Prefers Mongo _id as the cart item id (24-hex). Falls back to slug if missing.
 * - Exposes helpers for totals & checkout payload.
 */

const CartContext = createContext(null);
const LS_KEY = "ps_cart_v2";
const EUR_TO_BGN = 1.95583;
const OID = /^[0-9a-fA-F]{24}$/;

const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

function pickName(p, lang) {
  if (!p) return "";
  if (typeof p.name === "string") return p.name;
  if (p.name && (p.name[lang] || p.name.en || p.name.bg))
    return p.name[lang] || p.name.en || p.name.bg;
  return p.title || p.productName || "";
}

function pickPrice(p) {
  const candidates = [
    p?.price,
    p?.price_eur,
    p?.priceEUR,
    p?.unitPrice,
    p?.amount,
    p?.pricing?.eur,
  ];
  for (const v of candidates) {
    const num = Number(v);
    if (!Number.isNaN(num) && num > 0) return num;
  }
  return 0;
}


function normalizeLine(input, lang) {
  const src = input?.product ? input.product : input; 
  const mongoId = src?._id || (OID.test(String(src?.id)) ? src.id : null);
  const name = pickName(src, lang) || pickName(src, "en") || pickName(src, "bg") || "Продукт";
  const brand = src?.brand || "";
  const price = pickPrice(src);
  const imageUrl = src?.imageUrl || src?.image || "";


  const id = mongoId || slugify(`${brand}-${pickName(src, "en") || pickName(src, "bg") || name}`);

  return {
    id,                          
    productId: mongoId || null,  
    brand,
    name,
    imageUrl,
    price,
  };
}

export function CartProvider({ children }) {
  const { i18n } = useTranslation();

  
  const [items, setItems] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw.map((it) => {
        const mongoId =
          (it.productId && OID.test(String(it.productId)) && String(it.productId)) ||
          (it.id && OID.test(String(it.id)) && String(it.id)) ||
          null;

        return {
          id: mongoId || it.id || slugify(`${it.brand || ""}-${it.name || ""}`),
          productId: mongoId, 
          brand: it.brand || "",
          name:
            it.name ||
            it?.name_en ||
            it?.name_bg ||
            it?.name?.en ||
            it?.name?.bg ||
            "Продукт",
          imageUrl: it.imageUrl || it.image || "",
          price: Number(it.price ?? it.price_eur ?? it.priceEUR ?? 0) || 0,
          qty: Math.max(1, Number(it.qty) || 1),
        };
      });
    } catch {
      return [];
    }
  });

  
  useEffect(() => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(items));
    } catch {}
    
    try {
      window.dispatchEvent(new CustomEvent("ps:cart:update", { detail: { items } }));
    } catch {}
  }, [items]);

  
  useEffect(() => {
    const onClear = () => setItems([]);
    const onStorage = (e) => {
      if (e.key === LS_KEY) {
        try {
          const next = JSON.parse(e.newValue || "[]");
          if (Array.isArray(next)) setItems(next);
        } catch {}
      }
    };
    window.addEventListener("ps:cart:clear", onClear);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("ps:cart:clear", onClear);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  
  const count = useMemo(() => items.reduce((s, it) => s + (it.qty || 0), 0), [items]);
  const subtotalEUR = useMemo(
    () => Math.round(items.reduce((s, it) => s + (Number(it.price) * Number(it.qty || 0)), 0) * 100) / 100,
    [items]
  );
  const subtotalBGN = useMemo(
    () => Math.round(subtotalEUR * EUR_TO_BGN * 100) / 100,
    [subtotalEUR]
  );

  
  const toCheckoutItems = () =>
    items
      .map((it) => {
        const pid = it.productId || (OID.test(String(it.id)) ? String(it.id) : null);
        return pid ? { productId: pid, qty: Math.max(1, Number(it.qty) || 1) } : null;
      })
      .filter(Boolean);

  const api = useMemo(
    () => ({
      items,
      count,
      subtotalEUR,
      subtotalBGN,

      add(product, qty = 1) {
        const line = normalizeLine(product, i18n.resolvedLanguage);
        
        const idx = items.findIndex((x) => x.id === line.id);
        if (idx >= 0) {
          const next = items.slice();
          next[idx] = {
            ...next[idx],
            
            productId: next[idx].productId || line.productId || null,
            qty: (next[idx].qty || 1) + Math.max(1, Number(qty) || 1),
          };
          setItems(next);
        } else {
          setItems([
            ...items,
            { ...line, qty: Math.max(1, Number(qty) || 1) },
          ]);
        }
      },

      setQty(id, q) {
        const qty = Math.max(1, Number(q) || 1);
        setItems((prev) => prev.map((it) => (it.id === id ? { ...it, qty } : it)));
      },

      remove(id) {
        setItems((prev) => prev.filter((it) => it.id !== id));
      },

      clear() {
        setItems([]);
        try {
          localStorage.setItem(LS_KEY, "[]");
        } catch {}
        try {
          window.dispatchEvent(new Event("ps:cart:clear"));
        } catch {}
      },

    
      toCheckoutItems,
    }),
    [items, i18n.resolvedLanguage, subtotalEUR, subtotalBGN]
  );

  return <CartContext.Provider value={api}>{children}</CartContext.Provider>;
}

export function useCart() {
  return (
    useContext(CartContext) || {
      items: [],
      count: 0,
      subtotalEUR: 0,
      subtotalBGN: 0,
      add() {},
      setQty() {},
      remove() {},
      clear() {},
      toCheckoutItems() { return []; },
    }
  );
}
