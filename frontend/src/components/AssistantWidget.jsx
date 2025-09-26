import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCart } from "../context/CartContext";

function resolveApiBase() {
  const fromEnv = import.meta.env?.VITE_API_BASE;
  if (fromEnv && typeof fromEnv === "string") return fromEnv.replace(/\/$/, "");
  const { protocol, hostname, port } = window.location;
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    if (port && port !== "5000") return `${protocol}//${hostname}:5000`;
    return `${protocol}//${hostname}:5000`;
  }
  return ""; // use relative /api on prod
}
const API = resolveApiBase();

export default function AssistantWidget() {
  const { i18n } = useTranslation();
  const { add } = useCart();

  const langRaw = (i18n.resolvedLanguage || i18n.language || "en").toLowerCase();
  const isBG = langRaw.startsWith("bg");

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState("");

  const [msgs, setMsgs] = useState([
    {
      role: "assistant",
      text: isBG
        ? "Здравей! Питай ме за парфюми – напр. „ванилия под 60 евро“, „дамски промо“, „флорален Dior“."
        : "Здравей! Питай ме за парфюми – напр. „ванилия под 60 евро“, „дамски промо“, „флорален Dior“.",
    },
  ]);

  async function send() {
    const text = input.trim();
    if (!text || busy) return;

    setInput("");
    setMsgs((m) => [...m, { role: "user", text }]);
    setBusy(true);

    try {
      const r = await fetch(`${API}/api/assistant/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ message: text, lang: isBG ? "bg" : "en" }),
      });

      const raw = await r.text().catch(() => "");
      let data = {};
      try { data = raw ? JSON.parse(raw) : {}; } catch { data = {}; }
      if (!r.ok) console.warn("[Assistant] HTTP", r.status, raw);

      // Reply text with BG fallback if backend responds in EN
      let reply =
        data.replyText || data.header || data.reply ||
        (isBG
          ? "Няма точни съвпадения. Ето няколко подходящи предложения:"
          : "No exact matches. Here are some suitable picks:");

      if (isBG && /no\s+exact\s+matches/i.test(String(reply || ""))) {
        reply = "Няма точни съвпадения. Ето няколко подходящи предложения:";
      }

      // Normalize items -> imageUrl + priceEUR/BGN
      const items = Array.isArray(data.items)
        ? data.items.map((p) => {
            const eur =
              typeof p.priceEUR === "number"
                ? p.priceEUR
                : (typeof p.price === "number" ? p.price : Number(p.price) || 0);
            const bgn = typeof p.priceBGN === "number" ? p.priceBGN : (eur ? eur * 1.95583 : 0);
            const imageUrl =
              p.imageUrl || p.image || (p.slug ? `/images/${p.slug}.jpg` : "/images/placeholder.png");
            return {
              ...p,
              price: eur,                // alias за по-стар UI
              priceEUR: eur,
              priceBGN: Math.round(bgn * 100) / 100,
              imageUrl,
            };
          })
        : [];

      setMsgs((m) => [
        ...m,
        { role: "assistant", text: reply, items, followUps: Array.isArray(data.followUps) ? data.followUps : [] },
      ]);
    } catch (e) {
      console.error("[Assistant] Network error", e);
      setMsgs((m) => [
        ...m,
        {
          role: "assistant",
          text: isBG
            ? "Грешка при връзката. Увери се, че бекендът работи на порт 5000."
            : "Connection error. Make sure the backend is running on port 5000.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {!open && (
        <button
          className="fixed bottom-4 right-4 rounded-full w-14 h-14 shadow-lg bg-black text-white"
          onClick={() => setOpen(true)}
          aria-label="Open assistant"
        >
          AI
        </button>
      )}

      {open && (
        <div className="fixed bottom-4 right-4 w-96 max-w-[95vw] rounded-2xl shadow-2xl bg-white border">
          {/* Header */}
          <div className="flex items-center justify-between p-3 border-b">
            <div className="font-semibold">{isBG ? "AI асистент" : "AI Assistant"}</div>
            <button className="text-sm text-gray-500 hover:text-black" onClick={() => setOpen(false)}>×</button>
          </div>

          {/* Messages */}
          <div className="p-3 max-h-[60vh] overflow-auto space-y-2">
            {msgs.map((m, idx) => (
              <div key={idx}>
                {/* bubble aligned left/right by role */}
                <div className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[90%] rounded-2xl px-3 py-2 ${
                      m.role === "user" ? "bg-black text-white" : "bg-gray-100 text-gray-900"
                    }`}
                  >
                    {m.text}
                  </div>
                </div>

                {/* assistant items */}
                {m.role !== "user" && Array.isArray(m.items) && m.items.length > 0 && (
                  <div className="mt-2 grid grid-cols-1 gap-2">
                    {m.items.map((p) => (
                      <div key={p._id || p.slug || p.name} className="flex items-center gap-2 p-2 rounded-xl border">
                        <img
                          src={p.imageUrl || "/images/placeholder.png"}
                          alt={p.name}
                          className="w-12 h-12 object-cover rounded-lg border"
                          onError={(e) => (e.currentTarget.src = "/images/placeholder.png")}
                        />
                        <div className="flex-1">
                          <div className="text-sm font-medium">
                            {p.brand ? `${p.brand} • ${p.name}` : p.name}
                          </div>
                          <div className="text-xs text-gray-600">
                            {p.priceEUR > 0
                              ? `€${Number(p.priceEUR).toFixed(2)} / ${
                                  (Number(p.priceBGN) || Number(p.priceEUR) * 1.95583).toFixed(2)
                                } лв`
                              : (isBG ? "Цена при запитване" : "Ask for price")}
                          </div>
                        </div>
                        <button
                          className="text-sm px-3 py-1 rounded-lg bg-black text-white hover:opacity-90"
                          onClick={() =>
                            add({
                              _id: p._id,
                              brand: p.brand,
                              name: { en: p.name, bg: p.name },
                              imageUrl: p.imageUrl,
                              priceEUR: p.priceEUR,
                              price: p.priceEUR, // alias
                            })
                          }
                        >
                          {isBG ? "Добави" : "Add"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Input */}
          <div className="p-3 border-t flex gap-2">
            <input
              className="flex-1 px-3 py-2 rounded-xl border"
              placeholder={isBG ? "Опишете какво търсите..." : "Describe what you're looking for."}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !busy ? send() : null}
            />
            <button
              className="px-3 py-2 rounded-xl bg-black text-white disabled:opacity-50"
              onClick={send}
              disabled={busy || !input.trim()}
            >
              {isBG ? "Изпрати" : "Send"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
