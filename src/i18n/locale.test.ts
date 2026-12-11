import { describe, expect, it } from "vitest";
import { de } from "./dictionaries/de";
import { en } from "./dictionaries/en";
import { detectLocale } from "./locale";

describe("detectLocale", () => {
  it("matches regional variants", () => {
    expect(detectLocale(["de-AT", "en"])).toBe("de");
    expect(detectLocale(["en-GB"])).toBe("en");
  });

  it("takes the first supported language", () => {
    expect(detectLocale(["fr-FR", "de", "en"])).toBe("de");
  });

  it("falls back to English", () => {
    expect(detectLocale(["fr", "ja"])).toBe("en");
    expect(detectLocale([])).toBe("en");
  });
});

describe("dictionaries", () => {
  it("have the same keys in every language", () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
  });
});
