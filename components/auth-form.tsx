"use client";

import Link from "next/link";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { signInAction, signUpAction } from "@/app/auth/actions";
import { FloatingField, floatingControlClass } from "@/components/floating-field";

type AuthMode = "sign-in" | "sign-up";

function SubmitButton({ mode }: { mode: AuthMode }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="auth-submit group relative flex min-h-14 w-full items-center justify-center rounded-xl px-4 py-3.5 font-bold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 disabled:cursor-wait disabled:opacity-60"
    >
      <span>
        {pending
          ? mode === "sign-in"
            ? "Signing in..."
            : "Creating account..."
          : mode === "sign-in"
            ? "Enter the arena"
            : "Create player account"}
      </span>
      <span aria-hidden="true" className="auth-submit-arrow">
        ↗
      </span>
    </button>
  );
}

function PasswordField({
  id,
  label,
  name,
  isSignUp,
  required = true,
}: {
  id: string;
  label: string;
  name: string;
  isSignUp: boolean;
  required?: boolean;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <FloatingField id={id} label={label}>
      <input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={
          name === "confirmPassword"
            ? "new-password"
            : isSignUp
              ? "new-password"
              : "current-password"
        }
        required={required}
        placeholder=" "
        className={`${floatingControlClass} pr-16 text-left`}
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
        className="auth-password-toggle absolute inset-y-0 right-2 my-auto grid h-10 w-10 place-items-center rounded-xl text-foreground/60 transition hover:text-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/70"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          className="h-5 w-5"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M2.5 12s3.4-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.4 6.5-9.5 6.5S2.5 12 2.5 12Z" />
          <circle cx="12" cy="12" r="2.5" />
          {visible && <path d="m4 4 16 16" />}
        </svg>
      </button>
    </FloatingField>
  );
}

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const action = mode === "sign-in" ? signInAction : signUpAction;
  const [state, formAction] = useActionState(action, {});
  const isSignUp = mode === "sign-up";

  useEffect(() => {
    if (state.success && mode === "sign-in") {
      window.location.replace("/");
    }
  }, [mode, state.success]);

  return (
    <section className="auth-page relative isolate flex min-h-screen w-full flex-col justify-center px-4 py-8 sm:px-6 lg:px-8">
      <div aria-hidden="true" className="auth-page-grid" />
      <div aria-hidden="true" className="auth-page-glow auth-page-glow--orange" />
      <div aria-hidden="true" className="auth-page-glow auth-page-glow--cyan" />
      <div aria-hidden="true" className="auth-arena-radar" />
      <header className="auth-topbar">
        <div className="auth-topbar-label">
          <span>CORE STRIKE ESPORTS ORG.</span>
          <strong>PLAYER ACCESS TERMINAL</strong>
        </div>
        <div className="auth-topbar-actions">
          <span className="auth-connection">
            <span aria-hidden="true" className="home-pulse-dot home-pulse-dot--cyan" />
            ARENA ACCESS
          </span>
          <Link
            href="/"
            aria-label={`Cancel ${isSignUp ? "sign up" : "sign in"}`}
            title={`Cancel ${isSignUp ? "sign up" : "sign in"}`}
            className="auth-close grid h-10 w-10 place-items-center rounded-xl text-foreground/75 transition"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              className="h-5 w-5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            >
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </Link>
        </div>
      </header>
      <div className="auth-layout relative z-10 mx-auto grid w-full max-w-6xl items-center gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(24rem,0.8fr)] lg:gap-16">
        <aside className="auth-brand-panel">
          <Link href="/" aria-label="Core Strike home" className="auth-brand-logo relative mb-5 block h-14 w-44 sm:h-16 sm:w-52">
            <img
              src="/core-strike-esports-logo.svg"
              alt=""
              width={1200}
              height={438}
              className="h-full w-full object-contain object-left"
              decoding="async"
            />
          </Link>
          <p className="auth-kicker">
            <span className="auth-kicker-index">01</span>
            {isSignUp ? "NEW PLAYER · NEW CHALLENGE" : "PLAYER ACCESS · AUTHENTICATE"}
          </p>
          <h2 className="auth-brand-title mt-4 font-serif text-4xl font-black leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-6xl">
            {isSignUp ? (
              <>
                BUILD YOUR
                <br />
                <span>SQUAD.</span>
              </>
            ) : (
              <>
                RETURN TO
                <br />
                <span>THE ARENA.</span>
              </>
            )}
          </h2>
          <p className="auth-brand-copy mt-4 max-w-lg text-sm leading-7 text-white/55 sm:text-base">
            {isSignUp
              ? "Create your player identity, bring your squad together, and get ready for the competition floor."
              : "Your squad, tournaments, and next match are waiting. Sign in to pick up where the competition paused."}
          </p>
          <div className="auth-steps mt-8 grid max-w-lg grid-cols-3">
            {[
              ["01", "BUILD YOUR TEAM"],
              ["02", "FIND A MATCH"],
              ["03", "PLAY TO COMPETE"],
            ].map(([number, label]) => (
              <div key={number} className="auth-step">
                <span className="auth-step-number">{number}</span>
                <span className="auth-step-label">{label}</span>
              </div>
            ))}
          </div>
          <div className="auth-arena-status">
            <span aria-hidden="true" className="auth-status-emblem">
              <span />
            </span>
            <span className="auth-status-copy">
              <span>PLAYER GATEWAY</span>
              <span>READY FOR YOUR NEXT MATCH</span>
            </span>
            <span className="auth-status-live">LIVE</span>
          </div>
        </aside>

        <div className="auth-card">
          <div className="auth-card-topline">
            <span>{isSignUp ? "NEW PLAYER / 02" : "RETURNING PLAYER / 01"}</span>
            <span className="auth-card-security">
              <span aria-hidden="true" />
              ACCOUNT PORTAL
            </span>
          </div>
          <div className="auth-card-heading">
            <p className="auth-card-kicker">
              <span aria-hidden="true" className="home-pulse-dot" />
              {isSignUp ? "CREATE YOUR TEAM ID" : "PLAYER CONTROL CENTER"}
            </p>
            <h1 className="mt-3 font-serif text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {isSignUp ? "Create your account" : "Welcome back"}
            </h1>
            <p className="mt-2 text-sm leading-6 text-foreground/55">
              {isSignUp
                ? "Your place in the arena starts here."
                : "Sign in and get back in the game."}
            </p>
          </div>

          <form action={formAction} className="auth-form-fields mt-6 space-y-4">
          <FloatingField id="email" label="Email address">
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              autoFocus
              required
              placeholder=" "
              className={`${floatingControlClass} text-left`}
            />
          </FloatingField>

          <PasswordField
            id="password"
            name="password"
            label="Password"
            isSignUp={isSignUp}
          />
          {isSignUp && (
            <PasswordField
              id="confirmPassword"
              name="confirmPassword"
              label="Confirm password"
              isSignUp
            />
          )}

          {state.error && (
            <p
              role="alert"
              className="auth-error rounded-xl px-4 py-3 text-sm text-red-200"
            >
              {state.error}
            </p>
          )}

          <SubmitButton mode={mode} />
          </form>

          <p className="auth-switch mt-5 text-center text-sm text-foreground/60">
            {isSignUp ? "Already have an account?" : "New to Core Strike?"}{" "}
            <Link
              href={isSignUp ? "/sign-in" : "/sign-up"}
              className="font-semibold text-orange-200 transition-colors hover:text-orange-100 focus-visible:outline-none focus-visible:underline"
            >
              {isSignUp ? "Sign in" : "Create an account"}
              <span aria-hidden="true" className="ml-1">↗</span>
            </Link>
          </p>
        </div>
      </div>
      <footer className="auth-footer">
        <span>CORE STRIKE ESPORTS ORG. <i>·</i> PLAYER ACCESS</span>
        <span>BUILD YOUR TEAM <i>·</i> FIND A MATCH <i>·</i> PLAY TO COMPETE</span>
      </footer>
    </section>
  );
}
