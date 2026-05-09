import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "@/locales/en.json";
import tr from "@/locales/tr.json";
import ar from "@/locales/ar.json";

const stored = typeof window !== "undefined" ? localStorage.getItem("lang") : null;
const initialLang = stored || "en";

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    tr: { translation: tr },
    ar: { translation: ar },
  },
  lng: initialLang,
  fallbackLng: "en",
  returnEmptyString: false,
  interpolation: { escapeValue: false },
});

const RTL_LANGS = new Set(["ar", "he", "fa", "ur"]);

const applyDirection = (lng: string) => {
  if (typeof document === "undefined") return;
  const dir = RTL_LANGS.has(lng) ? "rtl" : "ltr";
  document.documentElement.setAttribute("dir", dir);
  document.documentElement.setAttribute("lang", lng);
};

applyDirection(initialLang);
i18n.on("languageChanged", applyDirection);

export default i18n;