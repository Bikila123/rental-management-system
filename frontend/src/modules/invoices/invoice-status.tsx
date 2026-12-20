import { Badge } from "@/components/ui/primitives";
import { INVOICE_STATUSES, type InvoiceStatus } from "@/lib/constants";

export function InvoiceStatusBadge({ status, isOverdue }: { status: InvoiceStatus; isOverdue?: boolean }) {
  const config = isOverdue ? INVOICE_STATUSES.OVERDUE : INVOICE_STATUSES[status];
  return (
    <span className="inline-flex gap-1">
      <Badge tone={config.tone}>{config.label}</Badge>
      {isOverdue && status === "PARTIALLY_PAID" && <Badge tone="amber">Partly paid</Badge>}
    </span>
  );
}
