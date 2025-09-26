import { useEffect, useState } from "react";


const API = (import.meta.env.VITE_API_BASE?.replace(/\/$/, "")) || "";
const CART_KEY = "ps_cart_v2";
const AUTO_REDIRECT_MS = 2500; 

export default function CheckoutSuccess() {
  const [state, setState] = useState({
    ok: null,
    msg: "Потвърждавам плащането… / Confirming payment…",
  });

  // помощна: чисти количката (localStorage) и известява UI
  const clearCart = () => {
    try {
      localStorage.removeItem(CART_KEY);
      
      window.dispatchEvent(new Event("ps:cart:clear"));
    } catch {}
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");

    // Ако е наложен платеж 
    if (!sessionId) {
      clearCart();
      setState({ ok: true, msg: "Поръчката е приета. Благодарим! / Order received. Thank you!" });
      if (AUTO_REDIRECT_MS > 0) {
        setTimeout(() => { window.location.href = "/"; }, AUTO_REDIRECT_MS);
      }
      return;
    }

    (async () => {
      try {
        const r = await fetch(
          `${API}/api/orders/confirm/stripe?session_id=${encodeURIComponent(sessionId)}`,
          { credentials: "include" }
        );
        let d = {};
        try { d = await r.json(); } catch { d = {}; }

        if (d && d.ok) {
          clearCart();
          setState({ ok: true, msg: "Плащането е потвърдено. Благодарим! / Payment confirmed. Thank you!" });
          if (AUTO_REDIRECT_MS > 0) {
            setTimeout(() => { window.location.href = "/"; }, AUTO_REDIRECT_MS);
          }
        } else {
          setState({ ok: false, msg: (d?.error || "Плащането не е потвърдено. / Payment not confirmed.") });
        }
      } catch {
        setState({ ok: false, msg: "Грешка при потвърждаване. / Confirmation error." });
      }
    })();
  }, []);

  return (
    <div className="max-w-2xl mx-auto bg-white p-6 rounded-2xl shadow">
      <h2 className="text-xl font-semibold mb-2">
        {state.ok ? "Успех / Success" : state.ok === false ? "Внимание / Notice" : "Моля изчакайте… / Please wait…"}
      </h2>
      <p className={state.ok ? "text-green-700" : state.ok === false ? "text-red-700" : "text-gray-600"}>
        {state.msg}
      </p>
      {state.ok && AUTO_REDIRECT_MS > 0 && (
        <p className="text-sm text-gray-500 mt-3">
          След {Math.round(AUTO_REDIRECT_MS / 1000)} сек. ще се върнете на началната страница. / You’ll be redirected to the home page shortly.
        </p>
      )}
    </div>
  );
}
