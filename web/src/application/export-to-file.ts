import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import type { ExportService, ExportMode } from "../../../src/application/export-service.js";

export async function exportProjectToFile(
  service: ExportService,
  projectId: string,
  mode: ExportMode
): Promise<{ saved: boolean; path?: string }> {
  const result = await service.exportProjectToMarkdown(projectId, { mode });
  const path = await save({
    defaultPath: result.filename,
    filters: [{ name: "Markdown", extensions: ["md"] }],
  });
  if (!path) return { saved: false };
  await writeTextFile(path, result.content);
  return { saved: true, path };
}
