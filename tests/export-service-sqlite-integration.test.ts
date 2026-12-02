import { afterEach, describe, expect, it } from "vitest";
import { ExportService } from "../src/application/export-service.js";
import { createTestSqliteStorage, type TestSqliteStorage } from "./helpers/sqlite-test-db.js";
import type { Id } from "../src/core/model.js";

const NOW = new Date("2026-12-02T10:00:00.000Z");
const ISO = NOW.toISOString();

interface SeedIds {
  projectId: Id;
  d1: Id;
  d2: Id;
  f1: Id;
}

async function seed(ctx: TestSqliteStorage): Promise<SeedIds> {
  const storage = ctx.storage;
  const projectId: Id = "p1";

  await storage.createProject({
    id: projectId,
    title: "La ciudad sumergida",
    createdAt: ISO,
    updatedAt: ISO,
  });

  const d1: Id = "d1";
  await storage.createDocument({
    id: d1,
    projectId,
    title: "El archivo de la lluvia",
    text: "La primera vez que Mara encontró el nombre de su madre en el archivo, pensó que se trataba de un error.",
    createdAt: ISO,
    updatedAt: ISO,
    kind: "chapter",
    order: 1,
  });

  // Versión histórica oculta: NO debe exportarse
  await storage.createDocumentVersion({
    id: "v1-oculta",
    documentId: d1,
    projectId,
    title: "El archivo de la lluvia",
    text: "TEXTO-HISTORICO-NO-EXPORTAR",
    kind: "chapter",
    order: 1,
    capturedAt: "2026-11-01T09:00:00.000Z",
    documentUpdatedAt: "2026-11-01T09:00:00.000Z",
    hidden: true,
    hiddenAt: "2026-11-15T09:00:00.000Z",
    pinned: true,
  });

  const d2: Id = "d2";
  await storage.createDocument({
    id: d2,
    projectId,
    title: "Notas sueltas",
    text: "Recordar revisar el símbolo del margen.",
    createdAt: ISO,
    updatedAt: ISO,
    kind: "note",
    order: 2,
  });

  const f1: Id = "f1";
  await storage.createDocument({
    id: f1,
    projectId,
    title: "Fragmento suelto",
    text: "Un fragmento que se compone dentro del capítulo.",
    createdAt: ISO,
    updatedAt: ISO,
    kind: "fragment",
    order: 3,
  });

  // Tag + asignación de proyecto y de pasaje
  await storage.createTag({
    id: "t1",
    projectId,
    name: "investigación",
    normalizedName: "investigación",
    createdAt: ISO,
  });
  await storage.assignTag({
    projectId,
    tagId: "t1",
    targetType: "document",
    targetId: d1,
  });
  await storage.assignTag({
    projectId,
    tagId: "t1",
    targetType: "document",
    targetId: d1,
    anchor: { documentId: d1, quote: "Mara", prefix: "", suffix: "" },
  });

  // Ficha con details / externalLinks / avatarUrl / gallery
  await storage.createKnowledgeEntity({
    id: "k1",
    projectId,
    kind: "character",
    title: "Mara Vela",
    description: "Protagonista",
    details: [{ label: "Función", value: "Protagonista" }],
    externalLinks: [{ label: "Ficha externa", url: "https://example.org/mara" }],
    avatarUrl: "https://example.org/mara.jpg",
    gallery: ["https://example.org/mara-2.jpg"],
  });

  await storage.createSource({
    id: "s1",
    projectId,
    title: "Registro municipal de depósitos, 1984–1991",
    author: "Ayuntamiento",
    publisher: "Archivo local",
    year: "1991",
    url: "https://example.org/registro",
    citation: "Registro municipal, vol. 3",
  });

  await storage.createRelation({
    id: "r1",
    projectId,
    fromId: d1,
    fromType: "document",
    toId: "k1",
    toType: "entity",
    kind: "mentions",
    createdAt: ISO,
  });

  await storage.createAuthorNote({
    id: "n1",
    projectId,
    content: "Comprobar la fecha del registro.",
    color: "sage",
    targetType: "document",
    targetId: d1,
    createdAt: ISO,
    updatedAt: ISO,
  });

  await storage.createCompositionEntry({
    id: "c1",
    projectId,
    chapterId: d1,
    fragmentId: f1,
    order: 1,
    createdAt: ISO,
  });

  return { projectId, d1, d2, f1 };
}

