"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { createWalletRequestAction, type WalletRequestState } from "@/app/wallet/actions";
import { createClient } from "@/lib/supabase/browser";
import { FloatingField, floatingControlClass } from "@/components/floating-field";
import { isImageUploadSizeError, MAX_IMAGE_UPLOAD_BYTES } from "@/lib/image-upload";

const initialState: WalletRequestState = {};
const imageTypes = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const;
const walletPaymentNumber = "01315585665";

export default function WalletRequestForm({
  requestType,
  userId,
}: {
  requestType: "deposit" | "withdrawal";
  userId: string;
}) {
  const [state, formAction, pending] = useActionState(createWalletRequestAction, initialState);
  const [screenshotPath, setScreenshotPath] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const screenshotInputRef = useRef<HTMLInputElement>(null);
  const idempotencyRef = useRef<HTMLInputElement>(null);
  const isDeposit = requestType === "deposit";
  const minimumAmount = isDeposit ? 50 : 100;
  const fieldPrefix = `wallet-${requestType}`;

  useEffect(() => {
    if (state.error || state.success) {
      if (idempotencyRef.current) idempotencyRef.current.value = "";
    }
  }, [state.error, state.success]);

  async function uploadReceipt(file: File | undefined) {
    setUploadError("");
    setScreenshotPath("");
    if (!file) return;
    if (!(file.type in imageTypes)) {
      setUploadError("Choose a PNG, JPEG, or WebP screenshot.");
      return;
    }
    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      setUploadError("Screenshot size must be 100 KB or less.");
      return;
    }

    const path = `${userId}/wallet/${crypto.randomUUID()}.${imageTypes[file.type as keyof typeof imageTypes]}`;
    setUploading(true);
    try {
      const { error } = await createClient()
        .storage.from("wallet-receipts")
        .upload(path, file, {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false,
        });
      if (error) {
        console.error("Could not upload the wallet payment screenshot:", error.message);
        setUploadError(
          error.message === "Bucket not found"
            ? "Wallet receipt storage is not configured. Apply the wallet requests SQL migration."
            : isImageUploadSizeError(error.message)
              ? "Screenshot size must be 100 KB or less."
              : "Screenshot upload failed. Try again."
        );
        return;
      }
      setScreenshotPath(path);
    } catch (error) {
      console.error("Could not start the wallet screenshot upload:", error);
      setUploadError("Screenshot upload could not start. Try again.");
    } finally {
      setUploading(false);
    }
  }

  async function copyPaymentNumber() {
    setCopyStatus("idle");
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API is unavailable.");
      }
      await navigator.clipboard.writeText(walletPaymentNumber);
      setCopyStatus("copied");
    } catch (error) {
      console.error("Could not copy the wallet payment number:", error);
      setCopyStatus("error");
    }
  }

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
      className="grid gap-5 lg:grid-cols-[minmax(17rem,0.82fr)_minmax(0,1.18fr)] lg:items-start"
    >
      <input type="hidden" name="request_type" value={requestType} />
      <input ref={idempotencyRef} type="hidden" name="idempotency_key" />
      {isDeposit && <input type="hidden" name="screenshot_path" value={screenshotPath} />}
      {isDeposit && (
        <aside
          aria-labelledby={`${fieldPrefix}-instructions-title`}
          className="relative isolate h-fit overflow-hidden rounded-3xl border border-orange-300/[0.18] bg-[linear-gradient(145deg,rgba(33,22,17,0.92),rgba(12,13,17,0.98)_52%,rgba(9,24,28,0.92))] p-4 shadow-[0_24px_70px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.06)] sm:p-6"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-orange-400/[0.1] blur-[70px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,transparent_0_58%,rgba(103,232,249,0.035)_58.2%,transparent_58.7%)]"
          />
          <div className="relative">
            <p className="home-section-kicker">
              <span aria-hidden="true" className="home-kicker-line" />
              01 / PAYMENT GUIDE
            </p>
            <h2
              id={`${fieldPrefix}-instructions-title`}
              className="mt-4 text-xl font-bold tracking-tight text-white sm:text-2xl"
            >
              Deposit instructions
            </h2>
            <p className="mt-2 text-sm font-medium leading-6 text-foreground/60">
              বিকাশ / নগদে টাকা পাঠান এই নম্বরে
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.09] bg-black/25 p-3 sm:p-4">
              <p className="min-w-0 text-[clamp(1.35rem,4vw,1.9rem)] font-black tracking-[0.035em] text-orange-100 tabular-nums">
                {walletPaymentNumber}
              </p>
              <button
                type="button"
                onClick={copyPaymentNumber}
                aria-label="পেমেন্ট নম্বর কপি করুন"
                className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-orange-200/25 bg-orange-300/[0.07] px-4 text-xs font-bold text-orange-100 transition hover:border-orange-200/45 hover:bg-orange-300/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70"
              >
                <CopyIcon />
                কপি
              </button>
            </div>
            {copyStatus === "copied" && (
              <p role="status" className="mt-2 text-xs font-semibold text-emerald-200">
                নম্বরটি কপি হয়েছে।
              </p>
            )}
            {copyStatus === "error" && (
              <p role="alert" className="mt-2 text-xs font-medium leading-5 text-red-200">
                নম্বর কপি করা যায়নি। ব্রাউজারের clipboard permission অনুমোদন করে আবার চেষ্টা করুন।
              </p>
            )}
            <ol className="mt-5 space-y-3 text-[13px] font-medium leading-6 text-foreground/75">
              {[
                "সঠিক পরিমাণটি Send Money করুন।",
                "নিচে মোবাইল নম্বর ও Transaction ID দিন, তারপর পেমেন্টের স্ক্রিনশট আপলোড করুন।",
                "প্রতি ১০ মিনিটে একটি জমার অনুরোধ করতে পারবেন।",
                "একটি Transaction ID একবারই ব্যবহার করা যাবে—অনুরোধ বাতিল হলেও এটি পুনরায় ব্যবহার করা যাবে না।",
              ].map((instruction, index) => (
                <li key={instruction} className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg border border-orange-300/20 bg-orange-300/[0.06] text-[10px] font-bold tabular-nums text-orange-200">
                    0{index + 1}
                  </span>
                  <span>{instruction}</span>
                </li>
              ))}
            </ol>
            <p
              id={`${fieldPrefix}-amount-minimum`}
              className="mt-5 flex w-fit items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/[0.06] px-4 py-2 text-xs font-bold text-amber-100"
            >
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-200" />
              সর্বনিম্ন জমা: ৳{minimumAmount}
            </p>
          </div>
        </aside>
      )}
      {!isDeposit && (
        <aside
          aria-labelledby={`${fieldPrefix}-instructions-title`}
          className="relative isolate h-fit overflow-hidden rounded-3xl border border-cyan-100/[0.14] bg-[linear-gradient(145deg,rgba(13,28,33,0.92),rgba(12,13,17,0.98)_52%,rgba(28,20,14,0.92))] p-4 shadow-[0_24px_70px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.06)] sm:p-6"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-cyan-400/[0.08] blur-[70px]"
          />
          <div className="relative">
            <p className="home-section-kicker">
              <span aria-hidden="true" className="home-kicker-line" />
              01 / WITHDRAWAL GUIDE
            </p>
            <h2
              id={`${fieldPrefix}-instructions-title`}
              className="mt-4 text-xl font-bold tracking-tight text-white sm:text-2xl"
            >
              Before you request
            </h2>
            <p className="mt-2 text-sm leading-6 text-foreground/60">
              Send your available balance to the mobile account you choose below.
            </p>
            <p
              id={`${fieldPrefix}-amount-minimum`}
              className="mt-5 flex w-fit items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/[0.06] px-4 py-2 text-xs font-bold text-amber-100"
            >
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-200" />
              সর্বনিম্ন উত্তোলন: ৳{minimumAmount}
            </p>
            <div className="mt-5 flex gap-3 rounded-2xl border border-white/[0.09] bg-black/20 p-3.5 sm:p-4">
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="mt-0.5 h-4 w-4 shrink-0 text-orange-300"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <circle cx="10" cy="10" r="7.25" />
                <path d="M10 9v4m0-6h.01" strokeLinecap="round" />
              </svg>
              <p className="text-sm font-medium leading-6 text-foreground/75">
                পর্যালোচনা চলাকালে অনুরোধ করা টাকা আপনার ব্যালেন্স থেকে সাময়িকভাবে আটকে রাখা হবে। অনুরোধ বাতিল হলে সেই টাকা ফেরত দেওয়া হবে।
              </p>
            </div>
          </div>
        </aside>
      )}
      <div
        className={
          isDeposit
            ? "min-w-0 space-y-5 rounded-3xl border border-white/[0.12] bg-[linear-gradient(145deg,#15171c_0%,#0b0c10_58%,#11100f_100%)] p-4 shadow-[0_24px_72px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.05)] sm:p-6 lg:p-7"
            : "min-w-0 space-y-5 rounded-3xl border border-white/[0.12] bg-[linear-gradient(145deg,#15171c_0%,#0b0c10_58%,#11100f_100%)] p-4 shadow-[0_24px_72px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.05)] sm:p-6 lg:p-7"
        }
      >
        <div className="border-b border-white/[0.1] pb-4">
          <p className="home-section-kicker">
            <span aria-hidden="true" className="home-kicker-line" />
            02 / {isDeposit ? "TRANSFER" : "PAYOUT"} DETAILS
          </p>
          <h2 className="mt-3 text-xl font-bold tracking-tight text-white sm:text-2xl">
            {isDeposit ? "Complete your request" : "Complete your withdrawal"}
          </h2>
          <p className="mt-2 text-sm leading-6 text-foreground/55">
            {isDeposit
              ? "Enter your payment details and attach a clear transfer screenshot."
              : "Enter your amount and mobile payout details."}
          </p>
        </div>
      <FloatingField id={`${fieldPrefix}-amount`} label="Amount (BDT)">
        <input
          id={`${fieldPrefix}-amount`}
          required
          type="text"
          name="amount"
          inputMode="decimal"
          pattern={"[0-9]{1,8}(\\.[0-9]{1,2})?"}
          maxLength={11}
          placeholder=" "
          aria-describedby={`${fieldPrefix}-amount-minimum`}
          onChange={(event) => {
            const value = event.currentTarget.value;
            event.currentTarget.setCustomValidity(
              value && Number(value) < minimumAmount
                ? `Minimum ${isDeposit ? "deposit" : "withdrawal"} amount is ৳${minimumAmount}.`
                : ""
            );
          }}
          className={`${floatingControlClass} rounded-full py-3 text-left`}
        />
      </FloatingField>
      <FloatingField
        id={`${fieldPrefix}-account-number`}
        label="Mobile No."
      >
        <input
          id={`${fieldPrefix}-account-number`}
          required
          type="tel"
          name="account_number"
          inputMode="numeric"
          autoComplete="tel"
          pattern="01[3-9][0-9]{8}"
          maxLength={11}
          placeholder="01XXXXXXXXX"
          className={`${floatingControlClass} rounded-full py-3 text-left`}
        />
      </FloatingField>
      {isDeposit && (
        <FloatingField id={`${fieldPrefix}-transaction-reference`} label="Transaction ID">
          <input
            id={`${fieldPrefix}-transaction-reference`}
            required
            name="transaction_reference"
            minLength={4}
            maxLength={100}
            autoComplete="off"
            placeholder=" "
            className={`${floatingControlClass} rounded-full py-3 text-left`}
          />
        </FloatingField>
      )}
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-foreground/65">Payment method</legend>
        <div className="grid grid-cols-2 gap-2.5">
          {(["bKash", "Nagad"] as const).map((method) => (
            <label key={method} className="cursor-pointer">
              <input
                type="radio"
                name="payment_method"
                value={method}
                required
                defaultChecked={method === "bKash"}
                className="peer sr-only"
              />
              <span className="relative flex min-h-12 items-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.02] px-2 py-2 pr-8 text-current transition hover:border-white/20 peer-checked:border-orange-400/40 peer-checked:bg-orange-400/[0.055] peer-checked:text-orange-100 peer-checked:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-orange-400/60 before:absolute before:right-2.5 before:top-1/2 before:h-4 before:w-4 before:-translate-y-1/2 before:rounded-full before:border before:border-white/25 before:transition after:absolute after:right-[15px] after:top-1/2 after:h-1.5 after:w-1.5 after:-translate-y-1/2 after:scale-0 after:rounded-full after:bg-orange-200 after:transition peer-checked:before:border-orange-200/70 peer-checked:after:scale-100 sm:min-h-[3.75rem] sm:gap-3 sm:px-3 sm:py-2.5 sm:pr-10 sm:before:right-3 sm:after:right-[18px]">
                <Image
                  src={
                    method === "bKash"
                      ? "/Mobile%20wallet/bkash.svg"
                      : "/Mobile%20wallet/nagad.svg"
                  }
                  alt=""
                  width={48}
                  height={36}
                  className="h-8 w-10 shrink-0 object-contain sm:h-9 sm:w-12"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-current">{method}</span>
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {isDeposit && (
        <div className="rounded-2xl border border-dashed border-cyan-100/[0.18] bg-[linear-gradient(120deg,rgba(8,145,178,0.045),rgba(255,255,255,0.018)_52%,rgba(249,115,22,0.045))] p-4 sm:p-5">
          <p className="text-sm font-semibold text-foreground/90">Payment screenshot</p>
          <input
            ref={screenshotInputRef}
            id={`${fieldPrefix}-screenshot`}
            required
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={uploading || pending}
            onChange={(event) => uploadReceipt(event.currentTarget.files?.[0])}
            aria-hidden="true"
            tabIndex={-1}
            className="sr-only"
          />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <span
              aria-hidden="true"
              className="grid h-9 w-9 place-items-center rounded-xl border border-cyan-100/[0.13] bg-cyan-100/[0.04] text-cyan-100/80"
            >
              <UploadIcon />
            </span>
            <button
              type="button"
              disabled={uploading || pending}
              onClick={() => screenshotInputRef.current?.click()}
              className="inline-flex min-h-10 items-center rounded-full border border-white/10 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-foreground transition hover:border-orange-400/30 hover:bg-orange-400/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/60 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {screenshotPath ? "Choose another screenshot" : "Choose screenshot"}
            </button>
          </div>
          <p className="mt-2 text-xs leading-5 text-foreground/60">
            Clear Send Money proof · PNG, JPEG or WebP · Up to 100 KB
          </p>
          {uploading && <p role="status" className="mt-2 text-xs text-orange-200">Uploading screenshot...</p>}
          {screenshotPath && !uploading && <p role="status" className="mt-2 text-xs text-emerald-300">Screenshot uploaded and attached.</p>}
          {uploadError && <p role="alert" className="mt-2 text-xs text-red-300">{uploadError}</p>}
        </div>
      )}
      {state.error && <p role="alert" className="text-sm text-red-300">{state.error}</p>}
      {state.supportRequired && (
        <Link href="/contact-us" className="inline-flex text-sm font-semibold text-orange-300 underline underline-offset-4 hover:text-orange-200">
          Contact Us for help with this transaction ID
        </Link>
      )}
      {state.success && <p role="status" className="text-sm text-emerald-300">{state.success}</p>}
      <button
        type="submit"
        disabled={pending || uploading || (isDeposit && !screenshotPath)}
        className={
          isDeposit
            ? "home-primary-cta inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-orange-500 to-orange-600 px-4 py-3 text-sm font-bold text-white transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 disabled:cursor-not-allowed disabled:opacity-45"
            : "inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-orange-500 to-orange-600 px-4 py-3 text-sm font-semibold text-white transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 disabled:cursor-not-allowed disabled:opacity-45"
        }
      >
        {pending ? "Submitting request..." : `Request ${isDeposit ? "deposit" : "withdrawal"}`}
      </button>
      </div>
    </form>
  );
}

function CopyIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8">
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" strokeLinecap="round" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="h-4 w-4"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" />
      <path d="M5 14.5v3A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5v-3" />
    </svg>
  );
}
