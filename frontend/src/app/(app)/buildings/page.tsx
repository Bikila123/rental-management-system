import type { Metadata } from "next";
import { BuildingsPage } from "@/modules/buildings/buildings-page";

export const metadata: Metadata = { title: "Buildings" };

export default function Page() {
  return <BuildingsPage />;
}
