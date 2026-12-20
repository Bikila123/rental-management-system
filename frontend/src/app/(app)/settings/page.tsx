import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoader } from "@/components/ui/primitives";
import { SettingsPage } from "@/modules/settings/settings-page";

export const metadata: Metadata = { title: "Settings" };

export default function Page({ searchParams }: PageProps<"/settings">) {
  return (
    <Suspense fallback={<PageLoader />}>
      {searchParams.then(({ tab }) => (
        <SettingsPage tab={typeof tab === "string" ? tab : undefined} />
      ))}
    </Suspense>
  );
}
