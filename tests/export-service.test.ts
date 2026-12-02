import { describe, it, expect } from "vitest";
import { MemoryProjectStorage } from "../src/core/memory-storage.js";
import { ExportService } from "../src/application/export-service.js";
import { sha256Hex } from "../src/core/versions.js";
import type { Id } from "../src/core/model.js";


const NOW = new Date("2026-12-02T10:00:00.000Z");
const ISO = NOW.toISOString();

interface Seed {
  storage: MemoryProjectStorage;
  projectId: Id;
}

async function seed(): Promise<Seed> {
  const storage = new MemoryProjectStorage();
  const projectId: Id = "p1";

  await storage.createProject({
    id: projectId,
    title: "La ciudad sumergida",
    createdAt: ISO,
    updatedAt: ISO,
  });

  // Documento 1: capítulo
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

  // Documento 2: nota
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

  // Tag con normalizedName y dos asignaciones (proyecto + pasaje)
  await storage.createTag({
    id: "t1",
    projectId,
    name: "investigación",
    normalizedName: "investigación",
    createdAt: ISO,
  });
  await storage.assignTag({ projectId, tagId: "t1", targetType: "document", targetId: d1 });
  await storage.assignTag({
    projectId,
    tagId: "t1",
    targetType: "document",
    targetId: d1,
    anchor: { documentId: d1, quote: "Mara", prefix: "", suffix: "" },
  });

  // Ficha con details (EntityDetail[]) y externalLinks (ExternalLink[])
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

  // Fuente con campos reales de SourceRecord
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

  // Relación documento -> entidad con RelationKind cerrado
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

  // Nota de autor con content y color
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

  // Composition entry de un fragmento dentro del capítulo d1
  // (fragmentId debe ser un documento válido en el fake)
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
  await storage.createCompositionEntry({
    id: "c1",
    projectId,
    chapterId: d1,
    fragmentId: f1,
    order: 1,
    createdAt: ISO,
  });

  return { storage, projectId };
}

describe("sha256Hex", () => {
  it("coincide con el vector conocido de 'abc'", () => {
    expect(sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("ExportService.exportProjectToMarkdown", () => {
  it("modo text: solo texto literario, sin metadatos ni versiones históricas", async () => {
    const { storage, projectId } = await seed();
    const service = new ExportService(storage, () => NOW);

    const result = await service.exportProjectToMarkdown(projectId, {
      mode: "text",
    });

    expect(result.mode).toBe("text");
    expect(result.filename).toBe("la-ciudad-sumergida-2026-12-02.md");
    expect(result.hasManifest).toBe(false);
    expect(result.documentCount).toBe(3); // d1, d2, f1

    expect(result.content).toMatch(/^---\nlintea-format: 1\nlintea-kind: text\n/);
    expect(result.content).toContain(`exported-at: ${ISO}`);
    expect(result.content).toContain("# El archivo de la lluvia");
    expect(result.content).toContain(
      "La primera vez que Mara encontró el nombre de su madre",
    );
    expect(result.content).toContain("# Notas sueltas");
    expect(result.content).toContain("Recordar revisar el símbolo del margen.");

    expect(result.content).not.toContain("LINTEA:META");
    expect(result.content).not.toContain("TEXTO-HISTORICO-NO-EXPORTAR");
  });

  it("modo full: texto + bloque META con manifiesto, sin versiones históricas", async () => {
    const { storage, projectId } = await seed();
    const service = new ExportService(storage, () => NOW);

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

    // La ficha conserva details, externalLinks, avatarUrl y gallery
    expect(result.content).toContain('"title": "Mara Vela"');
    expect(result.content).toContain('"https://example.org/mara"');
    expect(result.content).toContain('"https://example.org/mara.jpg"');
    expect(result.content).toContain('"https://example.org/mara-2.jpg"');

    // compositionEntries indexado por capítulo
    expect(result.content).toContain('"d1"');
    expect(result.content).toContain('"chapterId": "d1"');

    // Las versiones históricas no entran
    expect(result.content).not.toContain("TEXTO-HISTORICO-NO-EXPORTAR");
  });

  it("rechaza un proyecto inexistente", async () => {
    const { storage } = await seed();
    const service = new ExportService(storage, () => NOW);
    await expect(
      service.exportProjectToMarkdown("no-existe", { mode: "text" }),
    ).rejects.toThrow();
  });
});