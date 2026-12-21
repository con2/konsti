import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import { beforeEach } from "vitest";
import { eventConfig } from "shared/config/eventConfig";
import { sentryConfig } from "shared/config/sentryConfig";
import { clientConfig } from "client/config/clientConfig";
import { getIconLibrary } from "client/utils/icons";

// Icons
getIconLibrary();

// Translations
// eslint-disable-next-line @typescript-eslint/no-floating-promises
i18next.use(initReactI18next).init({
  lng: "en",
  fallbackLng: "en",
  debug: false,
  resources: {
    en: {},
  },
  interpolation: {
    escapeValue: false,
  },
});

beforeEach(() => {
  clientConfig.reset();
  sentryConfig.reset();
  eventConfig.reset();
});
