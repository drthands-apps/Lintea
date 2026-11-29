import { describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({
  convertFileSrc: vi.fn((path: string) => `asset://localhost/${encodeURIComponent(path)}`),
}));

import { resolveImageSrc } from "../web/src/image-src.js";

describe("resolveImageSrc", () => {
  it("deja pasar URLs http y https", () => {
    expect(resolveImageSrc("https://example.com/a.jpg")).toBe("https://example.com/a.jpg");
    expect(resolveImageSrc("http://example.com/a.jpg")).toBe("http://example.com/a.jpg");
  });

  it("convierte rutas locales con convertFileSrc", () => {
    vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
    expect(resolveImageSrc("C:\\fotos\\alicia.jpg")).toBe(
      `asset://localhost/${encodeURIComponent("C:\\fotos\\alicia.jpg")}`
    );
    vi.unstubAllGlobals();
  });

  it("devuelve cadena vacía si no hay referencia", () => {
    expect(resolveImageSrc(undefined)).toBe("");
  });
});
