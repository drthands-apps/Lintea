import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import type { ExportMode, ExportService } from "../../../src/application/export-service.js";

export interface ExportToFileResult {
  saved: boolean;
  path?: string;
}

const LAST_DIR_KEY = "lintea.lastExportDir";

function rememberDir(path: string) {
  const idx = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  if (idx > 0) localStorage.setItem(LAST_DIR_KEY, path.slice(0, idx));
}

function lastDir(): string | undefined {
  return localStorage.getItem(LAST_DIR_KEY) ?? undefined;
}

export async function exportProjectToFile(service: ExportService, projectId: string, mode: ExportMode) {
  const result = await service.exportProjectToMarkdown(projectId, { mode });
  const dir = lastDir();
  const defaultPath = dir ? `${dir}/${result.filename}` : result.filename;
  const path = await save({
    defaultPath,
    filters: [{ name: "Markdown", extensions: ["md"] }],
  });
  if (!path) return { saved: false };
  rememberDir(path);
  await writeTextFile(path, result.content);
  return { saved: true, path };
}
