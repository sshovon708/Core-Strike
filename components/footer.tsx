"use client";

import Link from "next/link";


const linkClass =
  "text-foreground/60 transition-colors hover:text-orange-200 focus-visible:outline-none focus-visible:text-orange-200";

export default function Footer() {
  return (
    <footer className="site-footer mt-auto">
      <div aria-hidden="true" className="site-footer-accent h-[2px] w-full" />

      <div className="px-4 py-12 sm:px-6 sm:py-16">
        <div className="mx-auto max-w-7xl">
          <div className="grid gap-12 text-center sm:gap-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16 lg:text-left">
            <div className="mx-auto w-full max-w-md lg:mx-0">
              <Link href="/" className="site-footer-brand inline-flex">
                <span className="relative block h-20 w-64 sm:h-24 sm:w-72">
                  <img
                    src="/core-strike-esports-logo.svg"
                    alt="Core Strike Esports Org. Logo"
                    width={1200}
                    height={438}
                    className="h-full w-full object-contain object-center lg:object-left"
                    decoding="async"
                  />
                </span>
              </Link>
              <p className="mt-4 text-sm leading-7 text-foreground/60 sm:text-[15px]">
                Core Strike Esports Org. is an esports organization built around Garena Free Fire.
                We organize and run local and unofficial Free Fire tournaments.
              </p>
              <ul
                aria-label="Social media"
                className="mt-6 flex items-center justify-center gap-3 lg:justify-start"
              >
                <li><span aria-label="Instagram link pending" title="Instagram link pending" className="site-footer-social grid h-10 w-10 place-items-center rounded-xl border text-foreground/50"><InstagramIcon /></span></li>
                <li><span aria-label="Facebook link pending" title="Facebook link pending" className="site-footer-social grid h-10 w-10 place-items-center rounded-xl border text-foreground/50"><FacebookIcon /></span></li>
                <li><span aria-label="YouTube link pending" title="YouTube link pending" className="site-footer-social grid h-10 w-10 place-items-center rounded-xl border text-foreground/50"><YouTubeIcon /></span></li>
                <li><span aria-label="Discord link pending" title="Discord link pending" className="site-footer-social grid h-10 w-10 place-items-center rounded-xl border text-foreground/50"><DiscordIcon /></span></li>
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-8 text-left sm:gap-12 lg:grid-cols-[repeat(2,minmax(9rem,auto))]">
              <nav aria-label="Platform">
                <h3 className="mb-5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-orange-100/75">
                  <span className="h-px w-5 bg-orange-300/70" />
                  Platform
                </h3>
                <ul className="space-y-3.5 text-sm">
                  <li><Link href="/" className={linkClass}>Home</Link></li>
                  <li><Link href="/tournaments" className={linkClass}>Tournaments</Link></li>
                  <li><Link href="/joined-tournaments" className={linkClass}>Joined Tournaments</Link></li>
                  <li><Link href="/profile" className={linkClass}>Profile</Link></li>
                  <li><Link href="/wallet" className={linkClass}>Wallet</Link></li>
                  <li><Link href="/#global-ranking" className={linkClass}>Global Ranking</Link></li>
                </ul>
              </nav>

              <nav aria-label="About">
                <h3 className="mb-5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-orange-100/75">
                  <span className="h-px w-5 bg-cyan-200/60" />
                  About
                </h3>
                <ul className="space-y-3.5 text-sm">
                  <li><Link href="/about-us" className={linkClass}>About Us</Link></li>
                  <li><Link href="/contact-us" className={linkClass}>Contact Us</Link></li>
                  <li><Link href="/#platform-overview" className={linkClass}>Platform Overview</Link></li>
                </ul>
              </nav>

            </div>
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-5 border-t border-white/[0.08] pt-6 text-center sm:mt-14 sm:pt-7 lg:flex-row lg:text-left">
            <p className="text-xs tracking-wide text-foreground/45">
              © 2026 Core Strike Esports Org. All rights reserved.
            </p>
            <nav aria-label="Legal">
              <ul className="flex flex-wrap justify-center gap-x-6 gap-y-3 text-xs lg:justify-end">
                <li><Link href="/terms-and-conditions" className={linkClass}>Terms &amp; Conditions</Link></li>
                <li><Link href="/privacy-policy" className={linkClass}>Privacy Policy</Link></li>
              </ul>
            </nav>
          </div>
        </div>
      </div>
    </footer>
  );
}

function InstagramIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.7">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
      <path d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.3H7.3v3.2h2.8V21h3.4Z" />
    </svg>
  );
}

function YouTubeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.7">
      <rect x="2.5" y="5" width="19" height="14" rx="4" />
      <path d="m10 9 5 3-5 3V9Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

function DiscordIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.6">
      <path d="M7.2 6.1A15 15 0 0 1 10 5.3l.4.8a13 13 0 0 1 3.2 0l.4-.8a15 15 0 0 1 2.8.8c1.8 2.6 2.4 5.2 2.2 7.8a12 12 0 0 1-3.5 1.8l-.8-1.2c.5-.2 1-.5 1.4-.8-2.7 1.3-5.5 1.3-8.2 0 .4.3.9.6 1.4.8l-.8 1.2a12 12 0 0 1-3.5-1.8c-.2-2.6.4-5.2 2.2-7.8Z" />
      <circle cx="9.3" cy="11.5" r="1" fill="currentColor" />
      <circle cx="14.7" cy="11.5" r="1" fill="currentColor" />
    </svg>
  );
}