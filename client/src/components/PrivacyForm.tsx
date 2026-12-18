import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, errorMessage } from "../lib/api";
import type { Settings } from "../types";

type Option = { value: string; label: string };

function Select({ id, label, help, value, options, onChange, disabled }: { id: string; label: string; help?: string; value: string; options: Option[]; onChange: (v: string) => void; disabled: boolean }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <select id={id} className="field" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {help && <p className="mt-1 text-xs text-slate-500">{help}</p>}
    </div>
  );
}

function Toggle({ id, label, checked, onChange, disabled }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void; disabled: boolean }) {
  return (
    <label htmlFor={id} className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4">
      <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{label}</span>
      <input id={id} type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 accent-indigo-500" />
    </label>
  );
}

/** Privacy and notification settings. Each change is saved at once and enforced by the server. */
export default function PrivacyForm() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);
  if (!user) return null;
  const s = user.settings;

  const save = async (patch: Partial<Settings>) => {
    setSaving(true);
    try {
      const settings = await api.patch<Settings>("/users/me/settings", patch);
      setUser({ ...user, settings });
      showToast("Settings saved");
    } catch (e) {
      showToast(errorMessage(e), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <section aria-labelledby="privacy-title" className="space-y-4">
        <h2 id="privacy-title" className="text-lg font-semibold text-slate-900 dark:text-white">Privacy</h2>
        <Select id="profile-visibility" label="Who can see my profile" help="Friends only: other people see just your name, photo and a private profile message." value={s.profile_visibility} disabled={saving}
          options={[{ value: "public", label: "Public" }, { value: "friends", label: "Friends only" }]} onChange={(v) => save({ profile_visibility: v as Settings["profile_visibility"] })} />
        <Select id="friends-visibility" label="Who can see my friends list" value={s.friends_list_visibility} disabled={saving}
          options={[{ value: "everyone", label: "Everyone" }, { value: "friends", label: "Friends" }, { value: "me", label: "Only me" }]} onChange={(v) => save({ friends_list_visibility: v as Settings["friends_list_visibility"] })} />
        <Select id="requests-from" label="Who can send me friend requests" value={s.friend_requests_from} disabled={saving}
          options={[{ value: "everyone", label: "Everyone" }, { value: "nobody", label: "Nobody" }]} onChange={(v) => save({ friend_requests_from: v as Settings["friend_requests_from"] })} />
        <Select id="default-visibility" label="Default post visibility" value={s.default_post_visibility} disabled={saving}
          options={[{ value: "public", label: "Public" }, { value: "friends", label: "Friends only" }, { value: "me", label: "Only me" }]} onChange={(v) => save({ default_post_visibility: v as Settings["default_post_visibility"] })} />
        <Toggle id="show-online" label="Show my online status to friends" checked={s.show_online} disabled={saving} onChange={(v) => save({ show_online: v })} />
      </section>

      <section aria-labelledby="notif-title" className="space-y-1">
        <h2 id="notif-title" className="mb-2 text-lg font-semibold text-slate-900 dark:text-white">Notifications</h2>
        <Toggle id="n-likes" label="Someone likes my post" checked={s.notify_likes} disabled={saving} onChange={(v) => save({ notify_likes: v })} />
        <Toggle id="n-comments" label="Someone comments on my post" checked={s.notify_comments} disabled={saving} onChange={(v) => save({ notify_comments: v })} />
        <Toggle id="n-requests" label="Friend requests and accepted requests" checked={s.notify_requests} disabled={saving} onChange={(v) => save({ notify_requests: v })} />
      </section>
    </div>
  );
}
