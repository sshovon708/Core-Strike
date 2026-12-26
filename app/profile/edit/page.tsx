import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { getOwnProfileData } from "@/lib/profile-data";
import {
  getProfileEditSectionLabel,
  PROFILE_EDIT_SECTIONS,
} from "@/lib/profile-edit";

export const metadata: Metadata = {
  title: "Edit Profile | Core Strike Esports",
};

export const instant = false;

export default async function EditProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  await connection();
  const [{ team, players, manager }, { saved }] = await Promise.all([
    getOwnProfileData(),
    searchParams,
  ]);

  function getStatus(section: (typeof PROFILE_EDIT_SECTIONS)[number]) {
    if (section === "team") {
      return team?.team_name && team.team_tag && team.logo_path && team.social_link
        ? "Saved"
        : "Required";
    }
    if (section === "manager") return manager ? "Saved" : "Optional";
    const slot = Number(section.slice("player-".length));
    const player = players.find((item) => item.slot === slot);
    if (player?.full_name && player.game_uid && player.in_game_name && player.role &&
      player.whatsapp_number && player.email && player.image_path) {
      return "Saved";
    }
    return slot === 5 ? (player ? "Incomplete" : "Optional") : "Required";
  }

  function getDetails(section: (typeof PROFILE_EDIT_SECTIONS)[number]) {
    const details =
      section === "team"
        ? [
            ["Name", team?.team_name],
            ["Tag", team?.team_tag],
            ["Social", team?.social_link],
          ]
        : section === "manager"
          ? [
              ["Name", manager?.full_name],
              ["WhatsApp", manager?.whatsapp_number],
              ["Phone", manager?.phone_number],
              ["Email", manager?.email],
            ]
          : (() => {
              const slot = Number(section.slice("player-".length));
              const player = players.find((item) => item.slot === slot);
              return [
                ["Name", player?.full_name],
                ["Game UID", player?.game_uid],
                ["IGN", player?.in_game_name],
                ["Role", player?.role],
                ["WhatsApp", player?.whatsapp_number],
                ["Email", player?.email],
              ];
            })();

    const populatedDetails = details
      .filter(([, value]) => value?.trim())
      .map(([label, value]) => `${label}: ${value}`);
    return populatedDetails.length > 0
      ? populatedDetails
      : ["No details added yet"];
  }

  return (
    <div className="profile-edit-page ui-page-enter relative isolate min-h-screen overflow-hidden">
      <div aria-hidden="true" className="profile-edit-grid" />
      <div aria-hidden="true" className="profile-edit-glow" />
      <div className="relative mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <header className="profile-edit-hero relative mb-7 overflow-hidden rounded-3xl p-5 sm:mb-8 sm:p-8">
          <div aria-hidden="true" className="profile-edit-orbit" />
          <div className="relative z-10">
            <BackLink href="/profile" className="profile-edit-backlink mb-6">
              Back to profile
            </BackLink>
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="profile-edit-kicker">SQUAD CONTROL · EDITOR</p>
                <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                  Edit your profile
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground/60 sm:text-base">
                  Choose a section to update. Each section saves independently.
                </p>
              </div>
              <span className="profile-edit-section-count">
                <span className="font-serif text-xl font-bold text-orange-100">{String(PROFILE_EDIT_SECTIONS.length).padStart(2, "0")}</span>
                <span>SECTIONS</span>
              </span>
            </div>
          </div>
        </header>

        {saved === "1" && (
          <p
            role="status"
            className="profile-edit-saved mb-6 flex items-center gap-2 rounded-2xl px-4 py-3 text-sm text-emerald-200"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-5 w-5 shrink-0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="m4.5 10 3.5 3.5 7.5-7.5" />
              <circle cx="10" cy="10" r="8" />
            </svg>
            Changes saved successfully.
          </p>
        )}

        <nav aria-label="Profile sections" className="grid gap-3.5 sm:grid-cols-2 sm:gap-4">
          {PROFILE_EDIT_SECTIONS.map((section, index) => {
            const status = getStatus(section);
            return (
              <div key={section} className="profile-section-card group relative overflow-hidden rounded-2xl p-4 sm:rounded-3xl sm:p-5">
                <div aria-hidden="true" className="profile-section-card-glow" />
                <Link
                  href={`/profile/edit/${section}`}
                  className="relative block rounded-lg pr-28 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/70 sm:pr-32"
                >
                  <span className="profile-section-card-heading">
                    <span className="profile-section-card-index">{String(index + 1).padStart(2, "0")}</span>
                    <span className="min-w-0 truncate font-serif font-bold text-white transition-colors group-hover:text-orange-100">
                      {getProfileEditSectionLabel(section)}
                    </span>
                  </span>
                  <span className="profile-section-details mt-3 flex flex-col">
                    {getDetails(section).map((detail) => {
                      const separator = detail.indexOf(": ");
                      const label = separator >= 0 ? detail.slice(0, separator) : "";
                      const value = separator >= 0 ? detail.slice(separator + 2) : detail;

                      return (
                        <span
                          key={detail}
                          className="profile-section-detail-row grid grid-cols-[4.5rem_minmax(0,1fr)] items-baseline gap-2 py-0.5"
                        >
                          {label && (
                            <span className="profile-section-detail-label text-[10px] font-medium uppercase tracking-wide text-foreground/40">
                              {label}
                            </span>
                          )}
                          <span
                            className={`profile-section-detail-value min-w-0 break-all text-[11px] leading-4 ${
                              label ? "font-medium text-foreground/75" : "col-span-2 italic text-foreground/45"
                            }`}
                          >
                            {value}
                          </span>
                        </span>
                      );
                    })}
                  </span>
                </Link>
                <div className="profile-section-card-actions absolute right-3 top-3 flex items-center gap-2 sm:right-4 sm:top-4">
                  <span className={`profile-section-status profile-section-status--${status.toLowerCase()}`}>
                    {status}
                  </span>
                  <Link
                    href={`/profile/edit/${section}`}
                    aria-label={`Edit ${getProfileEditSectionLabel(section)}`}
                    title={`Edit ${getProfileEditSectionLabel(section)}`}
                    className="profile-section-edit-link grid h-9 w-9 place-items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/70"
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
                      <path d="m15 5 4 4M4 20l4.2-.8L19 8.4a2.1 2.1 0 0 0-3-3L5.2 16.2 4 20Z" />
                    </svg>
                  </Link>
                </div>
              </div>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
