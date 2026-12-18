export function PostSkeleton() {
  return (
    <div className="card animate-pulse p-4" aria-hidden="true">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-full bg-slate-200 dark:bg-white/10" />
        <div className="space-y-2">
          <div className="h-3 w-32 rounded bg-slate-200 dark:bg-white/10" />
          <div className="h-3 w-20 rounded bg-slate-200 dark:bg-white/10" />
        </div>
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-3 w-full rounded bg-slate-200 dark:bg-white/10" />
        <div className="h-3 w-2/3 rounded bg-slate-200 dark:bg-white/10" />
      </div>
    </div>
  );
}

export const FeedSkeleton = () => (
  <div className="space-y-4" role="status" aria-label="Loading posts">
    <PostSkeleton /><PostSkeleton /><PostSkeleton />
  </div>
);
