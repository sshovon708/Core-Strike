import Link from "next/link";
import WalletRequestCancelButton from "@/components/wallet-request-cancel-button";

export type WalletRequestRecord = {
  id: string;
  request_type: "deposit" | "withdrawal";
  amount: number | string;
  payment_method: string;
  account_number: string;
  transaction_reference: string | null;
  status: "pending" | "approved" | "processing" | "completed" | "rejected" | "cancelled";
  admin_note: string | null;
  created_at: string;
  payout_reference: string | null;
  payout_channel: string | null;
  legacy_payout_status: string | null;
};

export type WalletTransactionRecord = {
  id: string;
  transaction_type: string;
  amount: number | string;
  balance_after: number | string;
  description: string;
  created_at: string;
};

export function formatWalletAmount(amount: number) {
  return `৳${amount.toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;
}

export function formatWalletDate(value: string) {
  return new Date(value).toLocaleString("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  });
}

export function WalletRequestsList({
  requests,
}: {
  requests: WalletRequestRecord[];
}) {
  return (
    <div className="divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/[0.1] bg-gradient-to-br from-white/[0.045] via-zinc-950/90 to-orange-950/[0.045] shadow-lg shadow-black/20">
      {requests.map((request) => (
        <article
          key={request.id}
          className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span
              className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                request.request_type === "deposit"
                  ? "bg-emerald-400/[0.08] text-emerald-200"
                  : "bg-orange-400/[0.08] text-orange-200"
              }`}
            >
              {request.request_type === "deposit" ? <DepositIcon /> : <WithdrawIcon />}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-foreground">
                  {request.request_type === "deposit" ? "Deposit" : "Withdrawal"}
                </h3>
                <span className="rounded-full border border-white/[0.08] bg-white/[0.025] px-2.5 py-0.5 text-[10px] font-medium text-foreground/70">
                  {request.payment_method}
                </span>
                <StatusBadge
                  status={request.legacy_payout_status === "unverified"
                    ? "payout unverified"
                    : request.status}
                />
              </div>
              <p className="mt-1 break-words text-xs text-foreground/60">
                {request.account_number}
                {request.transaction_reference
                  ? ` · Trx ID: ${request.transaction_reference}`
                  : ""}
              </p>
              <p className="mt-1 text-[11px] text-foreground/50">
                {formatWalletDate(request.created_at)}
              </p>
              {request.admin_note && (
                <p className="mt-2 rounded-lg border border-white/[0.07] bg-white/[0.025] px-3 py-2 text-xs leading-5 text-foreground/70">
                  Admin note: {request.admin_note}
                </p>
              )}
              {request.payout_reference && (
                <p className="mt-2 text-xs text-foreground/65">
                  Payout proof: {request.payout_channel ?? "Channel unavailable"} · {request.payout_reference}
                </p>
              )}
              {request.request_type === "withdrawal" && request.status === "pending" && (
                <WalletRequestCancelButton requestId={request.id} />
              )}
              {request.request_type === "deposit" && request.status === "rejected" && (
                <p className="mt-2 text-xs leading-5 text-red-200/80">
                  This transaction ID cannot be submitted again.{" "}
                  <Link
                    href="/contact-us"
                    className="font-semibold text-orange-300 underline underline-offset-2 hover:text-orange-200"
                  >
                    Contact Us for help
                  </Link>
                  .
                </p>
              )}
            </div>
          </div>
          <p className="shrink-0 pl-12 text-base font-bold tabular-nums text-foreground sm:pl-0 sm:text-right">
            {formatWalletAmount(Number(request.amount))}
          </p>
        </article>
      ))}
    </div>
  );
}

export function WalletTransactionsList({
  transactions,
}: {
  transactions: WalletTransactionRecord[];
}) {
  return (
    <div className="divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/[0.1] bg-gradient-to-br from-white/[0.045] via-zinc-950/90 to-orange-950/[0.045] shadow-lg shadow-black/20">
      {transactions.map((transaction) => {
        const isCredit = [
          "admin_credit",
          "deposit",
          "withdrawal_refund",
          "tournament_refund",
        ].includes(transaction.transaction_type);
        const isWalletDeduction =
          transaction.transaction_type === "tournament_entry_fee";

        return (
          <article
            key={transaction.id}
            className="flex items-center justify-between gap-4 px-4 py-4 sm:px-5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-bold ${
                  isWalletDeduction
                    ? "bg-red-400/[0.08] text-red-200"
                    : isCredit
                      ? "bg-emerald-400/[0.08] text-emerald-200"
                      : "bg-white/[0.05] text-foreground/60"
                }`}
              >
                {isCredit ? "+" : "−"}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {transaction.description}
                </p>
                <p className="mt-1 text-[11px] text-foreground/50">
                  {formatWalletDate(transaction.created_at)}
                </p>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <p
                className={`text-sm font-bold tabular-nums ${
                  isWalletDeduction
                    ? "text-red-200"
                    : isCredit
                      ? "text-emerald-200"
                      : "text-foreground"
                }`}
              >
                {isCredit ? "+" : "−"}
                {formatWalletAmount(Number(transaction.amount))}
              </p>
              <p className="mt-1 text-[11px] text-foreground/55">
                Balance {formatWalletAmount(Number(transaction.balance_after))}
              </p>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function WalletEmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="relative isolate mt-4 flex min-h-40 flex-col items-center justify-center overflow-hidden rounded-[1.5rem] border border-white/[0.1] bg-[linear-gradient(145deg,rgba(255,255,255,0.04),rgba(9,10,13,0.92)_58%,rgba(249,115,22,0.035))] px-5 py-8 text-center shadow-[0_16px_44px_rgba(0,0,0,0.2),inset_0_1px_0_rgba(255,255,255,0.035)]">
      <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 -z-10 h-40 w-40 rounded-full bg-orange-400/[0.07] blur-3xl" />
      <span className="grid h-11 w-11 place-items-center rounded-2xl border border-orange-200/[0.16] bg-orange-300/[0.055] text-orange-100/75">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 4.75h9l5 5v9.5A1.75 1.75 0 0 1 17.25 21h-12A1.75 1.75 0 0 1 3.5 19.25v-12A2.5 2.5 0 0 1 6 4.75Z" />
          <path d="M14 5v5h5M7.5 14h9M7.5 17.5h6" />
        </svg>
      </span>
      <p className="mt-4 text-sm font-semibold text-white/90">{title}</p>
      <p className="mt-1.5 max-w-sm text-xs leading-5 text-foreground/55">{description}</p>
    </div>
  );
}

function StatusBadge({
  status,
}: {
  status: string;
}) {
  const statusStyles: Record<string, string> = {
    pending: "border-amber-400/20 bg-amber-400/[0.06] text-amber-100/90",
    approved: "border-sky-400/20 bg-sky-400/[0.06] text-sky-100/90",
    processing: "border-violet-400/20 bg-violet-400/[0.06] text-violet-100/90",
    completed: "border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-100/90",
    rejected: "border-red-400/20 bg-red-400/[0.06] text-red-100/90",
    cancelled: "border-zinc-400/20 bg-zinc-400/[0.06] text-zinc-100/90",
    "payout unverified": "border-red-400/20 bg-red-400/[0.06] text-red-100/90",
  };

  return (
    <span
      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold capitalize ${statusStyles[status] ?? statusStyles.pending}`}
    >
      {status}
    </span>
  );
}

function DepositIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="h-5 w-5"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path
        d="M12 16V4m0 0L7 9m5-5 5 5M5 15v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function WithdrawIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="h-5 w-5"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path
        d="M12 4v12m0 0 5-5m-5 5-5-5M5 15v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
