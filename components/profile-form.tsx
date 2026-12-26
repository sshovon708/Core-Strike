"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { isImageUploadSizeError, MAX_IMAGE_UPLOAD_BYTES } from "@/lib/image-upload";
import {
  PLAYER_ROLES,
  PROFILE_IMAGE_BUCKET,
  PROFILE_IMAGE_MIME_TYPES,
  type ManagerProfile,
  type PlayerProfile,
  type TeamProfile,
} from "@/lib/profile";
import { saveProfileSectionAction } from "@/app/profile/actions";
import { FloatingField, floatingControlClass } from "@/components/floating-field";
import StyledSelect from "@/components/styled-select";
import {
  getProfileEditSectionLabel,
  type ProfileEditSection,
} from "@/lib/profile-edit";

type Props = {
  userId: string;
  team: TeamProfile | null;
  players: PlayerProfile[];
  manager: ManagerProfile | null;
  imageUrls: Record<string, string>;
  section: ProfileEditSection;
};

function TextField({
  id,
  name,
  label,
  defaultValue,
  required = false,
  type = "text",
  autoComplete,
}: {
  id: string;
  name: string;
  label: string;
  defaultValue?: string | null;
  required?: boolean;
  type?: string;
  autoComplete?: string;
}) {
  return (
    <FloatingField id={id} label={label}>
      <input
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        defaultValue={defaultValue ?? ""}
        placeholder=" "
        required={required}
        className={`${floatingControlClass} rounded-full py-3 text-left`}
      />
    </FloatingField>
  );
}

function RoleField({
  id,
  name,
  defaultValue,
  required,
}: {
  id: string;
  name: string;
  defaultValue: string;
  required: boolean;
}) {
  const [value, setValue] = useState(defaultValue);

  return (
    <FloatingField id={id} label="Role">
      <StyledSelect
        id={id}
        name={name}
        value={value}
        onChange={setValue}
        required={required}
        variant="floating"
        options={[
          { value: "", label: "Not set", disabled: required },
          ...PLAYER_ROLES.map((role) => ({ value: role, label: role })),
        ]}
      />
    </FloatingField>
  );
}

