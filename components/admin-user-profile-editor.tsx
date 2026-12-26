"use client";

import { useActionState } from "react";
import {
  updateUserProfileAction,
  type UserManagementState,
} from "@/app/admin/users/actions";
import { FloatingField, floatingControlClass } from "@/components/floating-field";
import StyledSelect from "@/components/styled-select";
import { PLAYER_ROLES } from "@/lib/profile";

const initialState: UserManagementState = {};

type PlayerRecord = {
  slot: number;
  full_name: string | null;
  game_uid: string | null;
  in_game_name: string | null;
  role: string | null;
  whatsapp_number: string | null;
  email: string | null;
};

type ManagerRecord = {
  full_name: string | null;
  whatsapp_number: string | null;
  phone_number: string | null;
  email: string | null;
};

type ProfileRecord = {
  team_name: string | null;
  team_tag: string | null;
  social_link: string | null;
};

const sectionClass =
  "rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.04] to-white/[0.015] p-4 sm:p-5";

function SectionHeading({
  number,
  title,
  description,
}: {
  number: string;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3 border-b border-white/[0.06] pb-3.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-orange-400/25 bg-orange-400/[0.08] font-mono text-xs font-semibold text-orange-200">
        {number}
      </span>
      <div className="min-w-0">
        <h3 className="text-sm font-bold text-foreground">{title}</h3>
        <p className="mt-0.5 text-xs leading-5 text-foreground/50">{description}</p>
      </div>
    </div>
  );
}

