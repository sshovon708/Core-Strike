"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import {
  reviewLegacyWithdrawalAction,
  reviewWalletRequestAction,
  type WalletTopUpState,
} from "@/app/admin/wallets/actions";
import { FloatingField, floatingControlClass } from "@/components/floating-field";

const initialState: WalletTopUpState = {};

type WalletRequest = {
  id: string;
  user_email: string;
  request_type: "deposit" | "withdrawal";
  status: "pending" | "approved" | "processing";
  amount: number;
  payment_method: "bKash" | "Nagad";
  account_number: string;
  transaction_reference: string | null;
  screenshot_url: string | null;
  created_at: string;
  payout_reference: string | null;
  payout_channel: string | null;
  legacy_payout_status: string | null;
};

type LegacyWithdrawal = {
  id: string;
  user_email: string;
  amount: number;
  payment_method: "bKash" | "Nagad";
  account_number: string;
  created_at: string;
};

function ReviewRequest({ request }: { request: WalletRequest }) {
  const [state, formAction, pending] = useActionState(reviewWalletRequestAction, initialState);
  const idempotencyRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if ((state.error || state.success) && idempotencyRef.current) {
      idempotencyRef.current.value = "";
    }
  }, [state.error, state.success]);

  return (
    <form
      action={formAction}
      onSubmit={() => {
        if (idempotencyRef.current && !idempotencyRef.current.value) {
          idempotencyRef.current.value = crypto.randomUUID();
        }
      }}
      onChange={() => {
        if (idempotencyRef.current) idempotencyRef.current.value = "";
      }}
      className="mt-4 border-t border-white/[0.07] pt-4"
    >
      <input type="hidden" name="request_id" value={request.id} />
      <input ref={idempotencyRef} type="hidden" name="idempotency_key" />
      <FloatingField id={`admin-note-${request.id}`} label="Admin note (optional)">
        <input
          id={`admin-note-${request.id}`}
          name="admin_note"
          maxLength={200}
          placeholder=" "
          className={floatingControlClass}
        />
      </FloatingField>
      {request.request_type === "withdrawal" && request.status === "processing" && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <FloatingField id={`payout-reference-${request.id}`} label="Required payout transaction reference">
            <input
              id={`payout-reference-${request.id}`}
              name="payout_reference"
              minLength={4}
              maxLength={120}
              required
              placeholder=" "
              className={floatingControlClass}
            />
          </FloatingField>
          <label htmlFor={`payout-channel-${request.id}`} className="block text-xs font-medium text-foreground/60">
            Payout channel
            <select
              id={`payout-channel-${request.id}`}
              name="payout_channel"
              required
              className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-orange-500/60 focus:ring-2 focus:ring-orange-500/15"
            >
              <option value="">Select channel</option>
              <option value="bKash">bKash</option>
              <option value="Nagad">Nagad</option>
              <option value="Bank">Bank</option>
              <option value="Cash">Cash</option>
            </select>
          </label>
        </div>
      )}
      {state.error && <p role="alert" className="mt-3 text-xs text-red-300">{state.error}</p>}
      {state.success && <p role="status" className="mt-3 text-xs text-emerald-300">{state.success}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2">
        {request.status === "pending" && (
          <button
            type="submit"
            name="decision"
            value="approve"
            disabled={pending}
            className="rounded-lg bg-emerald-500/15 px-3 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
          >
            {pending ? "Processing..." : request.request_type === "deposit" ? "Verify & credit" : "Approve"}
          </button>
        )}
        {request.status === "approved" && request.request_type === "withdrawal" && (
          <button
            type="submit"
            name="decision"
            value="start_processing"
            disabled={pending}
            className="rounded-lg bg-sky-500/15 px-3 py-2 text-sm font-semibold text-sky-200 transition hover:bg-sky-500/25 disabled:opacity-50"
          >
            {pending ? "Processing..." : "Start payout"}
          </button>
        )}
        {request.status === "processing" && request.request_type === "withdrawal" && (
          <button
            type="submit"
            name="decision"
            value="complete"
            disabled={pending}
            className="rounded-lg bg-emerald-500/15 px-3 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
          >
            {pending ? "Processing..." : "Confirm payout"}
          </button>
        )}
        {(request.status === "pending" || request.status === "approved") && (
          <button
            type="submit"
            name="decision"
            value="reject"
            disabled={pending}
            className="rounded-lg border border-red-400/20 px-3 py-2 text-sm font-semibold text-red-200 transition hover:bg-red-400/[0.08] disabled:opacity-50"
          >
            Reject & release reserve
          </button>
        )}
      </div>
    </form>
  );
}

