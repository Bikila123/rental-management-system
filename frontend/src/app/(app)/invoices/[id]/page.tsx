import { Suspense } from "react";
import { PageLoader } from "@/components/ui/primitives";
import { InvoiceDetail } from "@/modules/invoices/invoice-detail";

export default function Page({ params }: PageProps<"/invoices/[id]">) {
  return <Suspense fallback={<PageLoader />}>{params.then(({ id }) => <InvoiceDetail id={id} />)}</Suspense>;
}
