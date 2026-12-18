import type { LucideIcon } from "lucide-react";

export default function EmptyState({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text?: string }) {
  return (
    <div className="card flex flex-col items-center gap-2 px-4 py-12 text-center">
      <Icon size={40} strokeWidth={1.5} className="text-indigo-400" aria-hidden="true" />
      <p className="font-medium text-slate-800 dark:text-slate-100">{title}</p>
      {text && <p className="max-w-sm text-sm text-slate-500 dark:text-slate-400">{text}</p>}
    </div>
  );
}
