import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";

export default function CartPage() {
  const nav = useNavigate();
  const ctx = useCart() || {};
  const items = Array.isArray(ctx.items) ? ctx.items : [];
  const setQty = ctx.setQty || (() => {});
  const remove = ctx.remove || (() => {});
  const clear = ctx.clear || (() => {});

  // --- helpers ---
  const pidOf = (it) =>
    it.productId || it.id || it._id || `${it.brand || ""}-${(it.name?.en || it.name || "")}`;

  const unitPrice = (it) => Number(it.price) || Number(it.price_eur) || 0;
  const lineTotal = (it) => unitPrice(it) * (it.qty || 1);
  const totalEUR = items.reduce((s, it) => s + lineTotal(it), 0);
  const fmtEUR = (v) => `€${(Number(v) || 0).toFixed(2)}`;

  if (!items.length) {
    return (
      <div className="max-w-3xl mx-auto bg-white p-6 rounded-2xl shadow">
        <h2 className="text-xl font-semibold mb-3">Количка</h2>
        <p className="text-slate-600 mb-4">Количката е празна.</p>
        <Link className="px-4 py-2 border rounded-xl" to="/">
          Продължи да пазаруваш
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto bg-white p-6 rounded-2xl shadow">
      <h2 className="text-xl font-semibold mb-4">Количка</h2>

      <div className="divide-y">
        {items.map((it) => {
          const pid = pidOf(it);
          const title =
  [it.brand, (it.name || it.title || it.name_en || it.name_bg || it.name?.en || it.name?.bg || "Продукт")]
    .filter(Boolean)
    .join(" ");
          const qty = it.qty || 1;

          return (
            <div key={pid} className="py-3 flex items-center gap-3">
              {it.imageUrl && (
                <img
                  src={it.imageUrl}
                  alt=""
                  className="h-16 w-16 object-contain rounded bg-white"
                />
              )}

              <div className="flex-1">
                <div className="font-medium">{title}</div>
                <div className="text-sm text-slate-600">
                  Ед. цена: {fmtEUR(unitPrice(it))}
                </div>
              </div>

              {/* Qty controls */}
              <div className="inline-flex items-center border rounded-xl">
                <button
                  className="px-3 py-2"
                  onClick={() => setQty(pid, Math.max(1, qty - 1))}
                  aria-label="minus"
                >
                  –
                </button>
                <input
                  type="number"
                  min={1}
                  className="w-14 text-center border-l border-r py-2 outline-none"
                  value={qty}
                  onChange={(e) =>
                    setQty(pid, Math.max(1, parseInt(e.target.value, 10) || 1))
                  }
                />
                <button
                  className="px-3 py-2"
                  onClick={() => setQty(pid, qty + 1)}
                  aria-label="plus"
                >
                  +
                </button>
              </div>

              {/* line total */}
              <div className="w-28 text-right font-semibold">
                {fmtEUR(lineTotal(it))}
              </div>

              <button className="text-sm underline" onClick={() => remove(pid)}>
                Изтрий
              </button>
            </div>
          );
        })}
      </div>

      {/* footer */}
      <div className="mt-4 flex items-center justify-between">
        <button className="text-sm underline" onClick={clear}>
          Изчисти количката
        </button>
        <div className="text-xl font-semibold">Общо: {fmtEUR(totalEUR)}</div>
      </div>

      <div className="mt-6 flex gap-2 justify-end">
        <button
          className="px-5 py-3 rounded-xl border bg-black text-white hover:opacity-90"
          onClick={() => nav("/checkout")}
        >
          Продължи към поръчка
        </button>
        <Link className="px-5 py-3 rounded-xl border" to="/">
          Продължи да пазаруваш
        </Link>
      </div>
    </div>
  );
}
