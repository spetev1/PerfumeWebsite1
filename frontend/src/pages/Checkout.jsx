import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const API = (import.meta.env.VITE_API_BASE?.replace(/\/$/, "")) || "";

export default function Checkout() {
  const nav = useNavigate();
  const { items, clear } = useCart();
  const { user } = useAuth();

  const [asGuest, setAsGuest] = useState(false);
  const [guestEmail, setGuestEmail] = useState("");

  const [shipping, setShipping] = useState({ name: "", phone: "", address: "", city: "", zip: "", note: "" });
  const [paymentMethod, setPaymentMethod] = useState("cod"); // 'cod' | 'card'
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!items.length) nav("/cart");
  }, [items, nav]);

  async function submit() {
  try {
    setBusy(true); setErr("");

    // 1) Нормализираме артикули към очаквания формат { productId, qty }
    const itemsForApi = (Array.isArray(items) ? items : []).map(it => ({
      productId: it.productId || it._id || it.id, // в нашата количка id често е Mongo _id
      qty: Math.max(1, Number(it.qty) || 1),
    }));

    const body = {
      items: itemsForApi,
      shipping,
      paymentMethod,
      guestEmail: (!user && asGuest) ? guestEmail : undefined,
    };

    const r = await fetch(`${API}/api/orders/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    });

    const data = await r.json();
if (!r.ok) throw new Error(data.error || data.message || `Checkout failed (${r.status})`);
if (paymentMethod === 'card') {
  if (!data.url) throw new Error('Missing payment redirect URL from server.');
  window.location.href = data.url; // <= важно
} else {
  nav('/checkout/success');
}

  } catch (e) {
    setErr(String(e?.message || e));
  } finally {
    setBusy(false);
  }
}

  return (
    <div className="max-w-3xl mx-auto bg-white p-6 rounded-2xl shadow">
      <h2 className="text-xl font-semibold mb-4">Поръчка</h2>

      {!user && (
        <div className="mb-4 rounded-xl border p-3">
          <div className="font-medium mb-2">Идентификация</div>
          <div className="flex flex-wrap gap-2">
            <button className={`px-3 py-2 rounded-xl border ${asGuest ? "bg-black text-white" : ""}`} onClick={() => setAsGuest(true)}>Продължи като гост</button>
            <Link className="px-3 py-2 rounded-xl border" to="/login">Влез</Link>
            <Link className="px-3 py-2 rounded-xl border" to="/register">Регистрация</Link>
          </div>
          {asGuest && (
            <div className="mt-3">
              <input className="w-full border rounded-xl px-3 py-2" placeholder="Имейл за контакт (гост)" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} />
            </div>
          )}
        </div>
      )}

      <div className="rounded-xl border p-3 mb-4">
        <div className="font-medium mb-2">Данни за доставка</div>
        <div className="grid sm:grid-cols-2 gap-2">
          <input className="border rounded-xl px-3 py-2" placeholder="Име и фамилия" value={shipping.name} onChange={e=>setShipping({...shipping, name:e.target.value})} />
          <input className="border rounded-xl px-3 py-2" placeholder="Телефон" value={shipping.phone} onChange={e=>setShipping({...shipping, phone:e.target.value})} />
          <input className="border rounded-xl px-3 py-2 sm:col-span-2" placeholder="Адрес" value={shipping.address} onChange={e=>setShipping({...shipping, address:e.target.value})} />
          <input className="border rounded-xl px-3 py-2" placeholder="Град" value={shipping.city} onChange={e=>setShipping({...shipping, city:e.target.value})} />
          <input className="border rounded-xl px-3 py-2" placeholder="Пощенски код" value={shipping.zip} onChange={e=>setShipping({...shipping, zip:e.target.value})} />
          <textarea className="border rounded-xl px-3 py-2 sm:col-span-2" rows={3} placeholder="Допълнителна информация" value={shipping.note} onChange={e=>setShipping({...shipping, note:e.target.value})} />
        </div>
      </div>

      <div className="rounded-xl border p-3 mb-4">
        <div className="font-medium mb-2">Метод на плащане</div>
        <label className="block mb-1">
          <input type="radio" name="pm" className="mr-2" checked={paymentMethod==='cod'} onChange={()=>setPaymentMethod('cod')} />
          Наложен платеж
        </label>
        <label className="block">
          <input type="radio" name="pm" className="mr-2" checked={paymentMethod==='card'} onChange={()=>setPaymentMethod('card')} />
          Карта (Stripe)
        </label>
      </div>

      {err && <div className="mb-3 text-red-600">{err}</div>}
      <button className="px-4 py-2 rounded-xl border" disabled={busy || (!user && !asGuest && !guestEmail)} onClick={submit}>
        {busy ? "Моля, изчакайте…" : "Купи"}
      </button>
    </div>
  );
}
