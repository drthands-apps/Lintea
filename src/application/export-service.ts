import type {
  DocumentRecord,
  Id,
  KnowledgeEntity,
  Project,
  Relation,
  SourceRecord,
  Tag,
  TagAssignment,
  AuthorNote,
  CompositionEntry,
} from "../core/model.js";
import type { ProjectStorage } from "../core/storage.js";
import { sha256Hex } from "../core/versions.js";

export type ExportMode = "text" | "full";

export interface ExportMarkdownOptions {
  mode: ExportMode;
}

export interface ExportMarkdownResult {
  filename: string;
  content: string;
  mode: ExportMode;
  documentCount: number;
  hasManifest: boolean;
}

interface ExportMetadata {
  project: Project;
  documents: DocumentRecord[];
  knowledgeEntities: KnowledgeEntity[];
  sources: SourceRecord[];
  relations: Relation[];
  authorNotes: AuthorNote[];
  tags: Tag[];
  tagAssignments: TagAssignment[];
  compositionEntries: Record<Id, CompositionEntry[]>;
}

const META_START = "<!-- LINTEA:META:start -->";
const META_END = "<!-- LINTEA:META:end -->";

export class ExportService {
  constructor(
    private readonly storage: ProjectStorage,
    private readonly now: () => Date = () => new Date()
  ) {}

  async exportProjectToMarkdown(projectId: Id, options: ExportMarkdownOptions): Promise<ExportMarkdownResult> {
    const project = await this.storage.getProject(projectId);
    if (!project) {
      throw new Error(`El proyecto ${projectId} no existe.`);
    }

    const [documents, knowledgeEntities, sources, relations, authorNotes, tags, tagAssignments] = await Promise.all([
      this.storage.listDocuments(projectId),
      this.storage.listKnowledgeEntities(projectId),
      this.storage.listSources(projectId),
      this.storage.listRelations(projectId),
      this.storage.listAuthorNotes(projectId),
      this.storage.listTags(projectId),
      this.storage.listTagAssignments(projectId),
    ]);

    const orderedDocuments = sortDocuments(documents);
    const compositionEntries = await this.collectCompositionEntries(orderedDocuments);

    const exportedAt = this.now().toISOString();
    const dateSlug = exportedAt.slice(0, 10);
    const baseSlug = slugify(project.title);
    const suffix = options.mode === "full" ? "-full" : "";
    const filename = `${baseSlug}-${dateSlug}${suffix}.md`;

    const body = renderLiteraryBody(orderedDocuments);

    if (options.mode === "text") {
      const content = [
        "---",
        "lintea-format: 1",
        "lintea-kind: text",
        `exported-at: ${exportedAt}`,
        "---",
        "",
        body,
      ].join("\n");

      return {
        filename,
        content,
        mode: "text",
        documentCount: orderedDocuments.length,
        hasManifest: false,
      };
    }

    const metadata: ExportMetadata = {
      project,
      documents: orderedDocuments,
      knowledgeEntities,
      sources,
      relations,
      authorNotes,
      tags,
      tagAssignments,
      compositionEntries,
    };
    const metaJson = JSON.stringify(metadata, null, 2);
    const manifestHash = `sha256:${sha256Hex(metaJson)}`;

    const content = [
      "---",
      "lintea-format: 1",
      "lintea-kind: full-project",
      `exported-at: ${exportedAt}`,
      `manifest-hash: ${manifestHash}`,
      "---",
      "",
      body,
      "",
      META_START,
      "```json",
      metaJson,
      "```",
      META_END,
      "",
    ].join("\n");

    return {
      filename,
      content,
      mode: "full",
      documentCount: orderedDocuments.length,
      hasManifest: true,
    };
  }

  private async collectCompositionEntries(documents: DocumentRecord[]): Promise<Record<Id, CompositionEntry[]>> {
    const chapters = documents.filter((doc) => doc.kind === "chapter");
    const entries = await Promise.all(
      chapters.map(async (chapter) => {
        const list = await this.storage.listCompositionEntries(chapter.id);
        return [chapter.id, list] as const;
      })
    );
    const result: Record<Id, CompositionEntry[]> = {};
    for (const [chapterId, list] of entries) {
      if (list.length > 0) result[chapterId] = list;
    }
    return result;
  }
}

function sortDocuments(documents: DocumentRecord[]): DocumentRecord[] {
  return [...documents].sort((a, b) => {
    const aHasOrder = typeof a.order === "number";
    const bHasOrder = typeof b.order === "number";
    if (aHasOrder && bHasOrder) return a.order! - b.order!;
    if (aHasOrder) return -1;
    if (bHasOrder) return 1;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

function renderLiteraryBody(documents: DocumentRecord[]): string {
  return documents.map((doc) => `# ${doc.title}\n\n${doc.text.trim()}`).join("\n\n");
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
