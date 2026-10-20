import { Inbox } from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "./empty";

export function EmptyState({
  icon: Icon = Inbox,
  title,
  desc,
  compact = false,
}) {
  return (
    <Empty className={compact ? "min-h-40 gap-3 p-4" : "min-h-52 gap-4"}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon size={compact ? 20 : 26} />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        {desc && <EmptyDescription>{desc}</EmptyDescription>}
      </EmptyHeader>
    </Empty>
  );
}

export function ChartSkeleton({ height = 280 }) {
  return (
    <div className="chart-skeleton" style={{ height }} aria-hidden="true">
      {[38, 62, 46, 78, 55, 88, 70].map((h, i) => (
        <span key={i} style={{ "--h": `${h}%`, "--i": i }} />
      ))}
    </div>
  );
}
