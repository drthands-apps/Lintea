import { describe, it, expect } from "vitest";
import {
  exportModeOptions,
  initialExportDialogState,
  selectedOption,
  externalEditNotice,
  exportFilenameHint,
} from "../web/src/application/export-dialog-model.js";

describe("export-dialog-model", () => {
  it("ofrece exactamente los modos text y full", () => {
    expect(exportModeOptions.map((o) => o.mode)).toEqual(["text", "full"]);
  });

  it("cada opción tiene etiqueta, descripción y aviso no vacíos", () => {
    for (const option of exportModeOptions) {
      expect(option.label.trim().length).toBeGreaterThan(0);
      expect(option.description.trim().length).toBeGreaterThan(0);
      expect(option.warning.trim().length).toBeGreaterThan(0);
    }
  });

  it("arranca en modo full y habilitado si hay proyecto activo", () => {
    expect(initialExportDialogState(true)).toEqual({ mode: "full", canExport: true });
  });

  it("arranca deshabilitado si no hay proyecto activo", () => {
    expect(initialExportDialogState(false)).toEqual({ mode: "full", canExport: false });
  });

  it("selectedOption devuelve la opción pedida y falla con un modo desconocido", () => {
    expect(selectedOption("text").mode).toBe("text");
    expect(selectedOption("full").mode).toBe("full");
    // @ts-expect-error modo inválido a propósito
    expect(() => selectedOption("pdf")).toThrow(/desconocido/);
  });

  it("externalEditNotice devuelve el aviso del modo elegido", () => {
    expect(externalEditNotice("text")).toContain("compartir");
    expect(externalEditNotice("full")).toContain("Lintea te avisará");
  });

  it("exportFilenameHint genera el nombre con slug, fecha y sufijo", () => {
    const now = new Date("2026-12-03T10:00:00.000Z");
    expect(exportFilenameHint("La ciudad sumergida", "text", now)).toBe("la-ciudad-sumergida-2026-12-03.md");
    expect(exportFilenameHint("La ciudad sumergida", "full", now)).toBe("la-ciudad-sumergida-2026-12-03-full.md");
    expect(exportFilenameHint("Ñandú y acción", "text", now)).toBe("nandu-y-accion-2026-12-03.md");
  });
});
