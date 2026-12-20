import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-sm font-semibold text-brand-600">404</p>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">This page doesn&apos;t exist</h1>
      <p className="max-w-sm text-sm text-slate-500">The room, tenant or page you&apos;re looking for may have been moved or removed.</p>
      <Link href="/dashboard" className={buttonClass("primary")}>
        Back to dashboard
      </Link>
    </main>
  );
}
