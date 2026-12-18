import { Globe } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../lib/api";
import { fieldErrors, loginSchema, registerSchema } from "../lib/validation";

export default function AuthPage() {
  const { user, login, register } = useAuth();
  const location = useLocation();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [form, setForm] = useState({ display_name: "", username: "", email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={(location.state as { from?: string } | null)?.from ?? "/"} replace />;

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => {
    setForm({ ...form, [k]: e.target.value });
    setErrors((prev) => ({ ...prev, [k]: "" }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError("");
    const found = fieldErrors(mode === "login" ? loginSchema : registerSchema, form);
    setErrors(found ?? {});
    if (found) return;
    setBusy(true);
    try {
      if (mode === "login") await login(form.email.trim(), form.password);
      else await register({ ...form, email: form.email.trim(), display_name: form.display_name.trim() });
    } catch (err) {
      setServerError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const field = (id: keyof typeof form, label: string, type = "text", auto?: string) => (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} type={type} value={form[id]} onChange={set(id)} className="field" autoComplete={auto} aria-invalid={!!errors[id]} aria-describedby={errors[id] ? `${id}-error` : undefined} />
      {errors[id] && <p id={`${id}-error`} role="alert" className="error-text">{errors[id]}</p>}
    </div>
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-100 via-white to-cyan-100 p-4 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950">
      <main className="card w-full max-w-md p-6 sm:p-8">
        <div className="mb-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-white"><Globe size={26} /></span>
          <h1 className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">ConnectSphere</h1>
          <p className="text-sm text-slate-500">Share moments and stay connected with friends.</p>
        </div>

        <div role="tablist" aria-label="Log in or sign up" className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/5">
          {(["login", "register"] as const).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setErrors({}); setServerError(""); }} className={`min-h-[40px] rounded-lg text-sm font-medium transition ${mode === m ? "bg-white text-indigo-700 shadow dark:bg-slate-700 dark:text-cyan-300" : "text-slate-600 dark:text-slate-400"}`}>
              {m === "login" ? "Log in" : "Sign up"}
            </button>
          ))}
        </div>

        <form onSubmit={submit} noValidate className="space-y-4">
          {mode === "register" && field("display_name", "Display name", "text", "name")}
          {mode === "register" && field("username", "Username", "text", "username")}
          {field("email", "Email", "email", "email")}
          {field("password", "Password", "password", mode === "login" ? "current-password" : "new-password")}
          {serverError && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{serverError}</p>}
          <button type="submit" disabled={busy} className="btn btn-primary w-full !min-h-[44px]">{busy ? "Please wait..." : mode === "login" ? "Log in" : "Create account"}</button>
        </form>
      </main>
    </div>
  );
}
