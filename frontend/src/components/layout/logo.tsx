import { Building2 } from "lucide-react";
import { cn } from "@/lib/cn";

export function Logo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <span className="inline-flex size-8 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
        <Building2 className="size-4.5" aria-hidden />
      </span>
      <span className={inverted ? "text-white" : "text-slate-900"}>RentalHub</span>
    </span>
  );
}
