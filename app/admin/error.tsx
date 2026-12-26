"use client";

import { useEffect } from "react";

export default function AdminError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Could not load the Admin Panel:", error);
  }, [error]);

  return (
    <main className="admin-panel grid min-h-[50vh] place-items-center px-4 py-10">
      <section
        role="alert"
        className="w-full max-w-lg rounded-2xl border border-red-400/20 bg-gradient-to-br from-red-400/[0.07] via-white/[0.025] to-transparent p-7 text-center shadow-[0_24px_70px_rgba(0,0,0,0.35)]"
      >
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-orange-300">
          Core Strike · Control center
        </p>
        <h1 className="mt-3 text-2xl font-bold">Admin data unavailable</h1>
        <p className="mt-3 text-sm leading-6 text-foreground/55">
          We could not load this Admin page. Check your connection and try
          again.
        </p>
        <button
          type="button"
          onClick={retry}
          className="mt-5 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
        >
          Try again
        </button>
      </section>
    </main>
  );
}
