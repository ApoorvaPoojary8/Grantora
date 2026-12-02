export const LANGUAGE_STORAGE_KEY = "grantora_language";
export const DEFAULT_LANGUAGE = "en";

export const SUPPORTED_LANGUAGES = [
  { code: "en", nativeName: "English", englishName: "English", locale: "en-IN" },
  { code: "hi", nativeName: "हिन्दी", englishName: "Hindi", locale: "hi-IN" },
  { code: "bn", nativeName: "বাংলা", englishName: "Bengali", locale: "bn-IN" },
  { code: "mr", nativeName: "मराठी", englishName: "Marathi", locale: "mr-IN" },
  { code: "te", nativeName: "తెలుగు", englishName: "Telugu", locale: "te-IN" },
  { code: "kn", nativeName: "ಕನ್ನಡ", englishName: "Kannada", locale: "kn-IN" },
  { code: "ta", nativeName: "தமிழ்", englishName: "Tamil", locale: "ta-IN" },
  { code: "ml", nativeName: "മലയാളം", englishName: "Malayalam", locale: "ml-IN" },
  { code: "gu", nativeName: "ગુજરાતી", englishName: "Gujarati", locale: "gu-IN" },
  { code: "pa", nativeName: "ਪੰਜਾਬੀ", englishName: "Punjabi", locale: "pa-IN" },
];

export const SUPPORTED_LANGUAGE_CODES = SUPPORTED_LANGUAGES.map((lang) => lang.code);

export function normalizeLanguageCode(code) {
  if (!code || typeof code !== "string") return DEFAULT_LANGUAGE;
  const base = code.trim().toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_LANGUAGE_CODES.includes(base) ? base : DEFAULT_LANGUAGE;
}

export function getStoredLanguage() {
  try {
    const saved =
      localStorage.getItem(LANGUAGE_STORAGE_KEY) ||
      localStorage.getItem("i18nextLng");
    return normalizeLanguageCode(saved);
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

export function getLanguageMeta(code) {
  const normalized = normalizeLanguageCode(code);
  return (
    SUPPORTED_LANGUAGES.find((lang) => lang.code === normalized) ||
    SUPPORTED_LANGUAGES[0]
  );
}
