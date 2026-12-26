"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { topUpWalletAction, type WalletTopUpState } from "@/app/admin/wallets/actions";
import { FloatingField, floatingControlClass } from "@/components/floating-field";

const initialState: WalletTopUpState = {};
const adjustmentReasons = {
  credit: [
    { code: "UNRECORDED_VERIFIED_DEPOSIT", label: "Verified deposit not recorded", accounts: ["1110", "1120", "1130"] },
    { code: "MANUAL_TOURNAMENT_REFUND", label: "Manual tournament refund", accounts: ["2130"] },
    { code: "LEGACY_RECONCILIATION_ADJUSTMENT", label: "Legacy reconciliation adjustment", accounts: ["1190"] },
  ],
  debit: [
    { code: "DUPLICATE_DEPOSIT_CLAWBACK", label: "Duplicate deposit clawback", accounts: ["1110", "1120", "1130"] },
    { code: "UNBILLED_TOURNAMENT_ENTRY", label: "Unbilled tournament entry", accounts: ["2130"] },
    { code: "LEGACY_RECONCILIATION_ADJUSTMENT", label: "Legacy reconciliation adjustment", accounts: ["1190"] },
    { code: "FRAUD_OR_ERROR_HOLD", label: "Fraud or error hold", accounts: ["1190"] },
  ],
} as const;
const accountLabels: Record<string, string> = {
  "1110": "1110 · bKash Clearing",
  "1120": "1120 · Nagad Clearing",
  "1130": "1130 · Bank / Cash Settlement",
  "1190": "1190 · Suspense — Unmatched",
  "2130": "2130 · Tournament Entry Clearing",
};

export default function AdminWalletTopUpForm() {
  const [state, formAction, pending] = useActionState(topUpWalletAction, initialState);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const idempotencyRef = useRef<HTMLInputElement>(null);
  const [direction, setDirection] = useState<"credit" | "debit">("credit");
  const [reasonCode, setReasonCode] = useState<string>(adjustmentReasons.credit[0].code);
  const selectedReason = adjustmentReasons[direction].find((reason) => reason.code === reasonCode)
    ?? adjustmentReasons[direction][0];
  const accountCode = selectedReason.accounts[0];

  useEffect(() => {
    if (state.error || state.success) {
      if (idempotencyRef.current) idempotencyRef.current.value = "";
    }
  }, [state.error, state.success]);

  const closeDialog = () => {
    if (!pending) dialogRef.current?.close();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-orange-500 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 sm:w-auto"
      >
        <span aria-hidden="true" className="text-lg leading-none">+</span>
        Manual wallet adjustment
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="top-up-title"
        aria-describedby="top-up-dialog-description"
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDialog();
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-lg border border-white/[0.12] bg-[#111217] p-0 text-foreground shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm"
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] bg-[#15161b] px-5 py-5 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-orange-300/75">
              Authorized adjustment
            </p>
            <h2 id="top-up-title" className="mt-2 text-xl font-bold tracking-tight">
              Manual wallet adjustment
            </h2>
            <p id="top-up-dialog-description" className="mt-1 text-sm leading-5 text-foreground/50">
              Enter the approved reason, counter-account, and audit evidence.
            </p>
          </div>
          <button
            type="button"
            onClick={closeDialog}
            disabled={pending}
            aria-label="Close wallet credit form"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/10 text-lg text-foreground/60 transition hover:bg-white/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 disabled:opacity-40"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <form
          action={formAction}
          onSubmit={() => {
            if (idempotencyRef.current && !idempotencyRef.current.value) {
              idempotencyRef.current.value = crypto.randomUUID();
            }
          }}
          className="space-y-4 p-5 sm:p-6"
        >
          <input ref={idempotencyRef} type="hidden" name="idempotency_key" />
          <FloatingField id="top-up-email" label="User account email">
            <input
              id="top-up-email"
              required
              type="email"
              name="email"
              maxLength={254}
              autoComplete="email"
              placeholder=" "
              className={floatingControlClass}
            />
          </FloatingField>
          <label htmlFor="adjustment-direction" className="block text-xs font-medium text-foreground/60">
            Adjustment direction
            <select
              id="adjustment-direction"
              name="direction"
              value={direction}
              onChange={(event) => {
                const nextDirection = event.currentTarget.value as "credit" | "debit";
                setDirection(nextDirection);
                setReasonCode(adjustmentReasons[nextDirection][0].code);
              }}
              className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-orange-500/60 focus:ring-2 focus:ring-orange-500/15"
            >
              <option value="credit">Credit wallet</option>
              <option value="debit">Debit wallet</option>
            </select>
          </label>
          <label htmlFor="adjustment-reason" className="block text-xs font-medium text-foreground/60">
            Reason code
            <select
              id="adjustment-reason"
              name="reason_code"
              value={selectedReason.code}
              onChange={(event) => setReasonCode(event.currentTarget.value)}
              className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-orange-500/60 focus:ring-2 focus:ring-orange-500/15"
            >
              {adjustmentReasons[direction].map((reason) => (
                <option key={reason.code} value={reason.code}>{reason.label}</option>
              ))}
            </select>
          </label>
          <label htmlFor="adjustment-counter-account" className="block text-xs font-medium text-foreground/60">
            Counter-account
            <select
              id="adjustment-counter-account"
              name="counter_account_code"
              key={`${direction}-${selectedReason.code}`}
              defaultValue={accountCode}
              className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-orange-500/60 focus:ring-2 focus:ring-orange-500/15"
            >
              {selectedReason.accounts.map((account) => (
                <option key={account} value={account}>{accountLabels[account]}</option>
              ))}
            </select>
          </label>
          <FloatingField id="top-up-amount" label="Amount (৳)">
            <input
              id="top-up-amount"
              required
              type="number"
              name="amount"
              min="0.01"
              max="10000000"
              step="0.01"
              placeholder=" "
              className={floatingControlClass}
            />
          </FloatingField>
          <FloatingField id="top-up-reference" label="Proof / transaction / tournament / reconciliation reference">
            <input
              id="top-up-reference"
              required
              name="reference_id"
              minLength={4}
              maxLength={120}
              placeholder=" "
              className={floatingControlClass}
            />
          </FloatingField>
          <FloatingField id="top-up-note" label="Audit note (10–200 characters)">
            <textarea
              id="top-up-note"
              required
              name="note"
              minLength={10}
              maxLength={200}
              rows={3}
              placeholder=" "
              className={`${floatingControlClass} resize-y`}
            />
          </FloatingField>

          <p className="rounded-xl border border-amber-400/20 bg-amber-400/[0.05] px-4 py-3 text-xs leading-5 text-amber-100/75">
            Only approved reason-code/account pairs are accepted. Fee income and cashback adjustments are blocked; frozen-wallet debits and payout overrides require Founder authorization.
          </p>
          {state.error && (
            <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/[0.05] px-4 py-3 text-sm text-red-200">
              {state.error}
            </p>
          )}
          {state.success && (
            <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.05] px-4 py-3 text-sm text-emerald-200">
              {state.success}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={closeDialog}
              disabled={pending}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/10 px-4 py-3 text-sm font-medium text-foreground/70 transition hover:bg-white/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pending}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-orange-950/30 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? "Recording..." : "Record adjustment"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
