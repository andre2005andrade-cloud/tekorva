import React, { useState } from "react";
import { KeyRound, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "../../components/ui/dialog";
import { changePassword, formatApiError } from "../../lib/adminApi";

const inputClass =
  "w-full bg-[#080A0F] border border-[rgba(146,153,166,0.25)] rounded-sm px-4 py-3 pr-11 text-white focus:outline-none focus:border-[#FF1744] transition-colors";

function PasswordField({ id, label, value, onChange, autoComplete, testId }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="block text-sm text-[#9299A6] mb-2">{label}</label>
      <div className="relative">
        <input id={id} type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} className={inputClass} data-testid={testId} required />
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Ocultar" : "Mostrar"} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9299A6] hover:text-white">
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </div>
  );
}

const EMPTY = { current: "", next: "", confirm: "" };

export function ChangePasswordDialog({ open, onOpenChange }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const close = (o) => {
    if (!o) {
      setForm(EMPTY);
      setError("");
    }
    onOpenChange(o);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.next.length < 10) return setError("A nova palavra-passe deve ter pelo menos 10 caracteres.");
    if (!/[a-zA-Z]/.test(form.next) || !/\d/.test(form.next)) return setError("A nova palavra-passe deve ter letras e números.");
    if (form.next !== form.confirm) return setError("As palavras-passe não coincidem.");
    setLoading(true);
    try {
      await changePassword(form.current, form.next);
      toast.success("Palavra-passe alterada com sucesso");
      close(false);
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-md bg-[#11151D] border-[rgba(146,153,166,0.2)] text-white rounded-sm" data-testid="change-password-dialog">
        <DialogTitle className="font-head flex items-center gap-2">
          <KeyRound size={18} className="text-[#FF1744]" /> Alterar palavra-passe
        </DialogTitle>
        <DialogDescription className="text-[#9299A6] text-sm">
          Mínimo de 10 caracteres, com letras e números.
        </DialogDescription>
        <form onSubmit={submit} className="space-y-4" data-testid="change-password-form">
          <PasswordField id="pw-current" label="Palavra-passe atual" value={form.current} onChange={set("current")} autoComplete="current-password" testId="pw-current" />
          <PasswordField id="pw-new" label="Nova palavra-passe" value={form.next} onChange={set("next")} autoComplete="new-password" testId="pw-new" />
          <PasswordField id="pw-confirm" label="Confirmar nova palavra-passe" value={form.confirm} onChange={set("confirm")} autoComplete="new-password" testId="pw-confirm" />
          {error && <p className="text-sm text-[#FF1744]" role="alert" data-testid="change-password-error">{error}</p>}
          <button type="submit" disabled={loading} className="w-full bg-[#FF1744] text-white font-semibold px-6 py-3 rounded-sm hover:bg-[#D50032] transition-colors disabled:opacity-60" data-testid="change-password-submit">
            {loading ? "A guardar..." : "Guardar nova palavra-passe"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
