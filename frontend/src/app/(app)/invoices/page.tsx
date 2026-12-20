import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoader } from "@/components/ui/primitives";
import type { InvoiceFilter } from "@/modules/invoices/api";
import { InvoicesPage } from "@/modules/invoices/invoices-page";

export const metadata: Metadata = { title: "Invoices" };

export default function Page({ searchParams }: PageProps<"/invoices">) {
  return (
    <Suspense fallback={<PageLoader />}>
      {searchParams.then(({ status, tenantId }) => {
        const initialStatus = typeof status === "string" ? (status as InvoiceFilter) : undefined;
        const initialTenantId = typeof tenantId === "string" ? tenantId : undefined;
        return (
          <InvoicesPage
            key={`${initialStatus ?? ""}:${initialTenantId ?? ""}`}
            initialStatus={initialStatus}
            initialTenantId={initialTenantId}
          />
        );
      })}
    </Suspense>
  );
}
