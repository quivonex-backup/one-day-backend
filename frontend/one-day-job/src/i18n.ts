
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import en from "./locales/en.json";
import mr from "./locales/mr.json";
import hi from "./locales/hi.json";

const savedLanguage = localStorage.getItem(
  "onedaywork_language"
);

const supportedLanguages = ["en", "mr", "hi"];

const defaultLanguage =
  savedLanguage &&
  supportedLanguages.includes(savedLanguage)
    ? savedLanguage
    : "en";

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      mr: { translation: mr },
      hi: { translation: hi },
    },

    lng: defaultLanguage,
    fallbackLng: "en",

    interpolation: {
      escapeValue: false,
    },

    react: {
      useSuspense: false,
    },
  });

i18n.on("languageChanged", (language) => {
  localStorage.setItem(
    "onedaywork_language",
    language
  );

  document.documentElement.lang = language;
});

document.documentElement.lang = defaultLanguage;

export default i18n;
