import i18n from "./i18n";
import zhTranslations from "../locales/zh.json";

const specialTemplateTitles = [
  "Left Breast: BI-RADS Classification",
  "Left Breast: Density",
  "Left Breast: Findings (Optional)",
  "Right Breast: BI-RADS Classification",
  "Right Breast: Density",
  "Right Breast: Findings (Optional)",
  "Q1:",
  "A1:",
  "Q2:",
  "A2:",
  "Q3:",
  "A3:",
  "Q4:",
  "A4:",
  "Set how likely it is that these images represent the same thing:",
  "Table with {key: value} pairs",
];

describe("config/i18n template title lookup", () => {
  afterAll(async () => {
    await i18n.changeLanguage("en");
  });

  it("resolves all Chinese template titles containing ':' or '{}'", async () => {
    await i18n.changeLanguage("zh");
    const templateTitles = (zhTranslations as any).labelingConfig.templateTitles;

    for (const title of specialTemplateTitles) {
      const key = `labelingConfig.templateTitles.${title}`;
      expect(i18n.t(key)).toBe(templateTitles[title]);
    }
  });

  it("returns the full key in English so callers fall back to the raw title", async () => {
    await i18n.changeLanguage("en");

    for (const title of specialTemplateTitles) {
      const key = `labelingConfig.templateTitles.${title}`;
      const translated = i18n.t(key);
      expect(translated).toBe(key);
      expect(translated === key ? title : translated).toBe(title);
    }
  });
});
