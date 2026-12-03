import type { ExportMode } from "../../../src/application/export-service.js";

export interface ExportModeOption {
  mode: ExportMode;
  label: string;
  description: string;
  warning: string;
}

export const exportModeOptions: ExportModeOption[] = [
  {
    mode: "text",
    label: "Texto literario",
    description: "Solo el texto de los documentos, sin metadatos.",
    warning:
      "Pensado para leer o compartir. No conserva versiones ni fichas, y no está pensado para reimportarse.",
  },
  {
    mode: "full",
    label: "Proyecto completo (salvaguarda)",
    description:
      "Texto literario más metadatos del proyecto en un bloque al final del archivo.",
    warning:
      "Si editas el archivo fuera de Lintea, los metadatos pueden dejar de coincidir con el texto. Al reimportarlo, Lintea te avisará de los cambios y tú decidirás qué conservar.",
  },
];

export interface ExportDialogState {
  mode: ExportMode;
  canExport: boolean;
}

export function initialExportDialogState(hasActiveProject: boolean): ExportDialogState {
  return { mode: "full", canExport: hasActiveProject };
}

export function selectedOption(mode: ExportMode): ExportModeOption {
  const option = exportModeOptions.find((item) => item.mode === mode);
  if (!option) throw new Error(`Modo de exportación desconocido: ${mode}`);
  return option;
}

export function externalEditNotice(mode: ExportMode): string {
  return selectedOption(mode).warning;
}

export function exportFilenameHint(
  projectTitle: string,
  mode: ExportMode,
  now: Date,
): string {
  const slug = projectTitle
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const date = now.toISOString().slice(0, 10);
  const suffix = mode === "full" ? "-full" : "";
  return `${slug}-${date}${suffix}.md`;
}
