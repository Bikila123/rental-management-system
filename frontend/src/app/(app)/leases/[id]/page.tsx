import { Suspense } from "react";
import { PageLoader } from "@/components/ui/primitives";
import { LeaseDetail } from "@/modules/leases/lease-detail";

export default function Page({ params }: PageProps<"/leases/[id]">) {
  return <Suspense fallback={<PageLoader />}>{params.then(({ id }) => <LeaseDetail id={id} />)}</Suspense>;
}
