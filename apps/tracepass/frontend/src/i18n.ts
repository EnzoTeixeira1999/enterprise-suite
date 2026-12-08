import { english } from "./messages.en";

export type Language = "pt" | "en";

const storageKey = "tracepass.language";
const requested = new URLSearchParams(window.location.search).get("lang");

function preferredLanguage(): Language {
  const explicit = requested === "en" || requested === "pt" ? requested : null;
  try {
    if (explicit) localStorage.setItem(storageKey, explicit);
    return explicit ?? (localStorage.getItem(storageKey) === "en" ? "en" : "pt");
  } catch {
    return explicit ?? "pt";
  }
}

export const language = preferredLanguage();
export const locale = language === "en" ? "en-US" : "pt-BR";

export function t(portuguese: string): string {
  if (language === "pt") return portuguese;
  const key = portuguese.trim();
  if (!key || !Object.hasOwn(english, key)) return portuguese;
  return portuguese.replace(key, () => english[key]);
}

export function msg(parts: TemplateStringsArray, ...values: unknown[]): string {
  const key = parts.reduce((message, part, index) => message + (index ? "[[[" + index + "]]]" : "") + part, "");
  return t(key).replace(/\[\[\[(\d+)\]\]\]/g, (_, index: string) => String(values[Number(index) - 1]));
}

export function languageHref(href: string, selected = language): string {
  if (window.location.protocol === "file:") return href;
  const url = new URL(href, window.location.href);
  url.searchParams.set("lang", selected);
  return url.origin === window.location.origin ? url.pathname + url.search + url.hash : url.href;
}
