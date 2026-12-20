import { Suspense } from "react";
import { PageLoader } from "@/components/ui/primitives";
import { RoomDetail } from "@/modules/rooms/room-detail";

export default function Page({ params }: PageProps<"/rooms/[id]">) {
  return <Suspense fallback={<PageLoader />}>{params.then(({ id }) => <RoomDetail id={id} />)}</Suspense>;
}
