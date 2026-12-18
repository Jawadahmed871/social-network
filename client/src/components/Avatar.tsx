import type { UserSummary } from "../types";

interface Props {
  user: Pick<UserSummary, "id" | "display_name" | "avatar_url">;
  size?: number;
  online?: boolean;
}

export default function Avatar({ user, size = 40, online }: Props) {
  const initials = user.display_name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  const hue = (user.id * 67) % 360;
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      {user.avatar_url ? (
        <img src={user.avatar_url} alt="" className="h-full w-full rounded-full object-cover" />
      ) : (
        <span
          className="flex h-full w-full items-center justify-center rounded-full font-semibold text-white"
          style={{ background: `linear-gradient(135deg, hsl(${hue} 70% 55%), hsl(${(hue + 50) % 360} 70% 42%))`, fontSize: size * 0.38 }}
          aria-hidden="true"
        >
          {initials}
        </span>
      )}
      {online && (
        <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-slate-900" title="Online">
          <span className="sr-only">Online</span>
        </span>
      )}
    </span>
  );
}
