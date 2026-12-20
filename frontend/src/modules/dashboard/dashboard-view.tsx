"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarClock, Wallet, Wrench } from "lucide-react";
import { Badge, Card, CardHeader, EmptyState, ErrorState, PageHeader, PageLoader } from "@/components/ui/primitives";
import { BUSINESS_CATEGORIES, PAYMENT_METHODS, ROOM_STATUSES, type RoomStatus } from "@/lib/constants";
import { daysUntil, formatDate, formatMoney, formatNumber } from "@/lib/format";
import { useDashboard } from "./api";
import { Legend, RankedBars, RevenueChart, SegmentedBar, TallSegmentedBar } from "./charts";

const STATUS_ORDER: RoomStatus[] = ["OCCUPIED", "RESERVED", "VACANT", "MAINTENANCE"];

function StatTile({ label, value, caption, href }: { label: string; value: string; caption?: string; href?: string }) {
  const body = (
    <Card className="h-full p-5 transition-colors hover:border-slate-300">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
      {caption && <p className="mt-1 text-xs text-slate-500">{caption}</p>}
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function DashboardView() {
  const { data, isLoading, error, refetch } = useDashboard();
  if (isLoading) return <PageLoader />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const { currency, rooms, finance } = data;
  const statusSegments = STATUS_ORDER.map((status) => ({
    label: ROOM_STATUSES[status].label,
    value: rooms[status.toLowerCase() as "occupied" | "reserved" | "vacant" | "maintenance"],
    color: ROOM_STATUSES[status].color,
  }));
  const collectionRate =
    finance.invoicedThisMonth > 0 ? Math.round((finance.collectedThisMonth / finance.invoicedThisMonth) * 100) : null;

  if (data.buildings === 0) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <Card>
          <EmptyState
            title="Add your first building"
            description="Create a building, add its numbered rooms floor by floor, then register your business tenants and their leases."
            action={
              <Link href="/buildings" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600">
                Go to buildings <ArrowRight className="size-4" />
              </Link>
            }
          />
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Dashboard" description={`Portfolio overview as of ${formatDate(data.asOf)}`} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-1 lg:row-span-2">
          <p className="text-sm text-slate-500">Occupancy</p>
          <p className="mt-1 text-5xl font-semibold tracking-tight text-slate-900">{formatNumber(rooms.occupancyRate, 1)}%</p>
          <p className="mt-1 text-sm text-slate-500">
            {rooms.occupied} of {rooms.total} rooms occupied across {data.buildings} building{data.buildings === 1 ? "" : "s"}
          </p>
          <div className="mt-6">
            <TallSegmentedBar segments={statusSegments} />
            <div className="mt-3">
              <Legend items={statusSegments.map(({ label, color }) => ({ label, color }))} />
            </div>
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 text-sm">
            <div>
              <dt className="text-slate-500">Active tenants</dt>
              <dd className="mt-0.5 font-semibold">{data.activeTenants}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Active leases</dt>
              <dd className="mt-0.5 font-semibold">{data.activeLeases}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Vacant rooms</dt>
              <dd className="mt-0.5 font-semibold">
                <Link href="/rooms?status=VACANT" className="hover:text-brand-600">
                  {rooms.vacant}
                </Link>
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Open maintenance</dt>
              <dd className="mt-0.5 font-semibold">
                <Link href="/maintenance" className="hover:text-brand-600">
                  {data.maintenance.open}
                </Link>
                {data.maintenance.urgent > 0 && (
                  <Badge tone="red" className="ml-2">
                    {data.maintenance.urgent} high priority
                  </Badge>
                )}
              </dd>
            </div>
          </dl>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
          <StatTile
            label="Monthly rent roll"
            value={formatMoney(data.monthlyRentRoll, currency)}
            caption="Rent + service charges on current leases"
          />
          <StatTile
            label="Collected this month"
            value={formatMoney(finance.collectedThisMonth, currency)}
            caption={
              collectionRate === null
                ? "No invoices issued yet this month"
                : `${collectionRate}% of ${formatMoney(finance.invoicedThisMonth, currency)} invoiced`
            }
            href="/payments"
          />
          <StatTile
            label="Outstanding balance"
            value={formatMoney(finance.outstandingAmount, currency)}
            caption={`${finance.outstandingCount} unpaid invoice${finance.outstandingCount === 1 ? "" : "s"}`}
            href="/invoices?status=OUTSTANDING"
          />
          <StatTile
            label="Overdue"
            value={formatMoney(finance.overdueAmount, currency)}
            caption={`${finance.overdueCount} invoice${finance.overdueCount === 1 ? "" : "s"} past due`}
            href="/invoices?status=OVERDUE"
          />
        </div>

        <Card className="lg:col-span-2">
          <CardHeader title="Invoiced vs collected" description="Last 6 months" />
          <div className="p-5">
            <RevenueChart data={data.revenueTrend} currency={currency} />
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Occupancy by building" />
          <div className="space-y-5 p-5">
            <Legend items={statusSegments.map(({ label, color }) => ({ label, color }))} />
            {data.occupancyByBuilding.map((building) => (
              <div key={building.buildingId}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                  <Link href={`/buildings/${building.buildingId}`} className="font-medium text-slate-900 hover:text-brand-600">
                    {building.name}
                  </Link>
                  <span className="text-slate-500">
                    {building.occupied}/{building.totalRooms} rooms ·{" "}
                    <span className="font-medium text-slate-900">{formatNumber(building.occupancyRate, 1)}%</span>
                  </span>
                </div>
                <SegmentedBar
                  label={building.name}
                  segments={STATUS_ORDER.map((status) => ({
                    label: ROOM_STATUSES[status].label,
                    value: building[status.toLowerCase() as "occupied" | "reserved" | "vacant" | "maintenance"],
                    color: ROOM_STATUSES[status].color,
                  }))}
                />
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Tenant mix" description="Businesses with a current lease, by category" />
          <div className="p-5">
            {data.tenantMix.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No active leases yet.</p>
            ) : (
              <RankedBars
                rows={data.tenantMix.map((row) => {
                  const { label, icon: Icon } = BUSINESS_CATEGORIES[row.category];
                  return {
                    key: row.category,
                    value: row.tenants,
                    ariaLabel: `${label}: ${row.tenants} tenants in ${row.rooms} rooms`,
                    label: (
                      <span className="flex items-center gap-2">
                        <Icon className="size-4 shrink-0 text-slate-400" aria-hidden />
                        {label}
                      </span>
                    ),
                    tooltip: (
                      <div className="space-y-0.5 text-slate-600">
                        <p className="font-medium text-slate-900">{label}</p>
                        <p>
                          {row.tenants} tenant{row.tenants === 1 ? "" : "s"} · {row.rooms} room{row.rooms === 1 ? "" : "s"}
                        </p>
                        <p>{formatMoney(row.monthlyRent, currency)} / month rent</p>
                      </div>
                    ),
                  };
                })}
              />
            )}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader
            title="Leases expiring soon"
            description="Next 60 days"
            action={<CalendarClock className="size-4 text-slate-400" aria-hidden />}
          />
          <ul className="divide-y divide-slate-100">
            {data.expiringLeases.length === 0 && <li className="px-5 py-6 text-center text-sm text-slate-500">Nothing expiring soon.</li>}
            {data.expiringLeases.map((lease) => {
              const days = daysUntil(lease.endDate);
              return (
                <li key={lease.id}>
                  <Link href={`/leases/${lease.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{lease.businessName}</p>
                      <p className="text-xs text-slate-500">
                        Room {lease.roomNumber} · {lease.buildingName}
                      </p>
                    </div>
                    <Badge tone={days <= 14 ? "red" : "amber"}>{days === 0 ? "Today" : `${days} days`}</Badge>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card>
          <CardHeader
            title="Overdue invoices"
            action={
              <Link href="/invoices?status=OVERDUE" className="text-xs font-medium text-brand-600 hover:text-brand-700">
                View all
              </Link>
            }
          />
          <ul className="divide-y divide-slate-100">
            {data.overdueInvoices.length === 0 && (
              <li className="px-5 py-6 text-center text-sm text-slate-500">No overdue invoices. 🎉</li>
            )}
            {data.overdueInvoices.map((invoice) => (
              <li key={invoice.id}>
                <Link href={`/invoices/${invoice.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{invoice.businessName}</p>
                    <p className="flex items-center gap-1 text-xs text-slate-500">
                      <AlertTriangle className="size-3 text-rose-500" aria-hidden />
                      {invoice.invoiceNumber} · due {formatDate(invoice.dueDate)}
                    </p>
                  </div>
                  <span className="text-sm font-medium tabular-nums text-slate-900">{formatMoney(invoice.balance, currency)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title="Recent payments" action={<Wallet className="size-4 text-slate-400" aria-hidden />} />
          <ul className="divide-y divide-slate-100">
            {data.recentPayments.length === 0 && <li className="px-5 py-6 text-center text-sm text-slate-500">No payments yet.</li>}
            {data.recentPayments.map((payment) => (
              <li key={payment.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{payment.businessName}</p>
                  <p className="text-xs text-slate-500">
                    {formatDate(payment.paidOn)} · {PAYMENT_METHODS[payment.method]}
                  </p>
                </div>
                <span className="text-sm font-medium tabular-nums text-emerald-700">+{formatMoney(payment.amount, currency)}</span>
              </li>
            ))}
          </ul>
          {data.maintenance.open > 0 && (
            <Link
              href="/maintenance"
              className="flex items-center gap-2 border-t border-slate-100 px-5 py-3 text-sm text-slate-600 hover:bg-slate-50"
            >
              <Wrench className="size-4 text-slate-400" aria-hidden />
              {data.maintenance.open} open maintenance request{data.maintenance.open === 1 ? "" : "s"}
              <ArrowRight className="ml-auto size-4" />
            </Link>
          )}
        </Card>
      </div>
    </>
  );
}
