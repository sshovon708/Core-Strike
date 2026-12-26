import { AdminPageHeading } from "@/components/admin-workspace-ui";

export default function WalletAnalyticsLoading() {
  return (
    <div className="mx-auto max-w-6xl" aria-busy="true">
      <AdminPageHeading title="Wallet Analytics" />
      <p className="mt-2 pl-4 text-sm text-foreground/50">
        Monitor wallet performance, transactions, deposits, and withdrawals.
      </p>
      <p className="sr-only" role="status">Loading wallet analytics</p>
      <div className="mt-6 animate-pulse space-y-8 motion-reduce:animate-none">
        <div className="h-16 rounded-2xl border border-white/[0.08] bg-white/[0.025]" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="h-28 rounded-2xl border border-white/[0.08] bg-white/[0.025]" />
          ))}
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-64 rounded-2xl border border-white/[0.08] bg-white/[0.025]" />
          ))}
        </div>
      </div>
    </div>
  );
}
