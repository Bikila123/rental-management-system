import { Badge } from "@/components/ui/primitives";
import { BUSINESS_CATEGORIES, ROOM_STATUSES, type BusinessCategory, type RoomStatus } from "@/lib/constants";

export function RoomStatusBadge({ status }: { status: RoomStatus }) {
  const config = ROOM_STATUSES[status];
  return (
    <Badge tone={config.tone}>
      <span className="size-1.5 rounded-full" style={{ backgroundColor: config.color }} aria-hidden />
      {config.label}
    </Badge>
  );
}

export function CategoryLabel({ category, className }: { category: BusinessCategory; className?: string }) {
  const { label, icon: Icon } = BUSINESS_CATEGORIES[category];
  return (
    <span className={`inline-flex items-center gap-1.5 ${className ?? ""}`}>
      <Icon className="size-3.5 shrink-0 text-slate-400" aria-hidden />
      {label}
    </span>
  );
}
