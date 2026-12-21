"use client";

export default function PageLoadingSkeleton() {
  return (
    <section
      className="tab-panel p-3.5 sm:p-6 lg:p-8 space-y-4 sm:space-y-5 max-w-[1600px] mx-auto w-full min-w-0"
      aria-label="Loading page"
      aria-busy="true"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-5 w-44 rounded bg-slate-200 animate-pulse" />
          <div className="h-3 w-64 max-w-[70vw] rounded bg-slate-100 animate-pulse" />
        </div>
        <div className="hidden sm:block h-9 w-28 rounded-lg bg-slate-200 animate-pulse" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-24 rounded-xl border border-[#E2E8F0] bg-white p-4"
          >
            <div className="h-3 w-24 rounded bg-slate-100 animate-pulse" />
            <div className="mt-4 h-6 w-20 rounded bg-slate-200 animate-pulse" />
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-4 pb-4">
          <div className="h-4 w-36 rounded bg-slate-200 animate-pulse" />
          <div className="h-8 w-24 rounded-lg bg-slate-100 animate-pulse" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="flex items-center gap-3 border-t border-slate-100 pt-3"
            >
              <div className="h-8 w-8 shrink-0 rounded-full bg-slate-100 animate-pulse" />
              <div className="h-3 flex-1 rounded bg-slate-100 animate-pulse" />
              <div className="hidden sm:block h-3 w-28 rounded bg-slate-100 animate-pulse" />
              <div className="h-3 w-16 rounded bg-slate-100 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
