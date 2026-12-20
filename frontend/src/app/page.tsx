import Link from "next/link";
import { ArrowRight, BarChart3, CalendarClock, Check, DoorOpen, Receipt, Users, Wrench } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { Logo } from "@/components/layout/logo";

const FEATURES = [
  {
    icon: DoorOpen,
    title: "Floor-by-floor room map",
    text: "Every numbered room in every building, colored by status: occupied, reserved, vacant or under maintenance.",
  },
  {
    icon: Users,
    title: "Business tenants",
    text: "Stores, cafes, barbershops, gyms, decor shops and offices with contacts, licenses and balances.",
  },
  {
    icon: CalendarClock,
    title: "Leases that run themselves",
    text: "Monthly, quarterly, semi-annual or yearly billing cycles, service charges, deposits and expiry alerts.",
  },
  {
    icon: Receipt,
    title: "One-click invoicing",
    text: "Generate the month's rent invoices for every active lease, with tax, and record cash, bank or mobile payments.",
  },
  {
    icon: BarChart3,
    title: "Live dashboard",
    text: "Occupancy, rent roll, collections and overdue balances across all of your buildings at a glance.",
  },
  {
    icon: Wrench,
    title: "Maintenance tracking",
    text: "Log plumbing, electrical or elevator issues per room and follow them through to resolution.",
  },
];

const PLANS = [
  { name: "Starter", price: "Free", limits: ["1 building", "Up to 60 rooms", "3 team members"] },
  { name: "Professional", price: "$49/mo", limits: ["5 buildings", "Up to 500 rooms", "15 team members"], featured: true },
  { name: "Enterprise", price: "$199/mo", limits: ["Unlimited buildings", "Unlimited rooms", "Unlimited team"] },
];

export default function LandingPage() {
  return (
    <div className="bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <LinkButton href="/login" variant="ghost">
            Sign in
          </LinkButton>
          <LinkButton href="/register">Get started</LinkButton>
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-20 pt-14 text-center sm:pt-20">
        <p className="mx-auto inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 ring-1 ring-brand-600/20">
          Rental management for business centers
        </p>
        <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
          Run your business center&apos;s rooms, tenants and rent from one dashboard
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
          RentalHub keeps track of every numbered room in your buildings and the shops, cafes, barbershops, gyms and
          offices renting them — from lease to invoice to payment.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <LinkButton href="/register" icon={<ArrowRight className="size-4" />}>
            Start free
          </LinkButton>
          <LinkButton href="/login" variant="secondary">
            View demo
          </LinkButton>
        </div>
      </section>

      <section className="border-t border-slate-100 bg-slate-50 py-20">
        <div className="mx-auto grid max-w-6xl gap-6 px-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className="inline-flex size-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                <Icon className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 font-semibold text-slate-900">{title}</h3>
              <p className="mt-1.5 text-sm text-slate-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="text-center text-3xl font-semibold tracking-tight">Simple plans that grow with you</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={
                plan.featured
                  ? "rounded-2xl border-2 border-brand-600 bg-white p-6 shadow-lg"
                  : "rounded-2xl border border-slate-200 bg-white p-6"
              }
            >
              <h3 className="font-semibold">{plan.name}</h3>
              <p className="mt-2 text-3xl font-semibold">{plan.price}</p>
              <ul className="mt-5 space-y-2 text-sm text-slate-600">
                {plan.limits.map((limit) => (
                  <li key={limit} className="flex items-center gap-2">
                    <Check className="size-4 text-emerald-600" aria-hidden /> {limit}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-100 py-8 text-center text-sm text-slate-500">
        <Link href="/login" className="hover:text-slate-700">
          Sign in
        </Link>{" "}
        · RentalHub
      </footer>
    </div>
  );
}
