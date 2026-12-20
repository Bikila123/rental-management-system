import type { Metadata } from "next";
import { LeasesPage } from "@/modules/leases/leases-page";

export const metadata: Metadata = { title: "Leases" };

export default function Page() {
  return <LeasesPage />;
}
