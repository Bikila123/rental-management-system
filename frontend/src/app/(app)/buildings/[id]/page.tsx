import { Suspense } from "react";
import { PageLoader } from "@/components/ui/primitives";
import { BuildingDetail } from "@/modules/buildings/building-detail";

export default function Page({ params }: PageProps<"/buildings/[id]">) {
  return <Suspense fallback={<PageLoader />}>{params.then(({ id }) => <BuildingDetail id={id} />)}</Suspense>;
}
