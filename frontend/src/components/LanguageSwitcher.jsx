import { Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import {
  SUPPORTED_LANGUAGES,
  getLanguageMeta,
  normalizeLanguageCode,
} from "../i18n/languages";
import "./LanguageSwitcher.css";

function LanguageSwitcher({ className = "", variant = "default" }) {
  const { i18n, t } = useTranslation();
  const currentCode = normalizeLanguageCode(
    i18n.resolvedLanguage || i18n.language
  );
  const currentLang = getLanguageMeta(currentCode);

  const handleLanguageChange = (nextCode) => {
    const normalized = normalizeLanguageCode(nextCode);
    if (normalized !== currentCode) {
      i18n.changeLanguage(normalized);
    }
  };

  return (
    <div className={`language-switcher language-switcher--${variant} ${className}`.trim()}>
      <Select value={currentCode} onValueChange={handleLanguageChange}>
        <SelectTrigger
          className="language-switcher__trigger"
          aria-label={t("language.selectLabel")}
          data-testid="language-switcher"
        >
          <span className="language-switcher__value-wrap">
            <Languages
              className="language-switcher__icon"
              size={16}
              strokeWidth={2}
              aria-hidden="true"
            />
            <SelectValue aria-label={currentLang.nativeName}>
              {currentLang.nativeName}
            </SelectValue>
          </span>
        </SelectTrigger>
        <SelectContent align="end">
          <SelectGroup>
            <SelectLabel>{t("language.menuHeading")}</SelectLabel>
            {SUPPORTED_LANGUAGES.map((lang) => (
              <SelectItem key={lang.code} value={lang.code}>
                <span className="language-switcher__option" lang={lang.code}>
                  {lang.nativeName}
                </span>
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}

export default LanguageSwitcher;
