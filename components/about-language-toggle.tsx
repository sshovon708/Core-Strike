"use client";

export default function AboutLanguageToggle({
  language,
  onToggle,
}: {
  language: "bn" | "en";
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={language === "bn" ? "Switch from Bangla to English" : "Switch from English to Bangla"}
      aria-pressed={language === "en"}
      className="inline-flex shrink-0 items-center rounded-full border border-orange-400/20 bg-orange-400/[0.06] px-3 py-1.5 text-[10px] font-semibold tracking-wider text-orange-200 transition hover:bg-orange-400/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/70"
    >
      {language === "bn" ? "BN → EN" : "EN → BN"}
    </button>
  );
}
