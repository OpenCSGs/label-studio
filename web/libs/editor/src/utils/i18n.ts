/**
 * Editor i18n helper.
 * Editor may render in a separate React root (e.g. DataManager labeling view),
 * so useTranslation() context might not be available.
 * Use the global i18n instance set by the Label Studio app when available.
 */
import { useState, useEffect } from "react";

declare global {
  interface Window {
    __LABELSTUDIO_I18N__?: {
      t: (key: string) => string;
      on?: (e: string, cb: () => void) => void;
      off?: (e: string, cb: () => void) => void;
      language?: string;
      resolvedLanguage?: string;
    };
  }
}

export const useEditorLanguage = (): string => {
  const [, forceUpdate] = useState(0);
  const appI18n = typeof window !== "undefined" ? window.__LABELSTUDIO_I18N__ : undefined;

  useEffect(() => {
    if (appI18n?.on) {
      const handler = () => forceUpdate((n) => n + 1);
      appI18n.on("languageChanged", handler);
      return () => {
        appI18n.off?.("languageChanged", handler);
      };
    }
  }, [appI18n]);

  return appI18n?.resolvedLanguage || appI18n?.language || "";
};

export const useEditorT = (): ((key: string, options?: Record<string, unknown>) => string) => {
  const [, forceUpdate] = useState(0);
  const appI18n = typeof window !== "undefined" ? window.__LABELSTUDIO_I18N__ : undefined;

  useEffect(() => {
    if (appI18n?.on) {
      const handler = () => forceUpdate((n) => n + 1);
      appI18n.on("languageChanged", handler);
      return () => {
        appI18n.off?.("languageChanged", handler);
      };
    }
  }, [appI18n]);

  return (key: string, options?: Record<string, unknown>) => {
    if (appI18n?.t) return (appI18n.t as any)(key, options);
    if (options && typeof options.defaultValue === "string") return options.defaultValue;
    return key;
  };
};

/**
 * Non-hook translation helper for use outside of React components
 * (e.g. MST model views/getters such as tool `viewTooltip`).
 * Reads from the app's global i18n instance when available,
 * otherwise falls back to the key (or provided defaultValue).
 */
export const editorT = (key: string, options?: Record<string, unknown>): string => {
  const appI18n = typeof window !== "undefined" ? window.__LABELSTUDIO_I18N__ : undefined;
  if (appI18n?.t) return (appI18n.t as any)(key, options);
  if (options && typeof options.defaultValue === "string") return options.defaultValue as string;
  return key;
};
