import { describe, expect, it } from "vitest";
import { MemoryProjectStorage } from "../src/core/memory-storage.js";
import { WorkspaceService } from "../src/application/workspace-service.js";

function createService() {
  const storage = new MemoryProjectStorage();
  let tick = 0;
  const now = () => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++));
  return { storage, service: new WorkspaceService(storage, now) };
}

describe("deleteProject", () => {
  it("borra el proyecto y todos sus datos asociados", async () => {
    const { storage, service } = createService();
    const project = await service.createProject({ title: "A borrar" });
    const other = await service.createProject({ title: "Se queda" });

    const document = await service.createDocument({
      projectId: project.id,
      title: "Doc",
      text: "texto",
    });
    await service.saveDocumentVersion(document.id, { label: "A" });
    const entity = await service.createKnowledgeEntity({
      projectId: project.id,
      kind: "character",
      title: "Alicia",
    });
    const tag = await service.createTag(project.id, "investigar");
    await service.setTagAssignment(
      { projectId: project.id, tagId: tag.id, targetType: "entity", targetId: entity.id },
      true
    );
    await service.createSource({
      projectId: project.id,
      title: "Fuente",
    });
    await service.createAuthorNote({
      projectId: project.id,
      content: "nota",
      color: "sand",
    });

    await service.deleteProject(project.id);

    const projects = await service.listProjects();
    expect(projects.some((p) => p.id === project.id)).toBe(false);
    expect(projects.some((p) => p.id === other.id)).toBe(true);

    expect(await service.listDocuments(project.id)).toEqual([]);
    expect(await service.listKnowledgeEntities(project.id)).toEqual([]);
    expect(await service.listSources(project.id)).toEqual([]);
    expect(await service.listAuthorNotes(project.id)).toEqual([]);
    expect(await service.listTags(project.id)).toEqual([]);
    expect(await service.listTagAssignments(project.id)).toEqual([]);
  });

  it("rechaza borrar un proyecto inexistente", async () => {
    const { service } = createService();
    await expect(service.deleteProject("no-existe")).rejects.toThrow();
  });
});
