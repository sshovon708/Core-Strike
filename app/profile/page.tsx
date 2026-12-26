import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isProfileComplete } from "@/lib/profile";
import { getOwnProfileData } from "@/lib/profile-data";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";

export const instant = false;

const moneyFormatter = new Intl.NumberFormat("en-BD", {
  maximumFractionDigits: 2,
});

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ setup?: string }>;
}) {
  await connection();
  const { setup } = await searchParams;
  const { user, team, players, manager, imageUrls } = await getOwnProfileData();
  const complete = isProfileComplete(team, players);
  if (!complete) redirect("/profile/edit");

  const supabase = await createClient();
  const [walletResult, registrationResult] = await Promise.all([
    supabase
      .from("wallets")
      .select("balance")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("tournament_registrations")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", user.id),
  ]);
  if (walletResult.error) {
    console.error("Could not load profile wallet balance:", walletResult.error.message);
  }
  if (registrationResult.error) {
    console.error("Could not load profile tournament registrations:", registrationResult.error.message);
  }

  const walletBalance = walletResult.error
    ? null
    : Number(walletResult.data?.balance ?? 0);
  const playedTournamentCount = registrationResult.error
    ? null
    : registrationResult.count;
  const managerDetails = manager
    ? [
        { label: "WhatsApp", value: manager.whatsapp_number },
        { label: "Phone", value: manager.phone_number },
        { label: "Email", value: manager.email },
      ].filter((detail) => detail.value?.trim())
    : [];

  return (
    <div className="profile-page ui-page-enter relative isolate min-h-screen overflow-hidden">
      <div aria-hidden="true" className="profile-page-grid" />
      <div aria-hidden="true" className="profile-page-glow" />
      <div className="relative mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-14">
        {setup === "database" && (
          <p role="alert" className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            Profile data could not be loaded. Confirm both profile SQL scripts have been run in Supabase.
          </p>
        )}

        <section className="profile-hero relative overflow-hidden rounded-3xl p-4 sm:p-7 lg:p-8">
          <div aria-hidden="true" className="profile-hero-orbit" />
          <div aria-hidden="true" className="profile-hero-scan" />
          <div className="relative z-10">
            <div className="mb-5 flex items-center justify-between gap-3 border-b border-white/[0.08] pb-4 sm:mb-7 sm:pb-5">
              <p className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.2em] text-orange-100/70 sm:text-[10px] sm:tracking-[0.24em]">
                <span aria-hidden="true" className="profile-live-dot" />
                Squad dossier
              </p>
              <span className="font-mono text-[9px] tracking-[0.16em] text-white/35 sm:text-[10px]">
                PLAYER PROFILE / {team?.team_tag}
              </span>
            </div>

            <div className="flex items-start justify-between gap-3 sm:gap-5">
              <div className="flex min-w-0 items-center gap-3 sm:gap-5">
                <div className="profile-team-logo relative h-[76px] w-[76px] shrink-0 overflow-hidden rounded-2xl p-1 sm:h-28 sm:w-28 sm:rounded-3xl sm:p-1.5">
                  {imageUrls.logo ? (
                    // Private bucket previews use expiring signed URLs.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imageUrls.logo} alt={`${team?.team_name} logo`} className="relative z-10 h-full w-full rounded-[0.85rem] object-contain sm:rounded-[1.3rem]" />
                  ) : (
                    <div aria-label="Team logo unavailable" className="relative z-10 grid h-full w-full place-items-center rounded-[0.85rem] bg-[#0b0c10] text-orange-200 sm:rounded-[1.3rem]">
                      <span className="font-serif text-xl font-bold tracking-wider sm:text-2xl">{team?.team_tag}</span>
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="mb-1.5 text-[9px] font-bold uppercase tracking-[0.2em] text-cyan-100/60 sm:text-[10px] sm:tracking-[0.24em]">
                    Team identity
                  </p>
                  <h1 className="break-words font-serif text-[clamp(1.6rem,5vw,3rem)] font-bold leading-[1.08] tracking-tight text-white">
                    {team?.team_name}
                  </h1>
                  <p className="mt-2 inline-flex items-center gap-2 rounded-lg border border-orange-300/20 bg-orange-300/[0.07] px-2.5 py-1 text-xs font-bold uppercase tracking-[0.16em] text-orange-100 sm:mt-3 sm:px-3 sm:py-1.5 sm:text-sm">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-orange-300 shadow-[0_0_10px_rgba(251,146,60,0.7)]" />
                    {team?.team_tag}
                  </p>
                </div>
              </div>
              <Link
                href="/profile/edit"
                aria-label="Edit profile"
                title="Edit profile"
                className="profile-edit-link group inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-3 text-xs font-semibold text-white/80 transition sm:h-11 sm:px-4 sm:text-sm"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4 sm:h-[18px] sm:w-[18px]" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m15 5 4 4M4 20l4.2-.8L19 8.4a2.1 2.1 0 0 0-3-3L5.2 16.2 4 20Z" />
                </svg>
                <span className="hidden sm:inline">Edit profile</span>
              </Link>
            </div>

            <div aria-label="Team statistics" className="profile-stat-grid mt-6 grid grid-cols-2 gap-2 sm:mt-8 sm:grid-cols-4 sm:gap-3">
              <ProfileMetric
                index="01"
                label="Wallet balance"
                value={walletBalance === null ? "—" : `৳${moneyFormatter.format(walletBalance)}`}
              />
              <ProfileMetric
                index="02"
                label="Total played"
                value={playedTournamentCount === null ? "—" : String(playedTournamentCount)}
              />
              <ProfileMetric index="03" label="Win tournaments" value="—" />
              <ProfileMetric index="04" label="Win rate" value="—" />
            </div>
          </div>
        </section>

        <section className="mt-10 sm:mt-14">
          <div className="profile-section-heading mb-5 sm:mb-7">
            <div>
              <p className="profile-section-kicker">01 / THE LINEUP</p>
              <h2 className="mt-1.5 font-serif text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Team Players
              </h2>
            </div>
            <span className="profile-count-badge">
              {String(players.length).padStart(2, "0")} <span>PLAYERS</span>
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            {players.map((player) => (
              <article key={player.id} className="profile-player-card group relative flex min-w-0 gap-3.5 rounded-2xl p-3.5 sm:gap-4 sm:rounded-3xl sm:p-5">
                <div className="profile-player-avatar relative h-[68px] w-[68px] shrink-0 overflow-hidden rounded-2xl p-px sm:h-[84px] sm:w-[84px]">
                  {imageUrls[`player${player.slot}`] ? (
                    // Private bucket previews use expiring signed URLs.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imageUrls[`player${player.slot}`]} alt={`${player.in_game_name} profile`} className="relative z-10 h-full w-full rounded-[0.9rem] object-cover" />
                  ) : (
                    <div aria-hidden="true" className="relative z-10 grid h-full w-full place-items-center rounded-[0.9rem] bg-[#101115] font-serif text-2xl font-bold text-orange-200/80 sm:text-3xl">
                      {String(player.slot).padStart(2, "0")}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1 py-0.5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-[8px] font-bold uppercase tracking-[0.18em] text-white/35 sm:text-[9px]">
                      PLAYER / {String(player.slot).padStart(2, "0")}
                    </p>
                    <span className="profile-role-badge">{player.role}</span>
                  </div>
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <h3 className="max-w-full truncate font-serif text-[15px] font-bold text-white transition-colors group-hover:text-orange-100 sm:text-lg">
                      {player.in_game_name}
                    </h3>
                    {player.slot === 1 && (
                      <span className="rounded-md border border-orange-300/20 bg-orange-300/[0.08] px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.12em] text-orange-100">
                        IGL
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-xs text-foreground/55 sm:text-sm">{player.full_name}</p>
                  <p className="mt-2 inline-flex items-center gap-1.5 border-t border-white/[0.07] pt-2 font-mono text-[9px] tracking-wide text-white/40 sm:text-[10px]">
                    UID <span className="text-white/75">{player.game_uid}</span>
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {manager && (
          <section className="mt-10 sm:mt-14">
            <div className="profile-section-heading mb-5 sm:mb-7">
              <div>
                <p className="profile-section-kicker">02 / TEAM OPERATIONS</p>
                <h2 className="mt-1.5 font-serif text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  Team Manager
                </h2>
              </div>
              <span className="profile-count-badge profile-count-badge--cyan">STAFF</span>
            </div>
            <article className="profile-manager-card relative flex min-w-0 gap-3.5 overflow-hidden rounded-2xl p-4 sm:gap-5 sm:rounded-3xl sm:p-6">
              <div aria-hidden="true" className="profile-manager-mark grid h-[68px] w-[68px] shrink-0 place-items-center rounded-2xl sm:h-20 sm:w-20">
                <svg viewBox="0 0 24 24" fill="none" className="h-8 w-8 sm:h-9 sm:w-9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="8" r="3.5" />
                  <path d="M5 20a7 7 0 0 1 14 0" />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-cyan-100/55">TEAM STAFF</p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="break-words font-serif text-lg font-bold text-white sm:text-xl">
                    {manager.full_name || "Manager"}
                  </h3>
                  <span className="rounded-full border border-cyan-200/15 bg-cyan-200/[0.05] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-cyan-100/65 sm:text-[10px]">
                    Manager
                  </span>
                </div>
                {managerDetails.length > 0 && (
                  <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {managerDetails.map((detail) => (
                      <div key={detail.label} className="min-w-0 border-l border-cyan-200/20 pl-3">
                        <dt className="text-[9px] font-semibold uppercase tracking-[0.14em] text-foreground/40 sm:text-[10px]">
                          {detail.label}
                        </dt>
                        <dd className="mt-1 break-words text-xs text-foreground/75 sm:text-sm">
                          {detail.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </article>
          </section>
        )}
      </div>
    </div>
  );
}

function ProfileMetric({
  index,
  label,
  value,
}: {
  index: string;
  label: string;
  value: string;
}) {
  return (
    <div className="profile-stat-card flex min-h-[92px] min-w-0 flex-col justify-between rounded-2xl p-3 sm:min-h-28 sm:rounded-2xl sm:p-4">
      <p className="font-mono text-[8px] font-semibold tracking-[0.16em] text-white/30 sm:text-[9px]">
        {index}
      </p>
      <p className="truncate font-serif text-[clamp(1.15rem,4vw,1.8rem)] font-bold tabular-nums leading-none text-orange-100">
        {value}
      </p>
      <p className="truncate text-[8px] font-bold uppercase leading-4 tracking-[0.13em] text-foreground/45 sm:text-[9px] sm:tracking-[0.16em]">
        {label}
      </p>
    </div>
  );
}
