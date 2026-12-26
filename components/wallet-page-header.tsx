import type { ReactNode } from "react";
import { BackLink } from "@/components/back-link";

export function WalletPageHeader({
  eyebrow,
  title,
  description,
  backHref,
  backLabel,
  trailing,
}: {
  eyebrow: string;
  title: string;
  description: string;
  backHref?: string;
  backLabel?: string;
  trailing?: ReactNode;
}) {
  return (
    <header className="home-hero relative isolate mb-7 overflow-hidden rounded-[1.75rem] border border-white/[0.11] shadow-[0_28px_90px_rgba(0,0,0,0.34)] sm:mb-8 sm:rounded-[2rem]">
      <div aria-hidden="true" className="home-hero-grid" />
      <div aria-hidden="true" className="home-hero-glow" />
      <div className="relative z-10 px-5 py-6 sm:px-8 sm:py-8">
        {backHref && backLabel && (
          <BackLink href={backHref} className="mb-5">
            {backLabel}
          </BackLink>
        )}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="home-section-kicker">
              <span aria-hidden="true" className="home-kicker-line" />
              {eyebrow}
            </p>
            <h1 className="home-hero-title mt-3 text-[clamp(2rem,4vw,3rem)] font-black leading-[1.1] tracking-[-0.04em] text-white">
              {title}
            </h1>
            <p className="mt-3 max-w-2xl border-l border-orange-300/35 pl-4 text-sm leading-6 text-white/60 sm:text-base">
              {description}
            </p>
          </div>
          {trailing}
        </div>
      </div>
    </header>
  );
}
