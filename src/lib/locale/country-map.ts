export type CountryLocaleInfo = {
  countryCode: string;
  country: string;
  /** English name, e.g. "Spanish" — used in the system prompt and UI copy. */
  languageName: string;
  /** Name in its own language, e.g. "Español" — used in the greeting prompt. */
  languageNative: string;
  /** BCP-47 tag for Web Speech API STT (SpeechRecognition.lang). */
  bcp47: string;
  /** Edge-TTS voice name (msedge-tts, this app's actual TTS engine — not
   * ElevenLabs, which isn't integrated here). */
  ttsVoice: string;
};

export const DEFAULT_LOCALE: CountryLocaleInfo = {
  countryCode: "US",
  country: "United States",
  languageName: "English",
  languageNative: "English",
  bcp47: "en-US",
  // Indian-English neural voice — Edge TTS has no Pakistani-English voice,
  // so this is the closest South Asian English accent for the default/
  // fallback English experience (chosen over en-US-AriaNeural).
  ttsVoice: "en-IN-NeerjaNeural",
};

/**
 * Countries whose default spoken language is English — no greeting/language
 * choice needed, the site is already in the visitor's language.
 */
const ENGLISH_SPEAKING_COUNTRIES = new Set([
  "US", "GB", "AU", "NZ", "IE", "CA", "ZA",
]);

export const COUNTRY_LOCALE_MAP: Record<string, CountryLocaleInfo> = {
  US: DEFAULT_LOCALE,
  GB: {
    countryCode: "GB", country: "United Kingdom",
    languageName: "English", languageNative: "English",
    bcp47: "en-GB", ttsVoice: "en-GB-SoniaNeural",
  },
  AU: {
    countryCode: "AU", country: "Australia",
    languageName: "English", languageNative: "English",
    bcp47: "en-AU", ttsVoice: "en-AU-NatashaNeural",
  },
  ES: {
    countryCode: "ES", country: "Spain",
    languageName: "Spanish", languageNative: "Español",
    bcp47: "es-ES", ttsVoice: "es-ES-ElviraNeural",
  },
  MX: {
    countryCode: "MX", country: "Mexico",
    languageName: "Spanish", languageNative: "Español",
    bcp47: "es-MX", ttsVoice: "es-MX-DaliaNeural",
  },
  FR: {
    countryCode: "FR", country: "France",
    languageName: "French", languageNative: "Français",
    bcp47: "fr-FR", ttsVoice: "fr-FR-DeniseNeural",
  },
  DE: {
    countryCode: "DE", country: "Germany",
    languageName: "German", languageNative: "Deutsch",
    bcp47: "de-DE", ttsVoice: "de-DE-KatjaNeural",
  },
  IT: {
    countryCode: "IT", country: "Italy",
    languageName: "Italian", languageNative: "Italiano",
    bcp47: "it-IT", ttsVoice: "it-IT-ElsaNeural",
  },
  PT: {
    countryCode: "PT", country: "Portugal",
    languageName: "Portuguese", languageNative: "Português",
    bcp47: "pt-PT", ttsVoice: "pt-PT-RaquelNeural",
  },
  BR: {
    countryCode: "BR", country: "Brazil",
    languageName: "Portuguese", languageNative: "Português",
    bcp47: "pt-BR", ttsVoice: "pt-BR-FranciscaNeural",
  },
  // India is linguistically plural — Hindi is the most widely spoken first
  // language, but English is an official language and common in business
  // contexts. Defaulting to Hindi per the requested PK/IN mapping; the
  // greeting always offers an explicit English option either way.
  IN: {
    countryCode: "IN", country: "India",
    languageName: "Hindi", languageNative: "हिन्दी",
    bcp47: "hi-IN", ttsVoice: "hi-IN-SwaraNeural",
  },
  PK: {
    countryCode: "PK", country: "Pakistan",
    languageName: "Urdu", languageNative: "اردو",
    bcp47: "ur-PK", ttsVoice: "ur-PK-UzmaNeural",
  },
  SA: {
    countryCode: "SA", country: "Saudi Arabia",
    languageName: "Arabic", languageNative: "العربية",
    bcp47: "ar-SA", ttsVoice: "ar-SA-ZariyahNeural",
  },
  AE: {
    countryCode: "AE", country: "United Arab Emirates",
    languageName: "Arabic", languageNative: "العربية",
    bcp47: "ar-AE", ttsVoice: "ar-AE-FatimaNeural",
  },
  JP: {
    countryCode: "JP", country: "Japan",
    languageName: "Japanese", languageNative: "日本語",
    bcp47: "ja-JP", ttsVoice: "ja-JP-NanamiNeural",
  },
  CN: {
    countryCode: "CN", country: "China",
    languageName: "Chinese", languageNative: "中文",
    bcp47: "zh-CN", ttsVoice: "zh-CN-XiaoxiaoNeural",
  },
  KR: {
    countryCode: "KR", country: "South Korea",
    languageName: "Korean", languageNative: "한국어",
    bcp47: "ko-KR", ttsVoice: "ko-KR-SunHiNeural",
  },
  NL: {
    countryCode: "NL", country: "Netherlands",
    languageName: "Dutch", languageNative: "Nederlands",
    bcp47: "nl-NL", ttsVoice: "nl-NL-FennaNeural",
  },
  RU: {
    countryCode: "RU", country: "Russia",
    languageName: "Russian", languageNative: "Русский",
    bcp47: "ru-RU", ttsVoice: "ru-RU-SvetlanaNeural",
  },
  TR: {
    countryCode: "TR", country: "Turkey",
    languageName: "Turkish", languageNative: "Türkçe",
    bcp47: "tr-TR", ttsVoice: "tr-TR-EmelNeural",
  },
};

export function getLocaleForCountry(countryCode: string): CountryLocaleInfo {
  const code = countryCode.toUpperCase();
  return COUNTRY_LOCALE_MAP[code] ?? { ...DEFAULT_LOCALE, countryCode: code };
}

export function isEnglishSpeaking(countryCode: string): boolean {
  return ENGLISH_SPEAKING_COUNTRIES.has(countryCode.toUpperCase());
}
