import Link from "next/link";
import HomeAtmosphere from "@/components/home-atmosphere";
import HomepageMotion from "@/components/homepage-motion";

export const instant = false;

export default async function AccountSuspendedPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const unavailable = status === "unavailable";
  const banned = status === "banned";

  return (
    <div className="homepage-page min-h-full">
      <HomeAtmosphere />
      <HomepageMotion />
      <div className="ui-page-enter relative mx-auto grid min-h-[70vh] w-full max-w-[86rem] place-items-center px-4 py-12 sm:px-6 sm:py-16">
        <section data-home-reveal className="home-hero relative isolate w-full max-w-3xl overflow-hidden rounded-[1.75rem] border border-amber-300/[0.16] shadow-[0_28px_90px_rgba(0,0,0,0.36)] sm:rounded-[2rem]">
          <div aria-hidden="true" className="home-hero-grid" />
          <div aria-hidden="true" className="home-hero-glow" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-amber-400/[0.08] blur-[90px]" />
          <div className="relative z-10 px-5 py-8 text-center sm:px-10 sm:py-12">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-amber-300/20 bg-amber-300/[0.07] text-amber-100 shadow-[0_0_30px_rgba(251,191,36,0.08)]">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3 4.5 6v5c0 4.8 3.2 8.3 7.5 10 4.3-1.7 7.5-5.2 7.5-10V6L12 3Z" />
                <path d="M12 8v4m0 4h.01" />
              </svg>
            </span>
            <p className="home-section-kicker mt-5 justify-center">
              <span aria-hidden="true" className="home-kicker-line" />
              ACCOUNT ACCESS
              <span aria-hidden="true" className="home-kicker-line" />
            </p>
            <h1 className="home-hero-title mt-3 text-[clamp(1.7rem,4vw,2.7rem)] font-black leading-tight tracking-[-0.04em] text-white">
              {unavailable
                ? "Service access could not be verified"
                : banned
                  ? "This account is banned"
                  : "This account is suspended"}
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-white/60 sm:text-base">
              {unavailable
                ? "Please try again later. If this continues, contact the platform administrator."
                : banned
                  ? "You can still sign in, but tournament, wallet, profile, and other platform services are unavailable while this ban is active. Contact support if you believe this is a mistake."
                  : "This account cannot sign in while suspended. Contact support if you believe this is a mistake."}
            </p>
            <Link
              href="/contact-us"
              className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(249,115,22,0.16)] transition hover:-translate-y-0.5 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
            >
              Contact support
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
