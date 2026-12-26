
import HomepageSlideCarousel from "@/components/homepage-slide-carousel";

export type HomepageSlide = {
  id: string;
  imageUrl: string;
  destinationUrl: string;
};

function EmptyPromotion({ message }: { message?: string }) {
  return (
    <div
      role="status"
      aria-label={message ?? "No promotions are available right now"}
      className="home-slide-empty home-slide-empty--integrated"
    >
      <div aria-hidden="true" className="home-slide-reticle">
        <span />
        <img
          src="/core-strike-esports-logo.svg"
          alt=""
          width={6766}
          height={2508}
          className="home-slide-brandmark"
          decoding="async"
        />
      </div>
      <div className="home-slide-empty-copy">
        <p className="text-[9px] font-bold tracking-[0.26em] text-orange-200/75 sm:text-[10px]">
          CORE STRIKE ESPORTS ORG.
        </p>
        <h2 className="mt-4 text-2xl font-black leading-[1.15] tracking-[-0.03em] text-white sm:text-3xl lg:text-4xl">
          THE ARENA
          <br />
          <span>IS YOURS.</span>
        </h2>
        {message && (
          <p className="mt-3 max-w-xs text-xs leading-6 text-rose-200/80 sm:text-sm">
            {message}
          </p>
        )}
      </div>
      <span className="home-slide-empty-badge">
        <span aria-hidden="true" className="home-pulse-dot" />
        READY FOR THE NEXT DROP
      </span>
    </div>
  );
}

export default function Slider({
  slides,
  loadError,
}: {
  slides: HomepageSlide[];
  loadError?: string;
}) {
  return (
    <div className="w-full">
      {loadError ? (
        <EmptyPromotion message={loadError} />
      ) : slides.length ? (
        <div className="home-slide-frame rounded-xl p-px sm:rounded-2xl">
          <HomepageSlideCarousel
            key={slides.map((slide) => slide.id).join(":")}
            slides={slides}
          />
        </div>
      ) : (
        <EmptyPromotion />
      )}
    </div>
  );
}
