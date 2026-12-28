import { Suspense } from "react";
import { GsocExplorer } from "@/components/gsoc-explorer";
import { Skeleton } from "@/components/ui/skeleton";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1600px] space-y-4 p-6">
          <Skeleton className="h-12 w-full rounded-xl" />
          <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
            <Skeleton className="h-96 w-full rounded-xl hidden lg:block" />
            <div className="space-y-4">
              <Skeleton className="h-24 w-full rounded-xl" />
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-44 w-full rounded-xl" />
                ))}
              </div>
            </div>
          </div>
        </div>
      }
    >
      <GsocExplorer />
    </Suspense>
  );
}
