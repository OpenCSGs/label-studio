import { cleanup, render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import i18next from "i18next";
import { HtxHeader } from "../Header";

const resources = {
  en: {
    translation: {
      labelingConfig: { templateTitles: {} },
    },
  },
  zh: {
    translation: {
      labelingConfig: {
        templateTitles: {
          "Left Breast: Density": "左乳：密度",
          "Q1:": "问题 1：",
          "Table with {key: value} pairs": "包含键值对的表格",
        },
      },
    },
  },
};

let i18nInstance;

const renderHeader = (value: string) =>
  render(
    <I18nextProvider i18n={i18nInstance}>
      <HtxHeader item={{ size: "4", style: null, _value: value, underline: false }} />
    </I18nextProvider>,
  );

describe("Header template title translation", () => {
  beforeAll(async () => {
    i18nInstance = i18next.createInstance();
    await i18nInstance.init({
      resources,
      lng: "zh",
      fallbackLng: "en",
      nsSeparator: false,
      interpolation: { escapeValue: false },
    });
    (window as any).__LABELSTUDIO_I18N__ = i18nInstance;
  });

  afterEach(() => {
    cleanup();
  });

  afterAll(() => {
    delete (window as any).__LABELSTUDIO_I18N__;
  });

  it("displays Chinese translations for titles containing ':' or '{}'", async () => {
    await i18nInstance.changeLanguage("zh");

    renderHeader("Left Breast: Density");
    expect(screen.getByText("左乳：密度")).toBeTruthy();
    cleanup();

    renderHeader("Q1:");
    expect(screen.getByText("问题 1：")).toBeTruthy();
    cleanup();

    renderHeader("Table with {key: value} pairs");
    expect(screen.getByText("包含键值对的表格")).toBeTruthy();
  });

  it("falls back to the full raw title in English", async () => {
    await i18nInstance.changeLanguage("en");

    renderHeader("Left Breast: Density");
    expect(screen.getByText("Left Breast: Density")).toBeTruthy();
    cleanup();

    renderHeader("Q1:");
    expect(screen.getByText("Q1:")).toBeTruthy();
    cleanup();

    renderHeader("Table with {key: value} pairs");
    expect(screen.getByText("Table with {key: value} pairs")).toBeTruthy();
  });
});
