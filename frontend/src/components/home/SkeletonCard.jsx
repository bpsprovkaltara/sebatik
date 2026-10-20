import { Skeleton } from "../ui/skeleton";

export function SkeletonCard({ lines = 3, height }) {
  return (
    <div
      className="home-skeleton-card"
      aria-hidden="true"
      style={height ? { height } : undefined}
    >
      <Skeleton className="h-[38px] w-[38px] rounded-xl" />
      <Skeleton className="h-[11px] w-[52%]" />
      <Skeleton className="h-[30px] w-[38%]" />
      {Array.from({ length: Math.max(0, lines - 2) }, (_, i) => (
        <Skeleton
          className={`h-[9px] ${i % 2 ? "w-[64%]" : "w-[78%]"}`}
          key={i}
        />
      ))}
    </div>
  );
}
