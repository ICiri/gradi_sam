/**
 * Skeleton for the listing only, which is why it lives in the (lista) route
 * group instead of directly under /oprema.
 *
 * A loading.tsx at the /oprema level would create a Suspense boundary above
 * /oprema/[slug] too, and React then contains the notFound() thrown by the
 * detail page inside that boundary. Next only turns notFound() into a real 404
 * status when the error escapes the whole render ("if a bailout made it to this
 * point, it means it wasn't wrapped inside a suspense boundary", app-render),
 * so such a boundary would silently downgrade unknown slugs to a soft 404 with
 * HTTP 200. Keep loading.tsx files out of /oprema and /oprema/[slug].
 */
export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-7xl animate-pulse px-4 py-10 lg:py-14">
      <div className="h-8 w-64 rounded-lg bg-neutral-200" />
      <div className="mt-3 h-4 w-40 rounded bg-neutral-200" />
      <div className="mt-6 h-40 rounded-2xl bg-white shadow-sm ring-1 ring-black/5" />

      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5"
          >
            <div className="aspect-4/3 bg-neutral-200" />
            <div className="space-y-3 p-5">
              <div className="h-4 w-3/4 rounded bg-neutral-200" />
              <div className="h-3 w-1/2 rounded bg-neutral-200" />
              <div className="h-6 w-1/3 rounded bg-neutral-200" />
              <div className="grid grid-cols-2 gap-2">
                <div className="h-10 rounded-xl bg-neutral-200" />
                <div className="h-10 rounded-xl bg-neutral-200" />
              </div>
            </div>
          </div>
        ))}
      </div>
      <span className="sr-only">Učitavanje opreme...</span>
    </div>
  );
}
