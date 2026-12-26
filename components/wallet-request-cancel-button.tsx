"use client";

import { useActionState, useEffect, useRef } from "react";
import { cancelWalletWithdrawalAction, type WalletRequestState } from "@/app/wallet/actions";

const initialState: WalletRequestState = {};

export default function WalletRequestCancelButton({ requestId }: { requestId: string }) {
  const [state, formAction, pending] = useActionState(cancelWalletWithdrawalAction, initialState);
  const idempotencyRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if ((state.error || state.success) && idempotencyRef.current) {
      idempotencyRef.current.value = "";
    }
  }, [state.error, state.success]);

  return (
    <div className="mt-3">
      <form
        action={formAction}
        onSubmit={() => {
          if (idempotencyRef.current && !idempotencyRef.current.value) {
            idempotencyRef.current.value = crypto.randomUUID();
          }
        }}
      >
        <input type="hidden" name="request_id" value={requestId} />
        <input ref={idempotencyRef} type="hidden" name="idempotency_key" />
        <button
          type="submit"
          disabled={pending}
          className="rounded-full border border-orange-400/20 px-3 py-1.5 text-xs font-semibold text-orange-200 transition hover:bg-orange-400/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 disabled:opacity-50"
        >
          {pending ? "Cancelling..." : "Cancel withdrawal request"}
        </button>
      </form>
      {state.error && <p role="alert" className="mt-2 text-xs text-red-300">{state.error}</p>}
      {state.success && <p role="status" className="mt-2 text-xs text-emerald-300">{state.success}</p>}
    </div>
  );
}
