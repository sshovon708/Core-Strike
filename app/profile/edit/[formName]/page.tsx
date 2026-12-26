import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import ProfileForm from "@/components/profile-form";
import { getOwnProfileData } from "@/lib/profile-data";
import {
  getProfileEditSectionLabel,
  isProfileEditSection,
} from "@/lib/profile-edit";

export const metadata: Metadata = {
  title: "Edit Profile Section | Core Strike Esports",
};

export const instant = false;

export default async function EditProfileSectionPage({
  params,
}: {
  params: Promise<{ formName: string }>;
}) {
  await connection();
  const { formName } = await params;
  if (!isProfileEditSection(formName)) notFound();

  const { user, team, players, manager, imageUrls } = await getOwnProfileData();
  const title = getProfileEditSectionLabel(formName);

  return (
    <div className="profile-edit-page relative isolate min-h-screen overflow-hidden">
      <div aria-hidden="true" className="profile-edit-grid" />
      <div aria-hidden="true" className="profile-edit-glow" />
      <div className="relative mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <header className="profile-edit-hero profile-edit-detail-hero relative mb-7 overflow-hidden rounded-3xl p-5 sm:mb-8 sm:p-8">
          <div aria-hidden="true" className="profile-edit-orbit" />
          <div className="relative z-10">
            <Link
              href="/profile/edit"
              className="profile-edit-backlink mb-6 inline-flex items-center gap-2 rounded-lg py-1 text-sm font-medium"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="m15 18-6-6 6-6" />
              </svg>
              All profile sections
            </Link>
            <p className="profile-edit-kicker">SQUAD CONTROL · EDITOR</p>
            <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
              {title}
            </h1>
          </div>
        </header>

        <ProfileForm
          userId={user.id}
          team={team}
          players={players}
          manager={manager}
          imageUrls={imageUrls}
          section={formName}
        />
      </div>
    </div>
  );
}
