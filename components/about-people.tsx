"use client";

import Image from "next/image";
import { teamMembers } from "@/lib/about-us/team-data";

type ContactMethod = "email" | "whatsapp" | "facebook";

function ContactIcon({ method }: { method: ContactMethod }) {
  return (
    <svg
      aria-hidden="true"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.7"
      viewBox="0 0 24 24"
    >
      {method === "email" ? (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </>
      ) : method === "whatsapp" ? (
        <>
          <path d="M20.2 11.6a8.2 8.2 0 0 1-12.1 7.2L3 20l1.3-4.8a8.2 8.2 0 1 1 15.9-3.6Z" />
          <path d="M8.4 8.4c.2-.5.5-.6.8-.6h.5c.2 0 .4.1.5.4l.7 1.7c.1.2.1.4-.1.6l-.6.7c-.2.2-.2.4-.1.6.5.9 1.2 1.6 2.1 2.1.2.1.4.1.6-.1l.7-.8c.2-.2.4-.2.6-.1l1.6.8c.2.1.4.3.4.5 0 .5-.2 1-.6 1.3-.4.4-1 .6-1.6.5-1.1-.1-2.4-.8-3.6-1.9-1.2-1.1-2-2.4-2.2-3.5-.1-.8.1-1.6.5-2.2Z" />
        </>
      ) : (
        <path
          fill="currentColor"
          stroke="none"
          d="M13.4 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.8-.1-1.8-.2-2.8-.2-2.8 0-4.6 1.7-4.6 4.8V10H6.7v3h2.6v8h4.1Z"
        />
      )}
    </svg>
  );
}

export default function AboutPeople({
  language,
}: {
  language: "bn" | "en";
}) {
  return (
    <section id="people" className="scroll-mt-28">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="home-section-kicker">
            <span aria-hidden="true" className="home-kicker-line" />
            04 / PEOPLE BEHIND THE ORGANIZATION
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Meet the team
          </h2>
        </div>
        <p className="max-w-md text-sm leading-6 text-foreground/50">
          The people helping build and support the Core Strike community.
        </p>
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        {teamMembers.map((member) => (
          <article
            key={`${member.role}-${member.name}`}
            className="home-tournament-card group relative isolate grid overflow-hidden rounded-[1.75rem] border border-white/[0.1] bg-[linear-gradient(135deg,#14161b_0%,#0b0c10_58%,#11100e_100%)] shadow-[0_24px_70px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.035)] transition duration-300 hover:-translate-y-1 hover:border-orange-300/25 hover:shadow-[0_30px_75px_rgba(0,0,0,0.44),0_0_32px_rgba(249,115,22,0.07)] sm:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]"
          >
            <div className="home-tournament-image relative aspect-[1.35/1] overflow-hidden bg-zinc-950 sm:aspect-auto sm:min-h-[30rem]">
              {member.image ? (
                <Image
                  src={member.image}
                  alt={`${member.name}, ${member.role} of Core Strike Esports Org.`}
                  fill
                  sizes="(max-width: 768px) 100vw, 28vw"
                  className="object-cover object-center transition duration-700 group-hover:scale-[1.035]"
                />
              ) : (
                <div
                  role="img"
                  aria-label={`${member.name} profile image not added`}
                  className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_50%_30%,rgba(249,115,22,0.2),transparent_65%),linear-gradient(145deg,#17191f,#090a0d)] text-5xl font-bold text-orange-200/70"
                >
                  {member.name
                    .split(" ")
                    .map((part) => part[0])
                    .slice(0, 2)
                    .join("")}
                </div>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,9,13,0.12),transparent_38%,rgba(8,9,13,0.18)_62%,rgba(8,9,13,0.82))] sm:bg-[linear-gradient(90deg,transparent_52%,rgba(8,9,13,0.18)_76%,rgba(8,9,13,0.72)_100%),linear-gradient(180deg,rgba(8,9,13,0.16),transparent_30%,rgba(8,9,13,0.12)_62%,rgba(8,9,13,0.82))]"
              />
              <span className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#090a0e]/70 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.16em] text-orange-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl sm:left-4 sm:top-4">
                <span aria-hidden="true" className="home-pulse-dot" />
                {member.role}
              </span>
              <p className="absolute bottom-4 left-4 text-[8px] font-bold uppercase tracking-[0.22em] text-white/70 sm:bottom-5 sm:left-5">
                CORE STRIKE / LEADERSHIP
              </p>
            </div>
            <div className="relative z-10 flex min-w-0 flex-col border-t border-white/[0.07] bg-[linear-gradient(120deg,rgba(255,255,255,0.025),transparent_65%)] p-5 sm:border-l sm:border-t-0 sm:p-6 lg:p-7">
              <h3 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                {member.name}
              </h3>
              {member.introduction && (
                <p className="mt-2 text-sm leading-6 text-foreground/60">
                  {member.introduction[language]}
                </p>
              )}
              {member.message && (
                <blockquote className="relative mt-4 flex-1 overflow-hidden rounded-2xl border border-white/[0.08] bg-black/25 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] sm:p-5">
                  <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-14 h-36 w-36 rounded-full bg-orange-400/[0.07] blur-3xl" />
                  <p className="relative text-[9px] font-bold uppercase tracking-[0.18em] text-orange-200/75">
                    A message from the {member.role}
                  </p>
                  <p className="relative mt-2 text-sm leading-6 text-foreground/70">
                    “{member.message[language]}”
                  </p>
                </blockquote>
              )}
              <div className="mt-5 flex items-center gap-3 border-t border-white/[0.08] pt-4">
                <span className="mr-auto text-[9px] font-bold uppercase tracking-[0.16em] text-foreground/40">
                  Connect
                </span>
                {(
                  [
                    {
                      method: "email",
                      href: `mailto:${member.email}`,
                      external: false,
                    },
                    {
                      method: "whatsapp",
                      href: `https://wa.me/${member.whatsapp.replace(/\D/g, "")}`,
                      external: true,
                    },
                    {
                      method: "facebook",
                      href: member.facebook,
                      external: true,
                    },
                  ] as const
                ).map(({ method, href, external }) => (
                  <a
                    key={method}
                    href={href}
                    aria-label={`${method} ${member.name}`}
                    title={method}
                    {...(external
                      ? { target: "_blank", rel: "noopener noreferrer" }
                      : {})}
                    className="grid h-10 w-10 place-items-center rounded-xl border border-white/[0.09] bg-white/[0.025] text-foreground/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] transition hover:border-orange-300/30 hover:bg-orange-300/[0.07] hover:text-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70"
                  >
                    <ContactIcon method={method} />
                  </a>
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
