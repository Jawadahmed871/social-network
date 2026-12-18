import { useSocket } from "../context/SocketContext";

const config = {
  connected: { label: "Connected", dot: "bg-emerald-500" },
  connecting: { label: "Connecting", dot: "bg-amber-400" },
  reconnecting: { label: "Reconnecting", dot: "bg-amber-400 animate-pulse" },
  disconnected: { label: "Offline", dot: "bg-slate-400" },
} as const;

export default function ConnectionStatus() {
  const { status } = useSocket();
  const c = config[status];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-white/10 dark:text-slate-300" role="status" aria-label={`Live connection: ${c.label}`}>
      <span className={`h-2 w-2 rounded-full ${c.dot}`} /> <span className="hidden sm:inline">{c.label}</span>
    </span>
  );
}
