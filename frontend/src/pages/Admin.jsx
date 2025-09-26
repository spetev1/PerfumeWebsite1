import { useEffect, useMemo, useState } from "react";

const API_BASE = (import.meta.env.VITE_API_BASE?.replace(/\/$/, "")) || "";


function pretty(obj) {
  return JSON.stringify(obj, null, 2);
}
function parseJsonSafe(text) {
  try { return JSON.parse(text); } catch { return null; }
}

export default function AdminPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  
  const [mode, setMode] = useState("new"); 
  const [editingId, setEditingId] = useState(null);
  const [jsonText, setJsonText] = useState("");

  const template = useMemo(() => ({
    brand: "",
    name: { en: "", bg: "" },
    description: { en: "", bg: "" },
    category: "men",            
    price: 0,
    promo: false,
    oldPrice: null,
    imageUrl: "/images/example.jpg",
    notes: { top: [], mid: [], base: [] } 
  }), []);

  async function load() {
    setLoading(true); setErr("");
    try {
      const r = await fetch(`${API_BASE}/api/perfumes?limit=1000`, { credentials: "include" });
      const data = await r.json();
      setItems(Array.isArray(data) ? data : data.items || []);
    } catch (e) {
      setErr("Failed to load perfumes");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    
    setMode("new");
    setEditingId(null);
    setJsonText(pretty(template));
  }, []); 

  function startNew() {
    setMode("new");
    setEditingId(null);
    setJsonText(pretty(template));
  }

  function startEdit(p) {
    setMode("edit");
    setEditingId(p._id);
    
    const base = {
      brand: p.brand || "",
      name: p.name || { en: "", bg: "" },
      description: p.description || { en: "", bg: "" },
      category: p.category || p.gender || "men",
      price: Number(p.price ?? p.price_eur ?? 0),
      promo: Boolean(p.promo || p.isPromo),
      oldPrice: p.oldPrice ?? null,
      imageUrl: p.imageUrl || p.image || "",
      notes: p.notes?.top || p.notes?.mid || p.notes?.base ? p.notes : (Array.isArray(p.notes) ? { top: p.notes, mid: [], base: [] } : { top: [], mid: [], base: [] })
    };
    setJsonText(pretty(base));
  }

  async function save() {
    setErr("");
    const body = parseJsonSafe(jsonText);
    if (!body) { setErr("JSON е невалиден"); return; }

    try {
      const r = await fetch(
        mode === "new" ? `${API_BASE}/api/admin/perfumes` : `${API_BASE}/api/admin/perfumes/${editingId}`,
        {
          method: mode === "new" ? "POST" : "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(body),
        }
      );
      if (!r.ok) {
        const e = await r.json().catch(() => ({}));
        throw new Error(e.error || `Save failed (${r.status})`);
      }
      await load();
      startNew();
    } catch (e) {
      setErr(e.message || "Save failed");
    }
  }

  async function remove(id) {
    if (!confirm("Да изтрия ли този продукт?")) return;
    try {
      const r = await fetch(`${API_BASE}/api/admin/perfumes/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!r.ok) {
        const e = await r.json().catch(() => ({}));
        throw new Error(e.error || `Delete failed (${r.status})`);
      }
      await load();
      if (editingId === id) startNew();
    } catch (e) {
      setErr(e.message || "Delete failed");
    }
  }

  return (
    <div className="max-w-6xl mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">Admin</h1>
      {err && <div className="mb-3 px-3 py-2 rounded bg-red-50 text-red-700">{err}</div>}

      <div className="grid md:grid-cols-2 gap-4">
        {/* Ляво: списък */}
        <div className="bg-white rounded-2xl shadow p-3">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold">Продукти ({items.length})</h2>
            <button className="px-3 py-1 rounded-lg border" onClick={load}>Reload</button>
          </div>
          {loading ? (
            <div>Loading…</div>
          ) : (
            <div className="divide-y">
              {items.map((p) => (
                <div key={p._id} className="py-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{(p.brand ? p.brand + " • " : "") + (p.name?.en || p.name?.bg || p.name || "")}</div>
                    <div className="text-sm text-slate-600">
                      {(p.category || p.gender || "—")} • €{Number(p.price ?? p.price_eur ?? 0).toFixed(2)}
                      {p.promo || p.isPromo ? <span className="ml-2 text-green-700">PROMO</span> : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button className="px-2 py-1 rounded-lg border" onClick={() => startEdit(p)}>Edit</button>
                    <button className="px-2 py-1 rounded-lg border text-red-700" onClick={() => remove(p._id)}>Delete</button>
                  </div>
                </div>
              ))}
              {!items.length && <div className="py-6 text-center text-slate-600">Няма продукти.</div>}
            </div>
          )}
        </div>

        {/* Дясно: New/Edit JSON */}
        <div className="bg-white rounded-2xl shadow p-3 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <div className="font-semibold">{mode === "new" ? "Нов продукт" : "Редакция"}</div>
            <button className="px-3 py-1 rounded-lg border" onClick={startNew}>New</button>
          </div>
          <textarea
            className="flex-1 w-full border rounded-xl p-2 font-mono text-sm"
            rows={18}
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            spellCheck={false}
          />
          <div className="mt-3 flex gap-2">
            <button className="px-4 py-2 rounded-xl border" onClick={save}>
              {mode === "new" ? "Create" : "Save"}
            </button>
            <button className="px-4 py-2 rounded-xl border" onClick={startNew}>Cancel</button>
          </div>
          <p className="text-xs text-slate-500 mt-2">
            * Изпраща суров JSON към <code>/api/admin/perfumes</code>{mode === "new" ? "" : <span> и <code>/api/admin/perfumes/:id</code></span>}.
          </p>
        </div>
      </div>
    </div>
  );
}