function ReviewLegacyWithdrawal({ request }: { request: LegacyWithdrawal }) {
  const [state, formAction, pending] = useActionState(reviewLegacyWithdrawalAction, initialState);
  const idempotencyRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if ((state.error || state.success) && idempotencyRef.current) {
      idempotencyRef.current.value = "";
    }
  }, [state.error, state.success]);

  return (
    <form
      action={formAction}
      onSubmit={() => {
        if (idempotencyRef.current && !idempotencyRef.current.value) {
          idempotencyRef.current.value = crypto.randomUUID();
        }
      }}
      onChange={() => {
        if (idempotencyRef.current) idempotencyRef.current.value = "";
      }}
      className="mt-4 border-t border-red-400/15 pt-4"
    >
      <input type="hidden" name="request_id" value={request.id} />
      <input ref={idempotencyRef} type="hidden" name="idempotency_key" />
      <div className="grid gap-3 sm:grid-cols-2">
        <FloatingField id={`legacy-payout-reference-${request.id}`} label="Payout reference (required when verified paid)">
          <input
            id={`legacy-payout-reference-${request.id}`}
            name="payout_reference"
            minLength={4}
            maxLength={120}
            placeholder=" "
            className={floatingControlClass}
          />
        </FloatingField>
        <label htmlFor={`legacy-payout-channel-${request.id}`} className="block text-xs font-medium text-foreground/60">
          Payout channel
          <select
            id={`legacy-payout-channel-${request.id}`}
            name="payout_channel"
            className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-orange-500/60 focus:ring-2 focus:ring-orange-500/15"
          >
            <option value="">Select channel</option>
            <option value="bKash">bKash</option>
            <option value="Nagad">Nagad</option>
            <option value="Bank">Bank</option>
            <option value="Cash">Cash</option>
          </select>
        </label>
      </div>
      <FloatingField id={`legacy-admin-note-${request.id}`} label="Founder audit note (10–200 characters)">
        <textarea
          id={`legacy-admin-note-${request.id}`}
          name="admin_note"
          minLength={10}
          maxLength={200}
          required
          rows={3}
          placeholder=" "
          className={`${floatingControlClass} mt-3 resize-y`}
        />
      </FloatingField>
      {state.error && <p role="alert" className="mt-3 text-xs text-red-300">{state.error}</p>}
      {state.success && <p role="status" className="mt-3 text-xs text-emerald-300">{state.success}</p>}
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {[
          ["verified_paid", "Mark verified paid"],
          ["unpaid_due", "Confirm unpaid due"],
          ["released", "Release to wallet"],
        ].map(([decision, label]) => (
          <button
            key={decision}
            type="submit"
            name="decision"
            value={decision}
            disabled={pending}
            className="rounded-lg border border-amber-400/20 px-3 py-2 text-xs font-semibold text-amber-100 transition hover:bg-amber-400/[0.08] disabled:opacity-50"
          >
            {pending ? "Saving..." : label}
          </button>
        ))}
      </div>
    </form>
  );
}

