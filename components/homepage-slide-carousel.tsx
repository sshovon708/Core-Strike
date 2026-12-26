"use client";

import { useEffect, useState } from "react";
import type { TransitionEvent } from "react";
import type { HomepageSlide } from "@/components/slider";

const SLIDE_INTERVAL_MS = 3500;

export default function HomepageSlideCarousel({
  slides,
}: {
  slides: HomepageSlide[];
}) {
  const hasLoop = slides.length > 1;
  const [trackIndex, setTrackIndex] = useState(hasLoop ? 1 : 0);
  const [transitionEnabled, setTransitionEnabled] = useState(true);
  const currentSlideIndex = hasLoop
    ? (trackIndex - 1 + slides.length) % slides.length
    : 0;
  const renderedSlides = hasLoop
    ? [slides[slides.length - 1], ...slides, slides[0]]
    : slides;

  useEffect(() => {
    if (
      !hasLoop ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setTrackIndex((index) => index + 1);
    }, SLIDE_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, [hasLoop]);

  useEffect(() => {
    if (transitionEnabled) return;

    let secondFrameId = 0;
    const firstFrameId = window.requestAnimationFrame(() => {
      secondFrameId = window.requestAnimationFrame(() => {
        setTransitionEnabled(true);
      });
    });

    return () => {
      window.cancelAnimationFrame(firstFrameId);
      if (secondFrameId) window.cancelAnimationFrame(secondFrameId);
    };
  }, [transitionEnabled]);

  function handleTransitionEnd(event: TransitionEvent<HTMLDivElement>) {
    if (
      event.target !== event.currentTarget ||
      event.propertyName !== "transform" ||
      !hasLoop
    ) {
      return;
    }

    if (trackIndex === slides.length + 1) {
      setTransitionEnabled(false);
      setTrackIndex(1);
    } else if (trackIndex === 0) {
      setTransitionEnabled(false);
      setTrackIndex(slides.length);
    }
  }

  return (
    <div
      aria-label="Homepage promotions"
      aria-roledescription="carousel"
      aria-live="off"
      className="relative aspect-[1.38] overflow-hidden rounded-[calc(0.75rem-1px)] border border-white/10 bg-zinc-950 sm:rounded-[calc(1rem-1px)]"
    >
      <div
        onTransitionEnd={handleTransitionEnd}
        className={`flex h-full w-full ${
          transitionEnabled
            ? "transition-transform duration-700 ease-in-out motion-reduce:transition-none"
            : "transition-none"
        }`}
        style={{ transform: `translate3d(-${trackIndex * 100}%, 0, 0)` }}
      >
        {renderedSlides.map((slide, index) => {
          const slideNumber = hasLoop
            ? (index - 1 + slides.length) % slides.length
            : index;
          const isActive = index === trackIndex;

          return (
            <a
              key={`${slide.id}-${index}`}
              href={slide.destinationUrl}
              tabIndex={isActive ? 0 : -1}
              aria-hidden={!isActive}
              aria-label={`Homepage promotion ${slideNumber + 1}`}
              className="relative h-full w-full shrink-0"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={slide.imageUrl}
                alt={`Promotion slide ${slideNumber + 1}`}
                loading={isActive ? "eager" : "lazy"}
                className="h-full w-full object-cover"
              />
            </a>
          );
        })}
      </div>
      {hasLoop && (
        <div aria-hidden="true" className="home-slide-progress">
          <span />
        </div>
      )}
      <span className="absolute bottom-3 right-3 rounded-full border border-white/20 bg-black/65 px-3 py-1.5 text-[10px] font-semibold tabular-nums text-white/90 shadow-lg backdrop-blur-md sm:bottom-4 sm:right-4">
        {currentSlideIndex + 1} / {slides.length}
      </span>
    </div>
  );
}