export default function AdminUserProfileEditor({
  userId,
  team,
  players,
  manager,
}: {
  userId: string;
  team: ProfileRecord;
  players: PlayerRecord[];
  manager: ManagerRecord | null;
}) {
  const [state, formAction, pending] = useActionState(
    updateUserProfileAction,
    initialState
  );

  return (
    <div>
      <form action={formAction} className="space-y-4 sm:space-y-5">
        <input type="hidden" name="user_id" value={userId} />

        <section className={sectionClass}>
          <SectionHeading
            number="01"
            title="Team profile"
            description="Basic identity and public link for this team."
          />
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <FloatingField id={`team-name-${userId}`} label="Team name">
              <input
                id={`team-name-${userId}`}
                name="team_name"
                defaultValue={team.team_name ?? ""}
                maxLength={120}
                placeholder=" "
                className={`${floatingControlClass} text-left text-base`}
              />
            </FloatingField>
            <FloatingField id={`team-tag-${userId}`} label="Team tag">
              <input
                id={`team-tag-${userId}`}
                name="team_tag"
                defaultValue={team.team_tag ?? ""}
                maxLength={32}
                placeholder=" "
                className={`${floatingControlClass} text-left text-base`}
              />
            </FloatingField>
            <FloatingField id={`team-social-link-${userId}`} label="Team social link">
              <input
                id={`team-social-link-${userId}`}
                name="social_link"
                type="url"
                defaultValue={team.social_link ?? ""}
                maxLength={2048}
                placeholder=" "
                className={`${floatingControlClass} text-left text-base`}
              />
            </FloatingField>
          </div>
        </section>

        <section className={sectionClass}>
          <SectionHeading
            number="02"
            title="Roster"
            description="Update each player's name, game details, role, and contact information."
          />
          {players.length ? (
            <div className="mt-4 grid gap-3 xl:grid-cols-2">
              {players.map((player) => (
                <fieldset
                  key={player.slot}
                  className="min-w-0 rounded-xl border border-white/[0.09] bg-black/20 p-3.5 sm:p-4"
                >
                  <legend className="rounded-full border border-orange-400/25 bg-orange-400/[0.1] px-3 py-1 text-xs font-semibold text-orange-100">
                    Player {player.slot}
                  </legend>
                  <input type="hidden" name="player_slot" value={player.slot} />
                  <div className="mt-2 grid items-end gap-4 sm:grid-cols-2">
                    <FloatingField
                      id={`player-${userId}-${player.slot}-full-name`}
                      label="Full name"
                    >
                      <input
                        id={`player-${userId}-${player.slot}-full-name`}
                        name={`player_${player.slot}_full_name`}
                        defaultValue={player.full_name ?? ""}
                        maxLength={120}
                        placeholder=" "
                        className={`${floatingControlClass} text-left text-base`}
                      />
                    </FloatingField>
                    <FloatingField
                      id={`player-${userId}-${player.slot}-ign`}
                      label="In-game name"
                    >
                      <input
                        id={`player-${userId}-${player.slot}-ign`}
                        name={`player_${player.slot}_in_game_name`}
                        defaultValue={player.in_game_name ?? ""}
                        maxLength={120}
                        placeholder=" "
                        className={`${floatingControlClass} text-left text-base`}
                      />
                    </FloatingField>
                    <FloatingField
                      id={`player-${userId}-${player.slot}-game-uid`}
                      label="Game UID"
                    >
                      <input
                        id={`player-${userId}-${player.slot}-game-uid`}
                        name={`player_${player.slot}_game_uid`}
                        defaultValue={player.game_uid ?? ""}
                        maxLength={100}
                        placeholder=" "
                        className={`${floatingControlClass} text-left text-base`}
                      />
                    </FloatingField>
                    <div className="min-w-0">
                      <StyledSelect
                        label="Role"
                        name={`player_${player.slot}_role`}
                        defaultValue={player.role ?? ""}
                        ariaLabel="Player role"
                        options={[
                          { value: "", label: "Not set" },
                          ...PLAYER_ROLES.map((role) => ({
                            value: role,
                            label: role,
                          })),
                        ]}
                      />
                    </div>
                    <FloatingField
                      id={`player-${userId}-${player.slot}-email`}
                      label="Email"
                    >
                      <input
                        id={`player-${userId}-${player.slot}-email`}
                        name={`player_${player.slot}_email`}
                        type="email"
                        defaultValue={player.email ?? ""}
                        maxLength={254}
                        placeholder=" "
                        className={`${floatingControlClass} text-left text-base`}
                      />
                    </FloatingField>
                    <FloatingField
                      id={`player-${userId}-${player.slot}-whatsapp`}
                      label="WhatsApp"
                    >
                      <input
                        id={`player-${userId}-${player.slot}-whatsapp`}
                        name={`player_${player.slot}_whatsapp_number`}
                        type="tel"
                        defaultValue={player.whatsapp_number ?? ""}
                        maxLength={40}
                        placeholder=" "
                        className={`${floatingControlClass} text-left text-base`}
                      />
                    </FloatingField>
                  </div>
                </fieldset>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-xl border border-dashed border-white/10 bg-black/15 px-4 py-5 text-sm text-foreground/50">
              This team has no player rows to edit.
            </p>
          )}
        </section>

        <section className={sectionClass}>
          <SectionHeading
            number="03"
            title="Manager"
            description="Edit the manager's contact details or clear the fields to remove the profile."
          />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <FloatingField id={`manager-name-${userId}`} label="Name">
              <input
                id={`manager-name-${userId}`}
                name="manager_full_name"
                defaultValue={manager?.full_name ?? ""}
                maxLength={120}
                placeholder=" "
                className={`${floatingControlClass} text-left text-base`}
              />
            </FloatingField>
            <FloatingField id={`manager-email-${userId}`} label="Email">
              <input
                id={`manager-email-${userId}`}
                name="manager_email"
                type="email"
                defaultValue={manager?.email ?? ""}
                maxLength={254}
                placeholder=" "
                className={`${floatingControlClass} text-left text-base`}
              />
            </FloatingField>
            <FloatingField id={`manager-whatsapp-${userId}`} label="WhatsApp">
              <input
                id={`manager-whatsapp-${userId}`}
                name="manager_whatsapp_number"
                type="tel"
                defaultValue={manager?.whatsapp_number ?? ""}
                maxLength={40}
                placeholder=" "
                className={`${floatingControlClass} text-left text-base`}
              />
            </FloatingField>
            <FloatingField id={`manager-phone-${userId}`} label="Phone">
              <input
                id={`manager-phone-${userId}`}
                name="manager_phone_number"
                type="tel"
                defaultValue={manager?.phone_number ?? ""}
                maxLength={40}
                placeholder=" "
                className={`${floatingControlClass} text-left text-base`}
              />
            </FloatingField>
          </div>
          <p className="mt-3 rounded-lg border border-white/[0.06] bg-black/15 px-3 py-2 text-xs leading-5 text-foreground/45">
            Leave all Manager fields empty to remove the Manager profile.
          </p>
        </section>

        {state.error && (
          <p role="alert" className="text-sm text-red-300">
            {state.error}
          </p>
        )}
        {state.success && (
          <p role="status" className="text-sm text-emerald-300">
            {state.success}
          </p>
        )}
        <div className="flex justify-end border-t border-white/[0.08] pt-4">
          <button
            type="submit"
            disabled={pending}
            className="min-h-11 w-full cursor-pointer rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-orange-950/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:min-w-40"
          >
            {pending ? "Saving profile..." : "Save profile"}
          </button>
        </div>
      </form>
    </div>
  );
}