import { Suspense } from "react";
import { PageLoader } from "@/components/ui/primitives";
import { TenantDetail } from "@/modules/tenants/tenant-detail";

export default function Page({ params }: PageProps<"/tenants/[id]">) {
  return <Suspense fallback={<PageLoader />}>{params.then(({ id }) => <TenantDetail id={id} />)}</Suspense>;
}
