import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useTranslation } from "react-i18next";

export default function Login() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { user, loading, login } = useAuth();

  
  useEffect(() => { if (!loading && user) nav("/"); }, [user, loading, nav]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (loading || user) return null; 

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr("");
    try { await login(email, password); nav("/"); }
    catch (e) { setErr(e.message || t("serverError")); }
    finally { setBusy(false); }
  }

  return (
    <div className="max-w-md mx-auto bg-white p-6 rounded-2xl shadow">
      <h2 className="text-xl font-semibold mb-4">{t("login")}</h2>
      {err && <div className="mb-3 text-red-600">{err}</div>}
      <form onSubmit={submit} className="space-y-3">
        <input className="w-full border rounded-xl px-3 py-2" placeholder={t("email")}
               value={email} onChange={e=>setEmail(e.target.value)} type="email" required />
        <input className="w-full border rounded-xl px-3 py-2" placeholder={t("password")}
               value={password} onChange={e=>setPassword(e.target.value)} type="password" required minLength={6} />
        <button className="w-full px-4 py-2 rounded-xl border" disabled={busy}>
          {busy ? t("loading") : t("login")}
        </button>
      </form>
      <p className="mt-4 text-sm text-slate-600">
        {t("noAccount")} <Link to="/register" className="underline">{t("register")}</Link>
      </p>
    </div>
  );
}
