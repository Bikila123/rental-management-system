"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { CHART_COLORS } from "@/lib/constants";
import { formatMoney, formatMoneyCompact, formatMonth } from "@/lib/format";

/* ---------- shared tooltip ------------------------------------------------ */

interface TooltipState {
  x: number;
  y: number;
  content: ReactNode;
}

function useTooltip() {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const show = (event: MouseEvent<HTMLElement>, content: ReactNode) => {
    const box = event.currentTarget.closest("[data-chart]")!.getBoundingClientRect();
    setTooltip({ x: event.clientX - box.left, y: event.clientY - box.top, content });
  };
  const node = tooltip ? (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+12px)] whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg"
      style={{ left: tooltip.x, top: tooltip.y }}
    >
      {tooltip.content}
    </div>
  ) : null;
  return { show, hide: () => setTooltip(null), node };
}

function Swatch({ color, shape = "square" }: { color: string; shape?: "square" | "dot" }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-2.5 shrink-0", shape === "dot" ? "rounded-full" : "rounded-[3px]")}
      style={{ backgroundColor: color }}
    />
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#666666]">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <Swatch color={item.color} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

function niceStep(max: number, ticks = 4): number {
  if (max <= 0) return 1;
  const raw = max / ticks;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  return nice * magnitude;
}

/* ---------- revenue: invoiced vs collected per month ----------------------- */

const REVENUE_SERIES = [
  { key: "invoiced", label: "Invoiced", color: CHART_COLORS.slot1 },
  { key: "collected", label: "Collected", color: CHART_COLORS.slot2 },
] as const;

export function RevenueChart({
  data,
  currency,
}: {
  data: { month: string; invoiced: number; collected: number }[];
  currency: string;
}) {
  const [showTable, setShowTable] = useState(false);
  const tooltip = useTooltip();
  const max = Math.max(...data.flatMap((row) => [row.invoiced, row.collected]), 0);
  const step = niceStep(max);
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step);
  const PLOT_HEIGHT = 180;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <Legend items={REVENUE_SERIES.map(({ label, color }) => ({ label, color }))} />
        <button
          type="button"
          onClick={() => setShowTable((value) => !value)}
          className="rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          aria-pressed={showTable}
        >
          {showTable ? "Show chart" : "Show table"}
        </button>
      </div>

      {showTable ? (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-500">
              <th className="py-1.5 font-medium">Month</th>
              <th className="py-1.5 text-right font-medium">Invoiced</th>
              <th className="py-1.5 text-right font-medium">Collected</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {data.map((row) => (
              <tr key={row.month} className="border-t border-slate-100">
                <td className="py-1.5">{formatMonth(row.month, "long")}</td>
                <td className="py-1.5 text-right">{formatMoney(row.invoiced, currency)}</td>
                <td className="py-1.5 text-right">{formatMoney(row.collected, currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div data-chart className="relative flex" onMouseLeave={tooltip.hide}>
          {/* y-axis ticks */}
          <div className="relative w-14 shrink-0" style={{ height: PLOT_HEIGHT }} aria-hidden>
            {ticks.map((tick) => (
              <span
                key={tick}
                className="absolute right-2 -translate-y-1/2 text-[11px] tabular-nums text-[#666666]"
                style={{ bottom: `${(tick / top) * 100}%`, transform: "translateY(50%)" }}
              >
                {formatMoneyCompact(tick, currency)}
              </span>
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <div className="relative" style={{ height: PLOT_HEIGHT }}>
              {ticks.map((tick) => (
                <div
                  key={tick}
                  aria-hidden
                  className="absolute inset-x-0 h-px"
                  style={{ bottom: `${(tick / top) * 100}%`, backgroundColor: tick === 0 ? CHART_COLORS.axis : CHART_COLORS.grid }}
                />
              ))}
              <div className="absolute inset-0 flex items-end">
                {data.map((row) => (
                  <div
                    key={row.month}
                    tabIndex={0}
                    aria-label={`${formatMonth(row.month, "long")}: invoiced ${formatMoney(row.invoiced, currency)}, collected ${formatMoney(row.collected, currency)}`}
                    className="group flex h-full flex-1 items-end justify-center gap-0.5 rounded-md outline-none hover:bg-slate-50 focus-visible:bg-slate-50"
                    onMouseMove={(event) =>
                      tooltip.show(
                        event,
                        <div className="space-y-1">
                          <p className="font-medium text-slate-900">{formatMonth(row.month, "long")}</p>
                          {REVENUE_SERIES.map((series) => (
                            <p key={series.key} className="flex items-center gap-2 text-slate-600">
                              <Swatch color={series.color} />
                              {series.label}
                              <span className="ml-auto pl-3 font-medium tabular-nums text-slate-900">
                                {formatMoney(row[series.key], currency)}
                              </span>
                            </p>
                          ))}
                        </div>,
                      )
                    }
                  >
                    {REVENUE_SERIES.map((series) => (
                      <div
                        key={series.key}
                        className="w-full max-w-6 rounded-t"
                        style={{
                          height: `${(row[series.key] / top) * 100}%`,
                          minHeight: row[series.key] > 0 ? 2 : 0,
                          backgroundColor: series.color,
                        }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-2 flex" aria-hidden>
              {data.map((row) => (
                <span key={row.month} className="flex-1 text-center text-[11px] text-[#666666]">
                  {formatMonth(row.month)}
                </span>
              ))}
            </div>
          </div>
          {tooltip.node}
        </div>
      )}
    </div>
  );
}

/* ---------- segmented status bar (one whole split into parts) --------------- */

export interface Segment {
  label: string;
  value: number;
  color: string;
}

/** Thin 8px segmented bar with 2px surface gaps; hover a part for its numbers. */
export function SegmentedBar({ segments, label }: { segments: Segment[]; label: string }) {
  const tooltip = useTooltip();
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const visible = segments.filter((segment) => segment.value > 0);
  if (total === 0) return <div className="h-2 rounded-full bg-slate-100" aria-label={`${label}: no rooms`} />;
  return (
    <div
      data-chart
      className="relative flex h-2 gap-0.5"
      role="img"
      aria-label={`${label}: ${visible.map((segment) => `${segment.label} ${segment.value}`).join(", ")}`}
      onMouseLeave={tooltip.hide}
    >
      {visible.map((segment) => (
        <div
          key={segment.label}
          className="h-full first:rounded-l-full last:rounded-r-full"
          style={{ flexGrow: segment.value, backgroundColor: segment.color }}
          onMouseMove={(event) =>
            tooltip.show(
              event,
              <span className="flex items-center gap-2 text-slate-700">
                <Swatch color={segment.color} />
                {segment.label}
                <span className="font-medium tabular-nums text-slate-900">
                  {segment.value} ({Math.round((segment.value / total) * 100)}%)
                </span>
              </span>,
            )
          }
        />
      ))}
      {tooltip.node}
    </div>
  );
}

/** Tall segmented bar for the headline room-status split, counts printed inside when they fit. */
export function TallSegmentedBar({ segments }: { segments: Segment[] }) {
  const tooltip = useTooltip();
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  if (total === 0) return <div className="h-7 rounded bg-slate-100" />;
  return (
    <div data-chart className="relative flex h-7 gap-0.5" onMouseLeave={tooltip.hide}>
      {segments
        .filter((segment) => segment.value > 0)
        .map((segment) => {
          const share = segment.value / total;
          return (
            <div
              key={segment.label}
              tabIndex={0}
              aria-label={`${segment.label}: ${segment.value} rooms (${Math.round(share * 100)}%)`}
              className="flex h-full items-center overflow-visible rounded px-2 outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              style={{ flexGrow: segment.value, flexBasis: 0, backgroundColor: segment.color }}
              onMouseMove={(event) =>
                tooltip.show(
                  event,
                  <span className="flex items-center gap-2 text-slate-700">
                    <Swatch color={segment.color} />
                    {segment.label}
                    <span className="font-medium tabular-nums text-slate-900">
                      {segment.value} rooms ({Math.round(share * 100)}%)
                    </span>
                  </span>,
                )
              }
            >
              {share >= 0.08 && <span className="text-xs font-semibold text-white">{segment.value}</span>}
            </div>
          );
        })}
      {tooltip.node}
    </div>
  );
}

/* ---------- ranked horizontal bars (single series) ------------------------- */

export function RankedBars({
  rows,
}: {
  rows: { key: string; label: ReactNode; value: number; tooltip: ReactNode; ariaLabel: string }[];
}) {
  const tooltip = useTooltip();
  const max = Math.max(...rows.map((row) => row.value), 1);
  return (
    <div data-chart className="relative space-y-2.5" onMouseLeave={tooltip.hide}>
      {rows.map((row) => (
        <div
          key={row.key}
          tabIndex={0}
          aria-label={row.ariaLabel}
          className="flex items-center gap-3 rounded-md outline-none focus-visible:bg-slate-50"
          onMouseMove={(event) => tooltip.show(event, row.tooltip)}
        >
          <div className="w-40 shrink-0 truncate text-sm text-slate-700">{row.label}</div>
          <div className="flex flex-1 items-center gap-2">
            <div
              className="h-2.5 rounded-r"
              style={{ width: `${(row.value / max) * 85}%`, minWidth: 2, backgroundColor: CHART_COLORS.slot1 }}
            />
            <span className="text-xs font-medium tabular-nums text-slate-700">{row.value}</span>
          </div>
        </div>
      ))}
      {tooltip.node}
    </div>
  );
}
