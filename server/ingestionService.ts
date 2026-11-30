import fs from 'fs';
import path from 'path';
import { chunkDocument } from './chunker.ts';
import { embeddingsClient } from './embeddingsClient.ts';
import { SourceDocument, VectorChunk } from './types.ts';
import { vectorDb } from './vectorDb.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const SOURCE_DOCS_PATH = path.resolve(DATA_DIR, 'source_documents.json');

export function readSourceDocuments(): SourceDocument[] {
  if (!fs.existsSync(SOURCE_DOCS_PATH)) {
    return [];
  }
  const raw = fs.readFileSync(SOURCE_DOCS_PATH, 'utf8');
  return JSON.parse(raw) as SourceDocument[];
}

export function writeSourceDocuments(docs: SourceDocument[]): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${SOURCE_DOCS_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(docs, null, 2), 'utf8');
  fs.renameSync(tmpPath, SOURCE_DOCS_PATH);
}

export function getNextRunbookId(docs: SourceDocument[]): string {
  let maxNum = 10;
  for (const doc of docs) {
    const match = /^RB-(\d+)$/i.exec(doc.id);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `RB-${String(maxNum + 1).padStart(3, '0')}`;
}

export async function ingestAllDocuments(options?: {
  chunkSize?: number;
  chunkOverlap?: number;
}): Promise<{ documentsProcessed: number; chunksIndexed: number; dimensions: number }> {
  const docs = readSourceDocuments();
  const drafts = docs.flatMap((doc) =>
    chunkDocument(doc, {
      chunkSize: options?.chunkSize ?? 520,
      chunkOverlap: options?.chunkOverlap ?? 100,
    })
  );

  if (drafts.length === 0) {
    vectorDb.replaceAll([], embeddingsClient.model);
    return { documentsProcessed: 0, chunksIndexed: 0, dimensions: 0 };
  }

  const embeddings = await embeddingsClient.embedBatch(drafts.map((d) => d.text));
  const now = new Date().toISOString();

  const vectorChunks: VectorChunk[] = drafts.map((draft, i) => ({
    ...draft,
    embedding: embeddings[i],
    embeddingModel: embeddingsClient.model,
    indexedAt: now,
  }));

  vectorDb.replaceAll(vectorChunks, embeddingsClient.model);

  return {
    documentsProcessed: docs.length,
    chunksIndexed: vectorChunks.length,
    dimensions: vectorChunks[0]?.embedding.length ?? 0,
  };
}

export async function addAndIndexDocument(doc: SourceDocument): Promise<{
  document: SourceDocument;
  chunksIndexed: number;
}> {
  const docs = readSourceDocuments();
  const filtered = docs.filter((d) => d.id !== doc.id);
  filtered.push(doc);
  writeSourceDocuments(filtered);

  const drafts = chunkDocument(doc);
  if (drafts.length === 0) {
    return { document: doc, chunksIndexed: 0 };
  }

  const embeddings = await embeddingsClient.embedBatch(drafts.map((d) => d.text));
  const now = new Date().toISOString();

  const chunks: VectorChunk[] = drafts.map((draft, i) => ({
    ...draft,
    embedding: embeddings[i],
    embeddingModel: embeddingsClient.model,
    indexedAt: now,
  }));

  vectorDb.upsertDocumentChunks(doc.id, chunks);
  return { document: doc, chunksIndexed: chunks.length };
}

export function removeDocumentAndVectors(docId: string): {
  deletedDoc: boolean;
  deletedChunks: number;
} {
  const docs = readSourceDocuments();
  const next = docs.filter((d) => d.id !== docId);
  const deletedDoc = next.length !== docs.length;
  if (deletedDoc) {
    writeSourceDocuments(next);
  }
  const deletedChunks = vectorDb.deleteDocumentChunks(docId);
  return { deletedDoc, deletedChunks };
}

let autoInitPromise: Promise<void> | null = null;

export async function ensureVectorStorePopulated(): Promise<void> {
  const stats = vectorDb.getStats();
  if (stats.totalChunks > 0) return;

  if (!autoInitPromise) {
    autoInitPromise = ingestAllDocuments()
      .then((res) => {
        console.log(
          `[Atlas RAG] Auto-indexed ${res.documentsProcessed} documents (${res.chunksIndexed} chunks, ${res.dimensions}d).`
        );
      })
      .finally(() => {
        autoInitPromise = null;
      });
  }

  return autoInitPromise;
}
