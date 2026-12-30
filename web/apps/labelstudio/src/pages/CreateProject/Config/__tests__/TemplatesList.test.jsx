import { cleanup, render, screen } from "@testing-library/react";
import i18n from "../../../../config/i18n";
import { TemplatesList } from "../TemplatesList";

jest.mock("../Config.scss", () => ({}));

jest.mock("../../../../components", () => {
  const React = require("react");
  return { Spinner: () => React.createElement("div", null, "loading") };
});

jest.mock("@humansignal/icons", () => {
  const React = require("react");
  return { IconInfo: () => React.createElement("svg") };
});

jest.mock("@humansignal/ui", () => {
  const React = require("react");
  return {
    Button: ({ children, ...props }) => React.createElement("button", props, children),
    EnterpriseBadge: () => React.createElement("span"),
  };
});

jest.mock("../../../../providers/ApiProvider", () => ({
  useAPI: () => ({
    callApi: () =>
      Promise.resolve({
        groups: ["group1"],
        templates: [
          { title: "Left Breast: Density", group: "group1", image: "" },
          { title: "Q1:", group: "group1", image: "" },
          { title: "Table with {key: value} pairs", group: "group1", image: "" },
        ],
      }),
  }),
}));

const renderList = () =>
  render(
    <TemplatesList
      selectedGroup="group1"
      selectedRecipe={null}
      onCustomTemplate={() => {}}
      onSelectGroup={() => {}}
      onSelectRecipe={() => {}}
    />,
  );

describe("TemplatesList template title translation", () => {
  afterEach(() => {
    cleanup();
  });

  afterAll(async () => {
    await i18n.changeLanguage("en");
  });

  it("displays Chinese translations for titles containing ':' or '{}'", async () => {
    await i18n.changeLanguage("zh");
    renderList();

    expect(await screen.findByText("左乳：密度")).toBeTruthy();
    expect(screen.getByText("问题 1：")).toBeTruthy();
    expect(screen.getByText("包含键值对的表格")).toBeTruthy();
  });

  it("falls back to the full raw title in English", async () => {
    await i18n.changeLanguage("en");
    renderList();

    expect(await screen.findByText("Left Breast: Density")).toBeTruthy();
    expect(screen.getByText("Q1:")).toBeTruthy();
    expect(screen.getByText("Table with {key: value} pairs")).toBeTruthy();
    expect(screen.queryByText(" Density")).toBeNull();
    expect(screen.queryByText(" value} pairs")).toBeNull();
  });
});
