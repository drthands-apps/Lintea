import { afterEach, describe, expect, it } from "vitest";
import { WorkspaceService } from "../src/application/workspace-service.js";
import { createTestSqliteStorage, createTestSqliteStorageFromPath, type TestSqliteStorage } from "./helpers/sqlite-test-db.js";


function makeClock(start = Date.parse("2026-11-29T10:00:00.000Z")) {
  let t = start;
  return {
    now: () => new Date(t),
    tick: () => {
      t += 1000;
      return new Date(t);
    },
  };
}

describe("imágenes de fichas con SQLite real", () => {
  let ctx: TestSqliteStorage | undefined;
  afterEach(() => {
    ctx?.close();
    ctx = undefined;
  });

  it("persiste avatarUrl y gallery como JSON", async () => {
    ctx = await createTestSqliteStorage();
    const clock = makeClock();
    const service = new WorkspaceService(ctx.storage, clock.now);
    const project = await service.createProject({ title: "Pruebas" });

    const entity = await service.createKnowledgeEntity({
      projectId: project.id,
      kind: "character",
      title: "Alicia",
      avatarUrl: "https://example.com/alicia.jpg",
      gallery: ["https://example.com/a1.jpg", "https://example.com/a2.jpg"],
    });

    // Reabrir la BD y verificar
    const second = await createTestSqliteStorageFromPath(ctx.dbPath);
    const service2 = new WorkspaceService(second.storage, clock.now);
    const listed = await service2.listKnowledgeEntities(project.id);
    const reloaded = listed.find((e) => e.id === entity.id)!;
    expect(reloaded.avatarUrl).toBe("https://example.com/alicia.jpg");
    expect(reloaded.gallery).toEqual(["https://example.com/a1.jpg", "https://example.com/a2.jpg"]);
    second.close();
  });
});