function ImageUpload({
  userId,
  name,
  label,
  folder,
  initialPath,
  initialUrl,
  required,
  onUploadStatusChange,
}: {
  userId: string;
  name: string;
  label: string;
  folder: "team" | "players";
  initialPath: string | null;
  initialUrl?: string;
  required: boolean;
  onUploadStatusChange: (name: string, uploading: boolean) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [path, setPath] = useState(initialPath ?? "");
  const [previewUrl, setPreviewUrl] = useState(initialUrl ?? "");
  const [selectedFileName, setSelectedFileName] = useState("");
  const [uploadComplete, setUploadComplete] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function uploadImage(file: File) {
    setError("");
    setSelectedFileName("");
    setUploadComplete(false);

    if (!PROFILE_IMAGE_MIME_TYPES.includes(file.type as (typeof PROFILE_IMAGE_MIME_TYPES)[number])) {
      setError("Choose a PNG, JPEG, or WebP image.");
      return;
    }
    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      setError("Image size must be 100 KB or less.");
      return;
    }
    setSelectedFileName(file.name);

    const extensionByType: Record<string, string> = {
      "image/png": "png",
      "image/jpeg": "jpg",
      "image/webp": "webp",
    };

    setUploading(true);
    onUploadStatusChange(name, true);
    try {
      const supabase = createClient();
      const objectPath = `${userId}/${folder}/${crypto.randomUUID()}.${extensionByType[file.type]}`;
      const { error: uploadError } = await supabase.storage
        .from(PROFILE_IMAGE_BUCKET)
        .upload(objectPath, file, {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        console.error("Could not upload profile image:", uploadError.message);
        setError(
          uploadError.message === "Bucket not found"
            ? "The profile-images bucket is missing. Run supabase/migrations/core/202611180002_core_profile_completion.sql in your Supabase SQL Editor, then try again."
            : isImageUploadSizeError(uploadError.message)
              ? "Image size must be 100 KB or less."
              : "Image upload failed. Check the profile storage SQL and try again."
        );
        return;
      }

      setPath(objectPath);
      setUploadComplete(true);
      setPreviewUrl((previousUrl) => {
        if (previousUrl.startsWith("blob:")) URL.revokeObjectURL(previousUrl);
        return URL.createObjectURL(file);
      });
    } catch (uploadError) {
      console.error("Could not initialize profile image upload:", uploadError);
      setError("Image upload could not start. Please try again.");
    } finally {
      setUploading(false);
      onUploadStatusChange(name, false);
    }
  }

  return (
    <div>
      <label htmlFor={name} className="mb-2 block text-sm font-medium text-foreground/80">
        {label}
      </label>
      <input type="hidden" name={name} value={path} />
      <div className="profile-upload-row flex flex-col gap-3 rounded-2xl p-3 sm:flex-row sm:items-center sm:p-4">
        {previewUrl ? (
          // Signed URLs and local object URLs cannot be optimized at build time.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewUrl}
            alt={`${label} preview`}
            className="profile-upload-preview h-20 w-20 rounded-xl object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className="profile-upload-empty grid h-20 w-20 shrink-0 place-items-center rounded-xl text-xs"
          >
            No image
          </div>
        )}
        <div className="min-w-0 flex-1">
          <input
            id={name}
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            required={required && !path}
            disabled={uploading}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) void uploadImage(file);
              event.currentTarget.value = "";
            }}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="profile-upload-button rounded-xl px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/70 disabled:cursor-wait disabled:opacity-50"
          >
            Choose image
          </button>
          <p className="mt-2 text-xs text-foreground/45">PNG, JPEG, or WebP; up to 100 KB.</p>
          {selectedFileName && (
            <p role="status" className={`mt-2 break-all text-xs ${uploadComplete ? "text-emerald-300" : "text-foreground/65"}`}>
              {uploadComplete ? "Uploaded:" : "Selected:"} {selectedFileName}
            </p>
          )}
          {uploading && <p className="mt-2 text-xs text-orange-300">Uploading image...</p>}
          {error && (
            <p role="alert" className="mt-2 text-xs text-red-300">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function PlayerFields({
  userId,
  slot,
  player,
  imageUrl,
  onUploadStatusChange,
}: {
  userId: string;
  slot: number;
  player?: PlayerProfile;
  imageUrl?: string;
  onUploadStatusChange: (name: string, uploading: boolean) => void;
}) {
  const prefix = `player${slot}`;
  const label = slot === 1 ? "Player 1 (IGL)" : `Player ${slot}`;
  const required = slot <= 4;

  return (
    <fieldset className="profile-form-panel profile-player-fieldset space-y-5 rounded-2xl p-4 sm:rounded-3xl sm:p-6">
      <legend className="px-2 font-serif text-lg font-bold text-white">{label}</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField id={`${prefix}FullName`} name={`${prefix}FullName`} label="Name" defaultValue={player?.full_name} required={required} autoComplete="name" />
        <TextField id={`${prefix}GameUid`} name={`${prefix}GameUid`} label="Game UID" defaultValue={player?.game_uid} required={required} />
        <TextField id={`${prefix}InGameName`} name={`${prefix}InGameName`} label="In Game Name (IGN)" defaultValue={player?.in_game_name} required={required} />
        <RoleField
            id={`${prefix}Role`}
            name={`${prefix}Role`}
            defaultValue={player?.role ?? ""}
            required={required}
        />
        <TextField id={`${prefix}Whatsapp`} name={`${prefix}Whatsapp`} label="WhatsApp Number" defaultValue={player?.whatsapp_number} required={required} autoComplete="tel" />
        <TextField id={`${prefix}Email`} name={`${prefix}Email`} label="Email" defaultValue={player?.email} required={required} type="email" autoComplete="email" />
      </div>
      <ImageUpload
        userId={userId}
        name={`${prefix}ImagePath`}
        label={`${label} Image`}
        folder="players"
        initialPath={player?.image_path ?? null}
        initialUrl={imageUrl}
        required={required}
        onUploadStatusChange={onUploadStatusChange}
      />
    </fieldset>
  );
}

export default function ProfileForm({
  userId,
  team,
  players,
  manager,
  imageUrls,
  section,
}: Props) {
  const [state, formAction, pending] = useActionState(saveProfileSectionAction, {});
  const [uploadingImages, setUploadingImages] = useState<Set<string>>(new Set());
  const router = useRouter();

  useEffect(() => {
    if (state.success) {
      window.dispatchEvent(new Event("core-strike-profile-updated"));
      router.replace("/profile/edit?saved=1");
    }
  }, [router, state.success]);

  function onUploadStatusChange(name: string, uploading: boolean) {
    setUploadingImages((current) => {
      const next = new Set(current);
      if (uploading) next.add(name);
      else next.delete(name);
      return next;
    });
  }

  return (
    <form action={formAction} className="profile-editor-form space-y-6">
      <input type="hidden" name="section" value={section} />
      {section === "team" && (
        <section className="profile-form-panel space-y-5 rounded-2xl p-4 sm:rounded-3xl sm:p-6">
          <div>
            <h2 className="font-serif text-lg font-bold text-white">Team Information</h2>
            <p className="mt-1 text-sm text-foreground/50">
              Complete all required fields to finish your profile.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField id="teamName" name="teamName" label="Team Name" defaultValue={team?.team_name} required />
            <TextField id="teamTag" name="teamTag" label="Team Tag" defaultValue={team?.team_tag} required />
            <div className="sm:col-span-2">
              <TextField id="socialLink" name="socialLink" label="Team Social Media Link" defaultValue={team?.social_link} required />
            </div>
          </div>
          <ImageUpload
            userId={userId}
            name="logoPath"
            label="Team Logo"
            folder="team"
            initialPath={team?.logo_path ?? null}
            initialUrl={imageUrls.logo}
            required
            onUploadStatusChange={onUploadStatusChange}
          />
        </section>
      )}
      {section !== "team" && section !== "manager" && (
        <section className="profile-form-section space-y-4">
          <div>
            <h2 className="font-serif text-lg font-bold text-white">
              {getProfileEditSectionLabel(section)}
            </h2>
            <p className="mt-1 text-sm text-foreground/50">
              {section === "player-5"
                ? "This substitute player is optional."
                : "Complete every field and upload a player image."}
            </p>
          </div>
          <PlayerFields
            userId={userId}
            slot={Number(section.slice("player-".length))}
            player={players.find((item) => `player-${item.slot}` === section)}
            imageUrl={imageUrls[`player${section.slice("player-".length)}`]}
            onUploadStatusChange={onUploadStatusChange}
          />
        </section>
      )}
      {section === "manager" && (
        <section className="profile-form-panel space-y-5 rounded-2xl p-4 sm:rounded-3xl sm:p-6">
          <div>
            <h2 className="font-serif text-lg font-bold text-white">
              Manager <span className="text-xs font-normal text-foreground/40">(Optional)</span>
            </h2>
            <p className="mt-1 text-sm text-foreground/50">
              Leave these fields empty if your team has no manager.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField id="managerName" name="managerName" label="Name" defaultValue={manager?.full_name} autoComplete="name" />
            <TextField id="managerWhatsapp" name="managerWhatsapp" label="WhatsApp Number" defaultValue={manager?.whatsapp_number} autoComplete="tel" />
            <TextField id="managerPhone" name="managerPhone" label="Phone Number" defaultValue={manager?.phone_number} autoComplete="tel" />
            <TextField id="managerEmail" name="managerEmail" label="Email" defaultValue={manager?.email} type="email" autoComplete="email" />
          </div>
        </section>
      )}

      {(state.error || state.success) && (
        <p
          role={state.error ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-sm ${
            state.error
              ? "border-red-500/30 bg-red-500/10 text-red-200"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
          }`}
        >
          {state.error ?? state.success}
        </p>
      )}

      <button
        type="submit"
        disabled={pending || uploadingImages.size > 0}
        className="profile-save-button w-full rounded-xl px-5 py-3.5 font-bold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 disabled:cursor-wait disabled:opacity-60 sm:w-auto sm:min-w-56"
      >
        {pending
          ? "Saving..."
          : uploadingImages.size > 0
            ? "Wait for image upload..."
            : `Save ${getProfileEditSectionLabel(section)}`}
      </button>
    </form>
  );
}
