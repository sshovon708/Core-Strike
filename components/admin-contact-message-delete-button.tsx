"use client";

import { useActionState } from "react";
import {
  deleteContactMessageAction,
  type DeleteContactMessageState,
} from "@/app/admin/contact-messages/actions";

const initialState: DeleteContactMessageState = {};

export default function AdminContactMessageDeleteButton({
  messageId,
}: {
  messageId: string;
}) {
  const [state, formAction, pending] = useActionState(
    deleteContactMessageAction,
    initialState
  );

  return (
    <div>
      <form
        action={formAction}
        onSubmit={(event) => {
          if (!window.confirm("Delete this contact message? This cannot be undone.")) {
            event.preventDefault();
          }
        }}
      >
        <input type="hidden" name="message_id" value={messageId} />
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg border border-red-400/20 bg-red-400/[0.05] px-3 py-2 text-xs font-semibold text-red-200 transition hover:border-red-400/40 hover:bg-red-400/10 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Deleting..." : "Delete"}
        </button>
      </form>
      {state.error && (
        <p role="alert" className="mt-2 text-xs text-red-300">
          {state.error}
        </p>
      )}
    </div>
  );
}
