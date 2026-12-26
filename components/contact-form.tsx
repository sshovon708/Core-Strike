"use client";

import { useActionState } from "react";
import {
  submitContactMessageAction,
  type ContactFormState,
} from "@/app/contact-us/actions";
import { FloatingField, floatingControlClass } from "@/components/floating-field";

const initialState: ContactFormState = {};

export default function ContactForm() {
  const [state, formAction, pending] = useActionState(
    submitContactMessageAction,
    initialState
  );

  return (
    <form action={formAction} className="contact-form space-y-5 sm:space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <FloatingField id="contact-name" label="Your name">
          <input
            id="contact-name"
            name="name"
            type="text"
            autoComplete="name"
            autoFocus
            maxLength={100}
            required
            placeholder=" "
            className={`${floatingControlClass} text-left`}
          />
        </FloatingField>
        <FloatingField id="contact-email" label="Email address">
          <input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
            placeholder=" "
            className={`${floatingControlClass} text-left`}
          />
        </FloatingField>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FloatingField id="contact-whatsapp" label="WhatsApp number">
          <input
            id="contact-whatsapp"
            name="whatsapp"
            type="tel"
            autoComplete="tel"
            maxLength={40}
            required
            placeholder=" "
            className={`${floatingControlClass} text-left`}
          />
        </FloatingField>

        <FloatingField id="contact-subject" label="Subject">
          <input
            id="contact-subject"
            name="subject"
            type="text"
            maxLength={160}
            required
            placeholder=" "
            className={`${floatingControlClass} text-left`}
          />
        </FloatingField>
      </div>

      <FloatingField id="contact-message" label="Your message">
        <textarea
          id="contact-message"
          name="message"
          rows={6}
          maxLength={5000}
          required
          placeholder=" "
          className={`${floatingControlClass} min-h-40 text-left leading-6`}
        />
      </FloatingField>

      {state.error && (
        <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/[0.06] px-4 py-3 text-sm leading-6 text-red-200">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-4 py-3 text-sm leading-6 text-emerald-200">
          {state.success}
        </p>
      )}

      <div className="flex justify-end border-t border-white/[0.08] pt-5">
        <button
          type="submit"
          disabled={pending}
          className="home-primary-cta group inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-xl px-5 py-3 text-sm font-bold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-200 disabled:cursor-wait disabled:opacity-60 sm:w-auto sm:min-w-48"
        >
          <span className="relative z-10">
            {pending ? "Sending..." : "Send message"}
          </span>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="relative z-10 h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>
    </form>
  );
}
