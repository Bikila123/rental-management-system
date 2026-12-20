import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/layout/logo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <Link href="/" className="inline-block">
            <Logo />
          </Link>
          <div className="mt-10">{children}</div>
        </div>
      </div>
      <div className="relative hidden overflow-hidden bg-slate-900 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(59,108,246,0.35),transparent_55%)]" />
        <div className="relative flex h-full flex-col justify-end p-12 text-white">
          <div className="mb-10 grid max-w-md grid-cols-4 gap-2" aria-hidden>
            {["G-1", "G-2", "G-3", "G-4", "101", "102", "103", "104", "201", "202", "203", "204"].map((room, index) => (
              <div
                key={room}
                className={
                  index % 5 === 3
                    ? "rounded-lg border border-dashed border-emerald-400/60 px-3 py-4 text-sm text-emerald-200"
                    : "rounded-lg border border-white/10 bg-white/10 px-3 py-4 text-sm"
                }
              >
                {room}
              </div>
            ))}
          </div>
          <h2 className="text-3xl font-semibold leading-tight">Every room, tenant and payment in your business center — in one place.</h2>
          <p className="mt-3 max-w-md text-slate-300">
            Track occupancy floor by floor, bill stores, cafes, gyms and salons automatically, and know who owes what.
          </p>
        </div>
      </div>
    </div>
  );
}
