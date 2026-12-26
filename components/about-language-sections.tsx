"use client";

import { useState } from "react";
import AboutOverview from "@/components/about-overview";
import AboutPeople from "@/components/about-people";
import AboutPlatform from "@/components/about-platform";

export default function AboutLanguageSections() {
  const [language, setLanguage] = useState<"bn" | "en">("bn");

  function toggleLanguage() {
    setLanguage((current) => current === "bn" ? "en" : "bn");
  }

  return (
    <>
      <AboutPlatform language={language} onToggle={toggleLanguage} />
      <AboutOverview language={language} />
      <AboutPeople language={language} />
    </>
  );
}
