import { getLanguageMeta } from "./languages";

export function getActiveLocale(language) {
  return getLanguageMeta(language).locale;
}

export function formatLocalizedDate(value, language) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString(getActiveLocale(language));
}

export function formatLocalizedDateTime(value, language) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(getActiveLocale(language));
}

export function formatINR(value, language, options = {}) {
  return new Intl.NumberFormat(getActiveLocale(language), {
    style: "currency",
    currency: "INR",
    ...options,
  }).format(value || 0);
}

export function translateEnum(t, group, value, fallback) {
  if (!value) return fallback ?? "—";
  const key = `enums.${group}.${value}`;
  const translated = t(key, { defaultValue: "" });
  if (translated) return translated;
  if (fallback !== undefined) return fallback;
  return String(value).replaceAll("_", " ");
}

export function translateRole(t, role) {
  if (!role) return "";
  return t(`roles.${role}`, { defaultValue: role });
}
