"use client";

import type { CountryLocaleInfo } from "@/lib/locale/country-map";

const GREETINGS: Record<string, string> = {
  es: "¡Hola!",
  fr: "Salut !",
  de: "Hallo!",
  it: "Ciao!",
  pt: "Olá!",
  hi: "नमस्ते!",
  ur: "ہیلو!",
  ar: "مرحبا!",
  ja: "こんにちは！",
  zh: "你好！",
  ko: "안녕하세요!",
  nl: "Hallo!",
  ru: "Привет!",
  tr: "Merhaba!",
};

function greetingFor(bcp47: string): string {
  return GREETINGS[bcp47.split("-")[0]] ?? "Hello!";
}

type LocaleGreetingBannerProps = {
  locale: CountryLocaleInfo;
  onChoose: (choice: "local" | "english") => void;
};

export function LocaleGreetingBanner({ locale, onChoose }: LocaleGreetingBannerProps) {
  return (
    <div
      role="status"
      className="mx-auto mb-6 flex w-full max-w-xl flex-col items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4 text-center backdrop-blur-xl sm:flex-row sm:justify-between sm:text-left"
    >
      <p className="font-body text-sm text-[#e5e5e7]">
        {greetingFor(locale.bcp47)} Would you prefer to chat in{" "}
        {locale.languageName} ({locale.languageNative}) or English?
      </p>
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          onClick={() => onChoose("local")}
          className="rounded-full bg-[#fd4766] px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-black"
        >
          {locale.languageNative}
        </button>
        <button
          type="button"
          onClick={() => onChoose("english")}
          className="rounded-full border border-white/15 px-4 py-1.5 text-sm font-medium text-[#a0a0a5] transition-colors hover:text-white"
        >
          English
        </button>
      </div>
    </div>
  );
}
