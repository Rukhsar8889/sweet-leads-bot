"use client";

import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_LOCALE,
  getLocaleForCountry,
  isEnglishSpeaking,
  type CountryLocaleInfo,
} from "@/lib/locale/country-map";

const CHOICE_KEY = "sweet-leads-bot:locale-choice"; // "local" | "english"
const COUNTRY_KEY = "sweet-leads-bot:locale-country";

type LocaleChoice = "local" | "english";

type IpApiResponse = {
  country_code?: string;
  country_name?: string;
};

async function detectCountry(): Promise<CountryLocaleInfo | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    // ipapi.co: no API key needed for reasonable free-tier volume, CORS-enabled.
    const res = await fetch("https://ipapi.co/json/", {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return null;

    const data = (await res.json()) as IpApiResponse;
    if (!data.country_code) return null;

    const locale = getLocaleForCountry(data.country_code);
    return data.country_name ? { ...locale, country: data.country_name } : locale;
  } catch {
    // Third-party geolocation failing should never block the page — the
    // visitor just gets the English default, same as if detection were off.
    return null;
  }
}

export function useLocale() {
  const [detected, setDetected] = useState<CountryLocaleInfo | null>(null);
  const [active, setActive] = useState<CountryLocaleInfo>(DEFAULT_LOCALE);
  const [showGreeting, setShowGreeting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const storedChoice = localStorage.getItem(CHOICE_KEY) as LocaleChoice | null;
    const storedCountry = localStorage.getItem(COUNTRY_KEY);

    if (storedChoice && storedCountry) {
      const locale = getLocaleForCountry(storedCountry);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActive(storedChoice === "local" ? locale : { ...DEFAULT_LOCALE, country: locale.country, countryCode: locale.countryCode });
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    detectCountry().then((locale) => {
      if (cancelled) return;
      if (locale && !isEnglishSpeaking(locale.countryCode)) {
        setDetected(locale);
        setShowGreeting(true);
      } else if (locale) {
        setActive(locale);
      }
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const choose = useCallback(
    (choice: LocaleChoice) => {
      if (!detected) return;
      const resolved: CountryLocaleInfo =
        choice === "local"
          ? detected
          : { ...DEFAULT_LOCALE, country: detected.country, countryCode: detected.countryCode };
      setActive(resolved);
      setShowGreeting(false);
      localStorage.setItem(CHOICE_KEY, choice);
      localStorage.setItem(COUNTRY_KEY, detected.countryCode);
    },
    [detected],
  );

  return { active, detected, showGreeting, isLoading, choose };
}
