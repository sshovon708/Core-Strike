"use client";

import { useActionState } from "react";
import {
  setUserBanAction,
  setUserRoleAction,
  setUserSuspensionAction,
  updateUserEmailAction,
  updateUserPasswordAction,
  type UserManagementState,
} from "@/app/admin/users/actions";
import { FloatingField, floatingControlClass } from "@/components/floating-field";
import StyledSelect from "@/components/styled-select";

const initialState: UserManagementState = {};

export default function AdminUserControls({
  userId,
  role,
  suspended,
  banned,
  actorRole,
  actorId,
  viewOpen,
  onView,
  onEdit,
}: {
  userId: string;
  role: "user" | "moderator" | "admin" | "founder";
  suspended: boolean;
  banned: boolean;
  actorRole: "founder" | "admin" | "moderator";
  actorId: string;
  viewOpen: boolean;
  onView: () => void;
  onEdit: () => void;
}) {
  const [statusState, statusAction, statusPending] = useActionState(
    setUserSuspensionAction,
    initialState
  );
  const [banState, banAction, banPending] = useActionState(
    setUserBanAction,
    initialState
  );
  const canShowBanControl = actorRole === "founder" || actorRole === "admin";
  const canBanAccount =
    role !== "founder" &&
    userId !== actorId &&
    (actorRole === "founder" || (actorRole === "admin" && role !== "admin"));
  const canShowSuspendControl = actorRole === "founder";
  const canSuspendAccount = role !== "founder" && userId !== actorId;
  const banDisabledReason =
    role === "founder"
      ? "Founder accounts cannot be banned"
      : userId === actorId
        ? "You cannot ban your own account"
        : actorRole === "admin" && role === "admin"
          ? "Admins cannot ban another Admin"
          : banned
            ? "Unban account"
            : "Ban account";
  const suspendDisabledReason =
    role === "founder"
      ? "Founder accounts cannot be suspended"
      : userId === actorId
        ? "You cannot suspend your own account"
        : banned
          ? "Unban this account before suspending it"
          : suspended
            ? "Restore account"
            : "Suspend account";

  const baseButtonClass =
    "grid h-[2.125rem] w-[2.125rem] shrink-0 cursor-pointer place-items-center rounded-lg border border-white/[0.08] bg-white/[0.025] transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/60 disabled:cursor-not-allowed disabled:opacity-35";

  return (
    <div className="flex flex-col items-end">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onView}
          aria-label="View account details"
          aria-expanded={viewOpen}
          title="View details"
          className={`${baseButtonClass} ${
            viewOpen
              ? "border-sky-400/45 bg-sky-400/15 text-sky-100"
              : "text-sky-300 hover:border-sky-400/35 hover:bg-sky-400/10 hover:text-sky-100"
          }`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            className="h-[1.05rem] w-[1.05rem]"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
            <circle cx="12" cy="12" r="2.5" />
          </svg>
        </button>

        {actorRole === "founder" && (
          <button
            type="button"
            onClick={onEdit}
            aria-label="Edit account"
            title="Edit account"
            className={`${baseButtonClass} text-orange-300 hover:border-orange-400/35 hover:bg-orange-400/10 hover:text-orange-100`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              className="h-[1.05rem] w-[1.05rem]"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m15 5 4 4M4 20l4.3-.9L19 8.4a2.1 2.1 0 0 0-3-3L5.3 16.1 4 20Z" />
            </svg>
          </button>
        )}

        {canShowBanControl && (
          <form
            action={banAction}
            onSubmit={(event) => {
              const message = banned
                ? "Remove this platform ban?"
                : "Ban this account from platform services? The user will still be able to sign in.";
              if (!window.confirm(message)) event.preventDefault();
            }}
          >
            <input type="hidden" name="user_id" value={userId} />
            <input type="hidden" name="decision" value={banned ? "unban" : "ban"} />
            <button
              type="submit"
              disabled={!canBanAccount || banPending}
              aria-label={banned ? "Unban account" : "Ban account"}
              title={canBanAccount ? (banned ? "Unban account" : "Ban account") : banDisabledReason}
              className={`${baseButtonClass} ${
                banned
                  ? "text-emerald-300 hover:border-emerald-400/35 hover:bg-emerald-400/10 hover:text-emerald-100"
                  : "text-red-300 hover:border-red-400/35 hover:bg-red-400/10 hover:text-red-100"
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                className="h-[1.05rem] w-[1.05rem]"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="m5.6 5.6 12.8 12.8" />
              </svg>
            </button>
          </form>
        )}

        {canShowSuspendControl && (
          <form
            action={statusAction}
            onSubmit={(event) => {
              const message = suspended
                ? "Restore this account's sign-in and platform access?"
                : "Suspend this account? The user will not be able to sign in.";
              if (!window.confirm(message)) event.preventDefault();
            }}
          >
            <input type="hidden" name="user_id" value={userId} />
            <input
              type="hidden"
              name="decision"
              value={suspended ? "restore" : "suspend"}
            />
            <button
              type="submit"
              disabled={!canSuspendAccount || banned || statusPending}
              aria-label={suspended ? "Restore account" : "Suspend account"}
              title={
                !canSuspendAccount || banned
                  ? suspendDisabledReason
                  : suspended
                    ? "Restore account"
                    : "Suspend account"
              }
              className={`${baseButtonClass} ${
                suspended
                  ? "text-emerald-300 hover:border-emerald-400/35 hover:bg-emerald-400/10 hover:text-emerald-100"
                  : "text-amber-300 hover:border-amber-400/35 hover:bg-amber-400/10 hover:text-amber-100"
              }`}
            >
              {suspended ? (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  className="h-[1.05rem] w-[1.05rem]"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="m8.5 12.5 2.5 2.5 4.5-5" />
                </svg>
              ) : (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  className="h-[1.05rem] w-[1.05rem]"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M10 9v6M14 9v6" />
                </svg>
              )}
            </button>
          </form>
        )}
      </div>

      {statusState.error && (
        <p role="alert" className="mt-1.5 text-right text-xs text-red-300">
          {statusState.error}
        </p>
      )}
      {banState.error && (
        <p role="alert" className="mt-1.5 text-right text-xs text-red-300">
          {banState.error}
        </p>
      )}
      {statusState.success && (
        <p role="status" className="mt-1.5 text-right text-xs text-emerald-300">
          {statusState.success}
        </p>
      )}
      {banState.success && (
        <p role="status" className="mt-1.5 text-right text-xs text-emerald-300">
          {banState.success}
        </p>
      )}
    </div>
  );
}

export function AdminUserAccountEditor({
  userId,
  email,
  role,
  actorRole,
  actorId,
}: {
  userId: string;
  email: string | null;
  role: "user" | "moderator" | "admin" | "founder";
  actorRole: "founder" | "admin" | "moderator";
  actorId: string;
}) {
  const [roleState, roleAction, rolePending] = useActionState(setUserRoleAction, initialState);
  const [emailState, emailAction, emailPending] = useActionState(updateUserEmailAction, initialState);
  const [passwordState, passwordAction, passwordPending] = useActionState(
    updateUserPasswordAction,
    initialState
  );
  const canChangeRole = role !== "founder" && actorRole === "founder";
  const canEditCredentials =
    actorRole === "founder" && (role !== "founder" || userId === actorId);

  return (
    <div className="space-y-4">
      {canChangeRole && (
        <form
          action={roleAction}
          onSubmit={(event) => {
            const nextRole = new FormData(event.currentTarget).get("role");
            if (
              nextRole === "admin" &&
              role !== "admin" &&
              !window.confirm("Grant this account Admin access?")
            ) {
              event.preventDefault();
            } else if (
              role === "admin" &&
              nextRole !== "admin" &&
              !window.confirm("Revoke this account's Admin access?")
            ) {
              event.preventDefault();
            }
          }}
          className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.04] to-white/[0.015] p-4 sm:p-5"
        >
          <input type="hidden" name="user_id" value={userId} />
          <h3 className="border-b border-white/[0.06] pb-2 text-xs font-bold uppercase tracking-[0.14em] text-orange-100/80">
            Account role
          </h3>
          <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <StyledSelect
                name="role"
                defaultValue={role}
                ariaLabel="Account role"
                variant="default"
                options={[
                  { value: "user", label: "User" },
                  { value: "moderator", label: "Moderator" },
                  ...(actorRole === "founder"
                    ? [{ value: "admin", label: "Admin" }]
                    : []),
                ]}
              />
            </div>
            <SaveIconButton label="role" pending={rolePending} />
          </div>
        </form>
      )}
      {!canChangeRole && (
        <section className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.04] to-white/[0.015] p-4 sm:p-5">
          <h3 className="border-b border-white/[0.06] pb-2 text-xs font-bold uppercase tracking-[0.14em] text-orange-100/80">
            Account role
          </h3>
          <div className="mt-3">
            <AccountRoleBadge role={role} />
          </div>
          <p className="mt-2 text-xs leading-5 text-foreground/50">
            {role === "founder"
              ? "Founder roles are protected and cannot be changed here."
              : role === "admin" && actorRole === "admin"
                ? "Only the Founder can change an Admin role."
                : "You do not have permission to change this role."}
          </p>
        </section>
      )}

      {canEditCredentials ? (
        <section className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.04] to-white/[0.015] p-4 sm:p-5">
          <h3 className="border-b border-white/[0.06] pb-2 text-xs font-bold uppercase tracking-[0.14em] text-orange-100/80">
            Login credentials
          </h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <form action={emailAction} className="min-w-0">
              <input type="hidden" name="user_id" value={userId} />
              <div className="flex items-end gap-2.5">
                <FloatingField
                  id={`account-email-${userId}`}
                  label="Account email"
                  className="min-w-0 flex-1"
                >
                  <input
                    id={`account-email-${userId}`}
                    type="email"
                    name="email"
                    defaultValue={email ?? ""}
                    required
                    maxLength={254}
                    autoComplete="email"
                    placeholder=" "
                    className={`${floatingControlClass} text-left text-base`}
                  />
                </FloatingField>
                <SaveIconButton label="email" pending={emailPending} />
              </div>
            </form>
            <form action={passwordAction} className="min-w-0">
              <input type="hidden" name="user_id" value={userId} />
              <div className="flex items-end gap-2.5">
                <FloatingField
                  id={`account-password-${userId}`}
                  label="New password"
                  className="min-w-0 flex-1"
                >
                  <input
                    id={`account-password-${userId}`}
                    type="password"
                    name="password"
                    minLength={8}
                    maxLength={128}
                    required
                    autoComplete="new-password"
                    placeholder=" "
                    className={`${floatingControlClass} text-left text-base`}
                  />
                </FloatingField>
                <SaveIconButton label="password" pending={passwordPending} />
              </div>
              <p className="mt-2 text-xs text-foreground/45">Use at least 8 characters.</p>
            </form>
          </div>
        </section>
      ) : null}

      {!canChangeRole && !canEditCredentials && (
        <p className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 text-sm text-foreground/55">
          You do not have permission to change this account’s role or login credentials.
        </p>
      )}

      {roleState.error && <p role="alert" className="text-sm text-red-300">{roleState.error}</p>}
      {roleState.success && <p role="status" className="text-sm text-emerald-300">{roleState.success}</p>}
      {emailState.error && <p role="alert" className="text-sm text-red-300">{emailState.error}</p>}
      {emailState.success && <p role="status" className="text-sm text-emerald-300">{emailState.success}</p>}
      {passwordState.error && <p role="alert" className="text-sm text-red-300">{passwordState.error}</p>}
      {passwordState.success && <p role="status" className="text-sm text-emerald-300">{passwordState.success}</p>}
    </div>
  );
}

function AccountRoleBadge({
  role,
}: {
  role: "user" | "moderator" | "admin" | "founder";
}) {
  const colors = {
    user: "border-sky-400/15 bg-sky-400/[0.06] text-sky-200",
    moderator: "border-violet-400/15 bg-violet-400/[0.06] text-violet-200",
    admin: "border-orange-400/15 bg-orange-400/[0.06] text-orange-200",
    founder: "border-amber-300/20 bg-amber-300/[0.07] text-amber-100",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${colors[role]}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="none"
        className="h-3.5 w-3.5 shrink-0"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {role === "founder" ? (
          <path d="m2 5 3.3 2.2L8 3l2.7 4.2L14 5l-1.4 7H3.4L2 5zm1.4 9h9.2" />
        ) : role === "user" ? (
          <>
            <circle cx="8" cy="5" r="2.5" />
            <path d="M3.5 14c.5-2.7 2-4 4.5-4s4 1.3 4.5 4" />
          </>
        ) : role === "admin" ? (
          <>
            <path d="M8 1.5 13 3.5v4c0 3-2.2 5.4-5 7-2.8-1.6-5-4-5-7v-4z" />
            <path d="m5.5 7.5 1.7 1.7 3.3-3.5" />
          </>
        ) : (
          <>
            <path d="M8 1.5 13 3.5v4c0 3-2.2 5.4-5 7-2.8-1.6-5-4-5-7v-4z" />
            <path d="m8 4.5.8 1.6 1.7.3-1.2 1.2.3 1.7L8 8.5l-1.6.8.3-1.7-1.2-1.2 1.7-.3L8 4.5z" />
          </>
        )}
      </svg>
      {role}
    </span>
  );
}

function SaveIconButton({ label, pending }: { label: string; pending: boolean }) {
  return (
    <button
      type="submit"
      disabled={pending}
      aria-label={pending ? `Saving ${label}` : `Save ${label}`}
      title={pending ? `Saving ${label}...` : `Save ${label}`}
      className="grid h-[2.75rem] w-[2.75rem] shrink-0 cursor-pointer place-items-center rounded-xl border border-orange-400/25 bg-orange-400/[0.1] text-orange-100 transition hover:border-orange-400/45 hover:bg-orange-400/[0.18] hover:text-orange-50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70"
    >
      {pending ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          className="h-4 w-4 animate-spin"
          stroke="currentColor"
          strokeWidth="2"
        >
          <circle cx="12" cy="12" r="9" className="opacity-25" />
          <path d="M21 12a9 9 0 0 0-9-9" className="opacity-90" />
        </svg>
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          className="h-4 w-4"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m5 12 4 4L19 6" />
        </svg>
      )}
    </button>
  );
}