describe("ExportService con SQLite real", () => {
  let ctx: TestSqliteStorage | undefined;

  afterEach(() => {
    ctx?.close();
    ctx = undefined;
  });

  it("modo text: solo texto literario, sin metadatos ni versiones históricas", async () => {
    ctx = await createTestSqliteStorage();
    const { projectId } = await seed(ctx);
    const service = new ExportService(ctx.storage, () => NOW);

    const result = await service.exportProjectToMarkdown(projectId, {
      mode: "text",
    });

    expect(result.mode).toBe("text");
    expect(result.filename).toBe("la-ciudad-sumergida-2026-12-02.md");
    expect(result.hasManifest).toBe(false);
    expect(result.documentCount).toBe(3);

    expect(result.content).toMatch(/^---\nlintea-format: 1\nlintea-kind: text\n/);
    expect(result.content).toContain(`exported-at: ${ISO}`);
    expect(result.content).toContain("# El archivo de la lluvia");
    expect(result.content).toContain("La primera vez que Mara encontró el nombre de su madre");
    expect(result.content).toContain("# Notas sueltas");
    expect(result.content).toContain("Recordar revisar el símbolo del margen.");
    expect(result.content).toContain("# Fragmento suelto");

    expect(result.content).not.toContain("LINTEA:META");
    expect(result.content).not.toContain("TEXTO-HISTORICO-NO-EXPORTAR");
  });

  it("modo full: texto + bloque META con manifiesto, sin versiones históricas", async () => {
    ctx = await createTestSqliteStorage();
    const { projectId, d1 } = await seed(ctx);
    const service = new ExportService(ctx.storage, () => NOW);

    // Comprobación de partida: la versión oculta SÍ está en la BD
    const hiddenRows = await ctx.database.select<{ id: string }[]>(
      "SELECT id FROM document_versions WHERE id = ? AND hidden = 1",
      ["v1-oculta"]
    );
    expect(hiddenRows.length).toBe(1);

    const result = await service.exportProjectToMarkdown(projectId, {
      mode: "full",
    });

    expect(result.mode).toBe("full");
    expect(result.filename).toBe("la-ciudad-sumergida-2026-12-02-full.md");
    expect(result.hasManifest).toBe(true);

    expect(result.content).toMatch(/^---\nlintea-format: 1\nlintea-kind: full-project\n/);
    expect(result.content).toMatch(/manifest-hash: sha256:[0-9a-f]{64}\n/);

    expect(result.content).toContain("LINTEA:META:start");
    expect(result.content).toContain("LINTEA:META:end");

    for (const key of [
      '"project"',
      '"documents"',
      '"knowledgeEntities"',
      '"sources"',
      '"relations"',
      '"authorNotes"',
      '"tags"',
      '"tagAssignments"',
      '"compositionEntries"',
    ]) {
      expect(result.content).toContain(key);
    }

    expect(result.content).toContain('"title": "Mara Vela"');
    expect(result.content).toContain('"https://example.org/mara"');
    expect(result.content).toContain('"https://example.org/mara.jpg"');
    expect(result.content).toContain('"https://example.org/mara-2.jpg"');
    expect(result.content).toContain(`"chapterId": "${d1}"`);

    // La versión oculta está en BD pero no en el .md
    expect(result.content).not.toContain("TEXTO-HISTORICO-NO-EXPORTAR");
  });

  it("rechaza un proyecto inexistente", async () => {
    ctx = await createTestSqliteStorage();
    const service = new ExportService(ctx.storage, () => NOW);

    await expect(service.exportProjectToMarkdown("no-existe", { mode: "text" })).rejects.toThrow();
  });
});
