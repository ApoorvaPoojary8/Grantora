import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  SUPPORTED_LANGUAGE_CODES,
  getStoredLanguage,
  normalizeLanguageCode,
} from "./languages";

import en from "./locales/en.json";
import hi from "./locales/hi.json";
import bn from "./locales/bn.json";
import mr from "./locales/mr.json";
import te from "./locales/te.json";
import kn from "./locales/kn.json";
import ta from "./locales/ta.json";
import ml from "./locales/ml.json";
import gu from "./locales/gu.json";
import pa from "./locales/pa.json";

const resources = {
  en: { translation: en },
  hi: { translation: hi },
  bn: { translation: bn },
  mr: { translation: mr },
  te: { translation: te },
  kn: { translation: kn },
  ta: { translation: ta },
  ml: { translation: ml },
  gu: { translation: gu },
  pa: { translation: pa },
};

function syncDocumentLanguage(code) {
  const normalized = normalizeLanguageCode(code);
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, normalized);
    localStorage.setItem("i18nextLng", normalized);
  } catch {
    // Ignore storage quota or private browsing errors
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = normalized;
    document.documentElement.setAttribute("data-language", normalized);
  }
}

const initialLanguage = getStoredLanguage();

i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage,
  fallbackLng: DEFAULT_LANGUAGE,
  supportedLngs: SUPPORTED_LANGUAGE_CODES,
  load: "languageOnly",
  interpolation: {
    escapeValue: false,
  },
  react: {
    useSuspense: false,
  },
});

syncDocumentLanguage(initialLanguage);

i18n.on("languageChanged", (lng) => {
  syncDocumentLanguage(lng);
});

export default i18n;
