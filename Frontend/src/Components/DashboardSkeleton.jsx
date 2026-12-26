function PulseBlock({ className = '' }) {
  return <div className={`animate-pulse rounded-md bg-[#ECEEEB] ${className}`} />;
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading product insights">
      {/* Unified Command Sheet Skeleton */}
      <section className="overflow-hidden rounded-xl border border-[#E4E7E4] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#ECEEEB] px-5 py-4 sm:px-6">
          <div className="space-y-2">
            <PulseBlock className="h-7 w-64 sm:w-80" />
            <PulseBlock className="h-4 w-44" />
          </div>
          <PulseBlock className="h-9 w-56 rounded-lg" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEEEB] bg-[#FAFBF9] px-5 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <PulseBlock className="h-4 w-16" />
            <PulseBlock className="h-6 w-20 rounded-md" />
            <PulseBlock className="h-4 w-36" />
          </div>
          <PulseBlock className="h-9 w-40 rounded-lg" />
        </div>

        <div className="grid grid-cols-1 divide-y divide-[#ECEEEB] border-b border-[#ECEEEB] px-5 py-4 sm:px-6 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          <div className="space-y-2 pb-4 lg:col-span-5 lg:pb-0 lg:pr-6">
            <PulseBlock className="h-5 w-36" />
            <PulseBlock className="h-4 w-full" />
            <PulseBlock className="h-4 w-4/5" />
          </div>
          <div className="space-y-2 py-4 lg:col-span-3 lg:px-5 lg:py-0">
            <PulseBlock className="h-4 w-28" />
            <PulseBlock className="h-5 w-32" />
            <PulseBlock className="h-4 w-3/4" />
          </div>
          <div className="space-y-2 pt-4 lg:col-span-4 lg:pl-5 lg:pt-0">
            <PulseBlock className="h-4 w-36" />
            <PulseBlock className="h-5 w-40" />
            <PulseBlock className="h-4 w-3/4" />
          </div>
        </div>

        <div className="grid grid-cols-2 divide-y divide-[#ECEEEB] border-b border-[#ECEEEB] sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
          {[0, 1, 2, 3, 4].map((idx) => (
            <div key={idx} className="space-y-2 px-5 py-4">
              <PulseBlock className="h-4 w-24" />
              <PulseBlock className="h-7 w-20" />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAFBF9] px-5 py-3 sm:px-6">
          <PulseBlock className="h-4 w-24" />
          <div className="flex flex-wrap gap-2">
            <PulseBlock className="h-8 w-24 rounded-lg" />
            <PulseBlock className="h-8 w-24 rounded-lg" />
            <PulseBlock className="h-8 w-32 rounded-lg" />
          </div>
        </div>
      </section>

      {/* Row 1 Visual Triad Skeleton */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-12">
        <div className="rounded-xl border border-[#E4E7E4] bg-white p-5 sm:p-6 lg:col-span-1 xl:col-span-4">
          <PulseBlock className="h-5 w-44" />
          <PulseBlock className="mt-2 h-3.5 w-56" />
          <div className="mt-6 space-y-3.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <PulseBlock key={i} className="h-4 w-full" />
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#E4E7E4] bg-white p-5 sm:p-6 lg:col-span-1 xl:col-span-4">
          <PulseBlock className="h-5 w-44" />
          <PulseBlock className="mt-2 h-3.5 w-56" />
          <div className="mt-6 flex items-center gap-5">
            <PulseBlock className="h-32 w-32 shrink-0 rounded-full" />
            <div className="flex-1 space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <PulseBlock key={i} className="h-4 w-full" />
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#E4E7E4] bg-white p-5 sm:p-6 lg:col-span-2 xl:col-span-4">
          <PulseBlock className="h-5 w-44" />
          <PulseBlock className="mt-2 h-3.5 w-52" />
          <div className="mt-6 flex h-40 items-end gap-2.5">
            {[45, 70, 55, 90, 65, 80, 50, 75].map((h, i) => (
              <div
                key={i}
                className="animate-pulse flex-1 rounded-t bg-[#ECEEEB]"
                style={{ height: `${h}%` }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Row 2 Topic Breakdown Skeleton */}
      <section className="rounded-xl border border-[#E4E7E4] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEEEB] pb-4">
          <div className="space-y-2">
            <PulseBlock className="h-5 w-56" />
            <PulseBlock className="h-3.5 w-64" />
          </div>
          <PulseBlock className="h-8 w-52 rounded-lg" />
        </div>
        <div className="mt-3 grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="space-y-2.5 border-b border-[#ECEEEB] py-3">
              <div className="flex items-center justify-between">
                <PulseBlock className="h-4 w-32" />
                <PulseBlock className="h-4 w-36" />
              </div>
              <PulseBlock className="h-2 w-full rounded-full" />
              <PulseBlock className="h-3.5 w-4/5" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ReviewsSkeleton() {
  return (
    <div className="divide-y divide-[#ECEEEB]" aria-busy="true" aria-label="Loading reviews">
      {[0, 1, 2, 3, 4].map((idx) => (
        <div key={idx} className="space-y-3 py-5 first:pt-0 last:pb-0">
          <div className="flex items-center gap-3">
            <PulseBlock className="h-5 w-12" />
            <PulseBlock className="h-4 w-16" />
            <PulseBlock className="h-4 w-24" />
            <PulseBlock className="h-5 w-20 rounded-md" />
          </div>
          <PulseBlock className="h-4 w-full" />
          <PulseBlock className="h-4 w-5/6" />
          <div className="flex gap-2 pt-1">
            <PulseBlock className="h-6 w-32 rounded-md" />
            <PulseBlock className="h-6 w-28 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ProductsListSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading tracked products">
      {[0, 1, 2].map((idx) => (
        <section key={idx} className="rounded-xl border border-[#E4E7E4] bg-white p-5">
          <div className="flex items-center justify-between gap-4 border-b border-[#ECEEEB] pb-4">
            <div className="space-y-2">
              <PulseBlock className="h-5 w-56" />
              <PulseBlock className="h-4 w-40" />
            </div>
            <PulseBlock className="h-9 w-28 rounded-lg" />
          </div>
          <div className="flex items-center justify-between gap-4 pt-4">
            <div className="space-y-2">
              <PulseBlock className="h-4 w-44" />
              <PulseBlock className="h-4 w-64" />
            </div>
            <PulseBlock className="h-9 w-36 rounded-lg" />
          </div>
        </section>
      ))}
    </div>
  );
}
