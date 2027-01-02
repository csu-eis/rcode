import { resolveLocaleSelection } from "@t3tools/client-runtime/locales";
import { DEFAULT_CLIENT_LANGUAGE } from "@t3tools/contracts/settings";
import { getNativeLocales } from "gt-react-native";

import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "./locales";

/** The catalog and number format for the saved `language`. */
export const savedLanguageLocales = (language: string | undefined) =>
  resolveLocaleSelection(
    language ?? DEFAULT_CLIENT_LANGUAGE,
    getNativeLocales(),
    SUPPORTED_LOCALES,
    DEFAULT_LOCALE,
  );
