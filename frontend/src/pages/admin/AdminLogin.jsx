import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Lock, LogIn } from "lucide-react";
import { Logo } from "../../components/Logo";
import { CircuitBackground } from "../../components/CircuitBackground";
import { adminLogin, adminMe, formatApiError } from "../../lib/adminApi";
import { hasAdminSession, markAdminSession, endAdminSession, useAdminExitShortcut } from "../../lib/adminSession";

const inputClass =
  "w-full bg-[#080A0F] border border-[rgba(146,153,166,0.25)] rounded-sm px-4 py-3 text-white focus:outline-none focus:border-[#FF1744] transition-colors";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  useAdminExitShortcut(navigate);

  useEffect(() => {
    document.title = "Área reservada — TEKORVA";
    if (hasAdminSession()) adminMe().then(() => navigate("/admin", { replace: true })).catch(() => {});
    else endAdminSession();
  }, [navigate]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await adminLogin(email, password);
      markAdminSession();
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[#080A0F] px-5" data-testid="admin-login-page">
      <div className="absolute inset-0 circuit-grid opacity-40" />
      <CircuitBackground />
      <form
        onSubmit={onSubmit}
        className="relative w-full max-w-sm bg-[#11151D] border border-[rgba(146,153,166,0.15)] rounded-sm p-8 space-y-5"
        data-testid="admin-login-form"
      >
        <Logo />
        <div className="flex items-center gap-2 pt-2 text-white">
          <Lock size={16} className="text-[#FF1744]" />
          <h1 className="font-head text-xl font-semibold">Área reservada</h1>
        </div>
        <div>
          <label className="block text-sm text-[#9299A6] mb-2" htmlFor="admin-email">Email</label>
          <input id="admin-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} autoComplete="username" required data-testid="admin-email" />
        </div>
        <div>
          <label className="block text-sm text-[#9299A6] mb-2" htmlFor="admin-password">Palavra-passe</label>
          <input id="admin-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} autoComplete="current-password" required data-testid="admin-password" />
        </div>
        {error && <p className="text-sm text-[#FF1744]" role="alert" data-testid="admin-login-error">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 bg-[#FF1744] text-white font-semibold px-6 py-3 rounded-sm hover:bg-[#D50032] transition-colors disabled:opacity-60"
          data-testid="admin-login-submit"
        >
          <LogIn size={18} />
          {loading ? "A entrar..." : "Entrar"}
        </button>
      </form>
    </div>
  );
}
