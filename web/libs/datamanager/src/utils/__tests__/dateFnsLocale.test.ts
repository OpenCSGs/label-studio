import { act, renderHook } from "@testing-library/react";
import enUS from "date-fns/locale/en-US";
import zhCN from "date-fns/locale/zh-CN";
import { formatTableDateTime, getAppDateFnsLocale, isAppChinese, useIsAppChinese } from "../dateFnsLocale";

const setAppI18n = (value: unknown) => {
  (window as any).__LABELSTUDIO_I18N__ = value;
};

const sampleDate = new Date(2026, 11, 30, 9, 5, 7);

describe("dateFnsLocale", () => {
  afterEach(() => {
    delete (window as any).__LABELSTUDIO_I18N__;
  });

  describe("getAppDateFnsLocale", () => {
    it("returns enUS when there is no app i18n instance or language is English", () => {
      expect(getAppDateFnsLocale()).toBe(enUS);

      setAppI18n({ language: "en" });
      expect(getAppDateFnsLocale()).toBe(enUS);

      setAppI18n({ language: "en-US", resolvedLanguage: "en" });
      expect(getAppDateFnsLocale()).toBe(enUS);
    });

    it("returns zhCN for zh and zh-CN languages, including resolvedLanguage", () => {
      setAppI18n({ language: "zh" });
      expect(getAppDateFnsLocale()).toBe(zhCN);

      setAppI18n({ language: "zh-CN" });
      expect(getAppDateFnsLocale()).toBe(zhCN);

      setAppI18n({ language: "en", resolvedLanguage: "zh-CN" });
      expect(getAppDateFnsLocale()).toBe(zhCN);
    });
  });

  describe("isAppChinese", () => {
    it("detects Chinese languages and handles missing language", () => {
      expect(isAppChinese()).toBe(false);

      setAppI18n({ language: "en" });
      expect(isAppChinese()).toBe(false);

      setAppI18n({ language: "zh" });
      expect(isAppChinese()).toBe(true);

      setAppI18n({ language: "zh-CN" });
      expect(isAppChinese()).toBe(true);

      setAppI18n({ language: "en", resolvedLanguage: "zh" });
      expect(isAppChinese()).toBe(true);

      setAppI18n({});
      expect(isAppChinese()).toBe(false);
    });
  });

  describe("formatTableDateTime", () => {
    it("uses the English format for English languages", () => {
      setAppI18n({ language: "en" });
      expect(formatTableDateTime(sampleDate)).toBe("Dec 30 2026, 09:05:07");
    });

    it("uses the Chinese format for zh and zh-CN languages", () => {
      setAppI18n({ language: "zh" });
      expect(formatTableDateTime(sampleDate)).toBe("2026年12月30日 09:05:07");

      setAppI18n({ language: "zh-CN" });
      expect(formatTableDateTime(sampleDate)).toBe("2026年12月30日 09:05:07");
    });
  });

  describe("useIsAppChinese", () => {
    it("updates on languageChanged and unsubscribes on unmount", () => {
      const listeners = new Set<() => void>();
      const mockI18n = {
        language: "en",
        resolvedLanguage: "en",
        on: jest.fn((event: string, callback: () => void) => {
          if (event === "languageChanged") listeners.add(callback);
        }),
        off: jest.fn((event: string, callback: () => void) => {
          if (event === "languageChanged") listeners.delete(callback);
        }),
      };
      setAppI18n(mockI18n);

      const { result, unmount } = renderHook(() => useIsAppChinese());

      expect(result.current).toBe(false);
      expect(mockI18n.on).toHaveBeenCalledWith("languageChanged", expect.any(Function));

      act(() => {
        mockI18n.language = "zh-CN";
        mockI18n.resolvedLanguage = "zh-CN";
        listeners.forEach((listener) => listener());
      });
      expect(result.current).toBe(true);

      act(() => {
        mockI18n.language = "en";
        mockI18n.resolvedLanguage = "en";
        listeners.forEach((listener) => listener());
      });
      expect(result.current).toBe(false);

      unmount();
      expect(mockI18n.off).toHaveBeenCalledWith("languageChanged", expect.any(Function));
      expect(listeners.size).toBe(0);
    });
  });
});
