import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoader } from "@/components/ui/primitives";
import type { RoomStatus } from "@/lib/constants";
import { RoomsPage } from "@/modules/rooms/rooms-page";

export const metadata: Metadata = { title: "Rooms" };

export default function Page({ searchParams }: PageProps<"/rooms">) {
  return (
    <Suspense fallback={<PageLoader />}>
      {searchParams.then(({ status }) => {
        const initialStatus = typeof status === "string" ? (status as RoomStatus) : undefined;
        return <RoomsPage key={initialStatus ?? "all"} initialStatus={initialStatus} />;
      })}
    </Suspense>
  );
}
