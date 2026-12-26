import { connection } from "next/server";
import HomeHero from "@/components/home-hero";
import TournamentSection from "@/components/tournament-section";
import PlatformOverview from "@/components/platform-overview";
import GlobalTeamRanking from "@/components/global-ranking";
import HomepageMotion from "@/components/homepage-motion";
import HomeAtmosphere from "@/components/home-atmosphere";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export default async function Home() {
  await connection();
  const supabase = await createClient();
  const [featuredResult, slidesResult, authResult] = await Promise.all([
    supabase.rpc("get_homepage_featured_tournaments"),
    supabase.rpc("get_active_homepage_slides"),
    supabase.auth.getUser(),
  ]);
  if (featuredResult.error) {
    console.error("Could not load homepage featured tournaments:", featuredResult.error.message);
  }
  if (slidesResult.error) {
    console.error("Could not load homepage slides:", slidesResult.error.message);
  }
  if (authResult.error) {
    console.error("Could not verify homepage account state:", authResult.error.message);
  }

  const featuredTournaments = (
    (featuredResult.data ?? []) as {
      id: string;
      name: string;
      category: string;
      serial_number: number;
      banner_file: string;
      entry_fee: number | string;
      prize_money: number | string;
      status: string;
    }[]
  ).map((tournament) => ({
    ...tournament,
    entry_fee: Number(tournament.entry_fee),
    prize_money: Number(tournament.prize_money),
  }));
  const homepageSlides = (
    (slidesResult.data ?? []) as {
      id: string;
      image_path: string;
      destination_url: string;
      position: number;
    }[]
  ).map((slide) => ({
    id: slide.id,
    destinationUrl: slide.destination_url,
    imageUrl: supabase.storage
      .from("homepage-slides")
      .getPublicUrl(slide.image_path).data.publicUrl,
  }));

  return (
    <div className="homepage-page flex min-h-screen flex-col">
      <HomeAtmosphere />
      <HomepageMotion />
      <HomeHero
        slides={homepageSlides}
        loadError={
          slidesResult.error
            ? "Promotions are temporarily unavailable."
            : undefined
        }
      />
      <TournamentSection
        tournaments={featuredTournaments}
        loadError={
          featuredResult.error
            ? "Featured tournaments are temporarily unavailable."
            : undefined
        }
      />
      <PlatformOverview
        showSignUpCta={!authResult.error && !authResult.data.user}
      />
      <GlobalTeamRanking />
    </div>
  );
}