export default function AdminWalletRequestReview({
  requests,
  legacyWithdrawals,
  canReviewLegacy,
  initialSearch = "",
}: {
  requests: WalletRequest[];
  legacyWithdrawals: LegacyWithdrawal[];
  canReviewLegacy: boolean;
  initialSearch?: string;
}) {
  const [search, setSearch] = useState(initialSearch);
  const visibleRequests = useMemo(() => {
    const query = search.trim().toLowerCase();
    return requests.filter((request) => {
      return !query ||
        [
          request.user_email,
          request.account_number,
          request.transaction_reference,
          request.payment_method,
          request.id,
        ].some((value) => value?.toLowerCase().includes(query));
    });
  }, [requests, search]);
  const visibleLegacyWithdrawals = useMemo(() => {
    const query = search.trim().toLowerCase();
    return legacyWithdrawals.filter((request) => !query || [
      request.user_email,
      request.account_number,
      request.payment_method,
      request.id,
    ].some((value) => value.toLowerCase().includes(query)));
  }, [legacyWithdrawals, search]);
  const deposits = visibleRequests.filter((request) => request.request_type === "deposit");
  const withdrawals = visibleRequests.filter((request) => request.request_type === "withdrawal");

  return (
    <>
      {(requests.length > 0 || legacyWithdrawals.length > 0) && (
        <div className="admin-directory-filter mt-4 flex flex-wrap items-end gap-3 rounded-lg border border-white/[0.08] p-4">
          <label className="block min-w-[min(100%,20rem)] flex-1 text-xs font-medium text-foreground/60">
            Search wallet requests
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Email, account or transaction ID"
              className="mt-2 w-full px-4 placeholder:text-foreground/30"
            />
          </label>
          <button
            type="button"
            onClick={() => setSearch("")}
            className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-semibold text-foreground/60 transition hover:border-orange-400/30 hover:text-orange-200"
          >
            Clear search
          </button>
        </div>
      )}
      <div className="mt-6 grid gap-8">
        <WalletRequestList
          title="Deposit requests"
          requests={deposits}
          totalCount={requests.filter((request) => request.request_type === "deposit").length}
          tone="emerald"
        />
        <WalletRequestList
          title="Withdrawal requests"
          requests={withdrawals}
          totalCount={requests.filter((request) => request.request_type === "withdrawal").length}
          tone="orange"
        />
      </div>
      <section aria-label="Unverified legacy withdrawals" className="mt-8 min-w-0">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-base font-bold text-red-200">Legacy withdrawals requiring payout verification</h3>
          <span className="rounded-full border border-red-400/15 bg-red-400/[0.06] px-2.5 py-1 text-xs font-semibold text-red-200">
            {visibleLegacyWithdrawals.length} of {legacyWithdrawals.length}
          </span>
        </div>
        {visibleLegacyWithdrawals.length === 0 ? (
          <p className="rounded-xl border border-white/[0.08] px-4 py-8 text-center text-sm text-foreground/45">
            {legacyWithdrawals.length ? "No legacy payouts match your search." : "No unverified legacy payouts."}
          </p>
        ) : (
          <div className="grid gap-3">
            {visibleLegacyWithdrawals.map((request) => (
              <article key={request.id} className="rounded-lg border border-red-400/15 bg-[#151216] p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-foreground">Unverified legacy withdrawal · {request.payment_method}</p>
                    <p className="mt-1 break-all text-xs text-foreground/55">{request.user_email}</p>
                  </div>
                  <p className="shrink-0 text-lg font-bold tabular-nums text-foreground">
                    ৳{request.amount.toLocaleString("en-BD", { maximumFractionDigits: 2 })}
                  </p>
                </div>
                <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-xs">
                  <dt className="text-foreground/40">Payout to</dt>
                  <dd className="text-right font-medium text-foreground/75">{request.account_number}</dd>
                  <dt className="text-foreground/40">Submitted</dt>
                  <dd className="text-right text-foreground/60">
                    {new Date(request.created_at).toLocaleString("en-BD", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Asia/Dhaka",
                    })}
                  </dd>
                </dl>
                {canReviewLegacy ? (
                  <ReviewLegacyWithdrawal request={request} />
                ) : (
                  <p className="mt-4 border-t border-red-400/15 pt-4 text-xs leading-5 text-amber-100/70">
                    Founder-only review. Do not treat this withdrawal as paid until payout evidence is verified.
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function WalletRequestList({
  title,
  requests,
  totalCount,
  tone,
}: {
  title: string;
  requests: WalletRequest[];
  totalCount: number;
  tone: "emerald" | "orange";
}) {
  const headingTone = {
    emerald: "text-emerald-200",
    orange: "text-orange-200",
  }[tone];
  const countTone = {
    emerald: "border-emerald-400/15 bg-emerald-400/[0.06] text-emerald-200",
    orange: "border-orange-400/15 bg-orange-400/[0.06] text-orange-200",
  }[tone];

  return (
    <section aria-label={title} className="min-w-0">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className={`text-base font-bold ${headingTone}`}>{title}</h3>
        <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${countTone}`}>
          {requests.length} {requests.length === 1 ? "request" : "requests"}
          {requests.length !== totalCount && ` of ${totalCount}`}
        </span>
      </div>
      {requests.length === 0 ? (
        <p className="rounded-xl border border-white/[0.08] px-4 py-8 text-center text-sm text-foreground/45">
          {totalCount ? "No requests match your search." : `No pending ${title.toLowerCase()}.`}
        </p>
      ) : (
        <div className="grid gap-3">
          {requests.map((request) => (
            <article id={request.id} key={request.id} className="scroll-mt-24 rounded-lg border border-white/[0.08] bg-[#111217] p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground">
                    {request.request_type === "deposit" ? "Deposit" : "Withdrawal"} · {request.payment_method}
                  </p>
                  <p className="mt-1 break-all text-xs text-foreground/55">{request.user_email}</p>
                </div>
                <p className="shrink-0 text-lg font-bold tabular-nums text-foreground">
                  ৳{Number(request.amount).toLocaleString("en-BD", { maximumFractionDigits: 2 })}
                </p>
              </div>
              <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-xs">
                <dt className="text-foreground/40">{request.request_type === "deposit" ? "Sender" : "Payout to"}</dt>
                <dd className="text-right font-medium text-foreground/75">{request.account_number}</dd>
                {request.transaction_reference && (
                  <>
                    <dt className="text-foreground/40">Transaction ID</dt>
                    <dd className="break-all text-right font-mono text-foreground/75">{request.transaction_reference}</dd>
                  </>
                )}
                {request.request_type === "deposit" && (
                  <>
                    <dt className="text-foreground/40">Payment proof</dt>
                    <dd className="text-right">
                      {request.screenshot_url ? (
                        <a
                          href={request.screenshot_url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-orange-300 underline underline-offset-2 hover:text-orange-200"
                        >
                          View screenshot
                        </a>
                      ) : (
                        <span className="text-amber-200">No screenshot attached</span>
                      )}
                    </dd>
                  </>
                )}
                <dt className="text-foreground/40">Submitted</dt>
                <dd className="text-right text-foreground/60">
                  {new Date(request.created_at).toLocaleString("en-BD", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Dhaka",
                  })}
                </dd>
              </dl>
              <ReviewRequest request={request} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
