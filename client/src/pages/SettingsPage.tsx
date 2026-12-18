import { Camera } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import Avatar from "../components/Avatar";
import ConfirmDialog from "../components/ConfirmDialog";
import PrivacyForm from "../components/PrivacyForm";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, errorMessage } from "../lib/api";
import { fieldErrors, passwordSchema, profileSchema } from "../lib/validation";
import { MAX_IMAGE_BYTES } from "../lib/utils";

function ProfileSettings() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState(user?.display_name ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const avatarRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  if (!user) return null;

  const upload = async (kind: "avatar" | "cover", file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return showToast("Please choose an image file.", "error");
    if (file.size > MAX_IMAGE_BYTES) return showToast("Images must be 5 MB or smaller.", "error");
    try {
      const form = new FormData();
      form.append("file", file);
      const { url } = await api.post<{ url: string }>(`/users/me/${kind}`, form);
      setUser({ ...user, ...(kind === "avatar" ? { avatar_url: url } : { cover_url: url }) });
      showToast(kind === "avatar" ? "Profile photo updated" : "Cover photo updated");
    } catch (e) {
      showToast(errorMessage(e), "error");
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const found = fieldErrors(profileSchema, { display_name: name, bio });
    setErrors(found ?? {});
    if (found) return;
    try {
      const updated = await api.patch<{ display_name: string; bio: string }>("/users/me", { display_name: name.trim(), bio: bio.trim() });
      setUser({ ...user, ...updated });
      showToast("Profile saved");
    } catch (err) {
      showToast(errorMessage(err), "error");
    }
  };

  return (
    <section className="card p-5" aria-labelledby="profile-title">
      <h2 id="profile-title" className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">Profile</h2>
      <div className="mb-5 overflow-hidden rounded-xl">
        <div className="relative h-28 bg-gradient-to-r from-indigo-500 to-cyan-500">
          {user.cover_url && <img src={user.cover_url} alt="Your cover" className="h-full w-full object-cover" />}
          <button type="button" onClick={() => coverRef.current?.click()} className="absolute right-2 top-2 btn bg-black/50 !min-h-[36px] text-white hover:bg-black/70"><Camera size={15} /> Change cover</button>
        </div>
      </div>
      <input ref={coverRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" aria-label="Upload cover photo" onChange={(e) => { upload("cover", e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={avatarRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" aria-label="Upload profile photo" onChange={(e) => { upload("avatar", e.target.files?.[0]); e.target.value = ""; }} />
      <div className="mb-5 flex items-center gap-4">
        <Avatar user={user} size={72} />
        <button type="button" className="btn btn-ghost" onClick={() => avatarRef.current?.click()}><Camera size={16} /> Change photo</button>
      </div>
      <form onSubmit={save} noValidate className="space-y-4">
        <div>
          <label htmlFor="s-name" className="label">Display name</label>
          <input id="s-name" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
          {errors.display_name && <p role="alert" className="error-text">{errors.display_name}</p>}
        </div>
        <div>
          <label htmlFor="s-bio" className="label">Bio <span className="font-normal text-slate-500">({bio.length}/160)</span></label>
          <textarea id="s-bio" className="field resize-none py-3" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} />
          {errors.bio && <p role="alert" className="error-text">{errors.bio}</p>}
        </div>
        <button type="submit" className="btn btn-primary">Save profile</button>
      </form>
    </section>
  );
}

function SecuritySettings() {
  const { showToast } = useToast();
  const [form, setForm] = useState({ current_password: "", new_password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = fieldErrors(passwordSchema, form);
    setErrors(found ?? {});
    if (found) return;
    try {
      await api.post("/auth/change-password", form);
      setForm({ current_password: "", new_password: "" });
      showToast("Password changed");
    } catch (err) {
      setErrors({ current_password: errorMessage(err) });
    }
  };

  return (
    <section className="card p-5" aria-labelledby="security-title">
      <h2 id="security-title" className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">Change password</h2>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div>
          <label htmlFor="cur-pass" className="label">Current password</label>
          <input id="cur-pass" type="password" autoComplete="current-password" className="field" value={form.current_password} onChange={(e) => setForm({ ...form, current_password: e.target.value })} />
          {errors.current_password && <p role="alert" className="error-text">{errors.current_password}</p>}
        </div>
        <div>
          <label htmlFor="new-pass" className="label">New password</label>
          <input id="new-pass" type="password" autoComplete="new-password" className="field" value={form.new_password} onChange={(e) => setForm({ ...form, new_password: e.target.value })} />
          {errors.new_password && <p role="alert" className="error-text">{errors.new_password}</p>}
        </div>
        <button type="submit" className="btn btn-primary">Update password</button>
      </form>
    </section>
  );
}

function DangerZone() {
  const { logout } = useAuth();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");

  const remove = async () => {
    try {
      await api.del("/auth/account", { password });
      showToast("Your account was deleted");
      logout();
    } catch (e) {
      showToast(errorMessage(e), "error");
    }
  };

  return (
    <section className="card border-rose-300 p-5 dark:border-rose-500/40" aria-labelledby="danger-title">
      <h2 id="danger-title" className="text-lg font-semibold text-rose-600 dark:text-rose-400">Delete my account</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">This permanently deletes your profile, posts, comments, likes and friendships.</p>
      <button className="btn btn-danger mt-4" onClick={() => { setPassword(""); setOpen(true); }}>Delete my account</button>
      <ConfirmDialog open={open} title="Delete your account?" message="This cannot be undone. Enter your password to confirm." confirmLabel="Delete account" onConfirm={remove} onCancel={() => setOpen(false)}>
        <label htmlFor="del-pass" className="label mt-4">Password</label>
        <input id="del-pass" type="password" autoComplete="current-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
      </ConfirmDialog>
    </section>
  );
}

export default function SettingsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Settings</h1>
      <ProfileSettings />
      <section className="card p-5"><PrivacyForm /></section>
      <SecuritySettings />
      <DangerZone />
    </div>
  );
}
