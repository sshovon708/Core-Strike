"use client";

import { useActionState, useState } from "react";
import {
  addHomepageSlideAction,
  manageHomepageSlideAction,
  type HomepageSlideActionState,
} from "@/app/admin/homepage/slides/actions";
import { MAX_IMAGE_UPLOAD_BYTES } from "@/lib/image-upload";
import {
  adminButtonClass,
  adminFieldClass,
} from "@/components/admin-workspace-ui";

type HomepageSlide = {
  id: string;
  image_url: string;
  destination_url: string;
  position: number;
  is_active: boolean;
};

const initialState: HomepageSlideActionState = {};
const MAX_SLIDES = 5;

export default function AdminHomepageSlides({
  slides,
}: {
  slides: HomepageSlide[];
}) {
  const [state, formAction, pending] = useActionState(
    addHomepageSlideAction,
    initialState
  );
  const [fileError, setFileError] = useState("");
  const isFull = slides.length >= MAX_SLIDES;

  return (
    <>
      <form action={formAction} className="mt-6">
        <section className="admin-management-section">
          <header className="admin-management-section-header">
            <div>
              <p>Slide setup · {slides.length}/{MAX_SLIDES}</p>
              <h2>Add a slide</h2>
            </div>
            <span>{slides.length >= MAX_SLIDES ? "Limit reached" : `${MAX_SLIDES - slides.length} available`}</span>
          </header>
          <div className="mt-5 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
            <label className="block text-xs font-medium text-foreground/60">
              Slide image
              <input
                name="image"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                required
                disabled={isFull || pending}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  setFileError(
                    file && file.size > MAX_IMAGE_UPLOAD_BYTES
                      ? "Slide image size must be 100 KB or less."
                      : ""
                  );
                }}
                className={`${adminFieldClass} file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs`}
              />
              <span className="mt-2 block text-[11px] leading-5 text-foreground/40">
                PNG, JPEG, or WebP · 100 KB maximum · 16:9 works best (the image is cropped to fit).
              </span>
            </label>
            <label className="block text-xs font-medium text-foreground/60">
              Destination hyperlink
              <input
                name="destination_url"
                type="url"
                required
                maxLength={2048}
                disabled={isFull || pending}
                placeholder="https://example.com"
                className={adminFieldClass}
              />
              <span className="mt-2 block text-[11px] leading-5 text-foreground/40">
                Clicking the slide opens this link in the current tab.
              </span>
            </label>
          </div>
          {isFull && (
            <p className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] p-3 text-xs text-amber-100/80">
              The slider is full. Delete a slide before adding another.
            </p>
          )}
          {fileError && (
            <p role="alert" className="mt-4 text-sm text-red-300">
              {fileError}
            </p>
          )}
          {state.error && (
            <p role="alert" className="mt-4 text-sm text-red-300">
              {state.error}
            </p>
          )}
          {state.success && (
            <p role="status" className="mt-4 text-sm text-emerald-300">
              {state.success}
            </p>
          )}
          <button
            type="submit"
            disabled={isFull || pending || Boolean(fileError)}
            className={`${adminButtonClass} mt-5 w-full sm:w-auto`}
          >
            {pending ? "Uploading..." : "Add and activate slide"}
          </button>
        </section>
      </form>

      <section className="admin-management-section mt-6">
        <header className="admin-management-section-header">
          <div>
            <p>Homepage content</p>
            <h2>Current slides</h2>
          </div>
          <span>{slides.length} active items</span>
        </header>
        {slides.length ? (
          <ol className="space-y-3">
            {slides.map((slide, index) => (
              <AdminHomepageSlideRow
                key={slide.id}
                slide={slide}
                isFirst={index === 0}
                isLast={index === slides.length - 1}
              />
            ))}
          </ol>
        ) : (
          <div className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-foreground/45">
            No slides configured. Add a real promotion to activate the homepage slider.
          </div>
        )}
      </section>
    </>
  );
}

function AdminHomepageSlideRow({
  slide,
  isFirst,
  isLast,
}: {
  slide: HomepageSlide;
  isFirst: boolean;
  isLast: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    manageHomepageSlideAction,
    initialState
  );

  return (
    <li className="rounded-lg border border-white/[0.08] bg-[#111217] p-3 sm:p-4">
      <div className="grid gap-4 sm:grid-cols-[180px_minmax(0,1fr)]">
        <div className="aspect-video overflow-hidden rounded-lg border border-white/10 bg-zinc-950">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={slide.image_url}
            alt={`Homepage promotion ${slide.position}`}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-foreground/65">
              Slide {slide.position}
            </span>
            <span
              className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                slide.is_active
                  ? "border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-200"
                  : "border-white/10 bg-white/[0.03] text-foreground/45"
              }`}
            >
              {slide.is_active ? "Active" : "Inactive"}
            </span>
          </div>
          <a
            href={slide.destination_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 block break-all text-xs text-orange-200 underline decoration-orange-200/20 underline-offset-4"
          >
            {slide.destination_url}
          </a>
          <form action={formAction} className="mt-4 flex flex-wrap gap-2">
            <input type="hidden" name="slide_id" value={slide.id} />
            <button
              type="submit"
              name="operation"
              value="move-up"
              disabled={pending || isFirst}
              aria-label={`Move slide ${slide.position} up`}
              className={`${adminButtonClass} px-3 py-2 text-xs`}
            >
              Move up
            </button>
            <button
              type="submit"
              name="operation"
              value="move-down"
              disabled={pending || isLast}
              aria-label={`Move slide ${slide.position} down`}
              className={`${adminButtonClass} px-3 py-2 text-xs`}
            >
              Move down
            </button>
            <button
              type="submit"
              name="operation"
              value={slide.is_active ? "deactivate" : "activate"}
              disabled={pending}
              className={`${adminButtonClass} px-3 py-2 text-xs`}
            >
              {slide.is_active ? "Deactivate" : "Activate"}
            </button>
            <button
              type="submit"
              name="operation"
              value="delete"
              disabled={pending}
              onClick={(event) => {
                if (!window.confirm("Delete this slide and its uploaded image?")) {
                  event.preventDefault();
                }
              }}
              className="rounded-xl border border-red-400/20 px-3 py-2 text-xs font-semibold text-red-200 transition hover:border-red-400/40 hover:bg-red-400/[0.06] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Delete
            </button>
          </form>
          {state.error && (
            <p role="alert" className="mt-3 text-xs text-red-300">
              {state.error}
            </p>
          )}
          {state.success && (
            <p role="status" className="mt-3 text-xs text-emerald-300">
              {state.success}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}
