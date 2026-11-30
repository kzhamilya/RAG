import fs from 'fs';
import path from 'path';
import {
  SearchResult,
  VectorChunk,
  VectorDbStats,
  VectorStoreFile,
} from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const VECTOR_STORE_PATH = path.resolve(DATA_DIR, 'vector_store.json');

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export interface VectorSearchOptions {
  topK?: number;
  minScore?: number;
  serviceFilter?: string;
  severityFilter?: string;
}

/**
 * Step 3: Local Persistent Vector Database
 * Stores chunk texts, metadata, and dense embeddings in data/vector_store.json
 * and executes exact cosine-similarity vector retrieval with metadata filters.
 */
export class LocalVectorDatabase {
  private store: VectorStoreFile;

  constructor(private readonly filePath: string = VECTOR_STORE_PATH) {
    this.store = this.loadFromDisk();
  }

  private ensureDirectory(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  private loadFromDisk(): VectorStoreFile {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw) as VectorStoreFile;
        if (Array.isArray(parsed.chunks)) {
          return parsed;
        }
      }
    } catch (err) {
      console.error('Failed to read vector store file, initializing empty store:', err);
    }
    return {
      version: 1,
      embeddingModel: 'gemini-embedding-2',
      dimensions: 0,
      lastIndexedAt: '',
      chunks: [],
    };
  }

  private saveToDisk(): void {
    this.ensureDirectory();
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.store), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  public reload(): void {
    this.store = this.loadFromDisk();
  }

  public replaceAll(chunks: VectorChunk[], embeddingModel: string): void {
    const dimensions = chunks[0]?.embedding.length ?? 0;
    this.store = {
      version: 1,
      embeddingModel,
      dimensions,
      lastIndexedAt: new Date().toISOString(),
      chunks,
    };
    this.saveToDisk();
  }

  public upsertDocumentChunks(docId: string, newChunks: VectorChunk[]): void {
    const remaining = this.store.chunks.filter((c) => c.docId !== docId);
    const merged = [...remaining, ...newChunks];
    this.store = {
      version: 1,
      embeddingModel: newChunks[0]?.embeddingModel ?? this.store.embeddingModel,
      dimensions: newChunks[0]?.embedding.length ?? this.store.dimensions,
      lastIndexedAt: new Date().toISOString(),
      chunks: merged,
    };
    this.saveToDisk();
  }

  public deleteDocumentChunks(docId: string): number {
    const before = this.store.chunks.length;
    const remaining = this.store.chunks.filter((c) => c.docId !== docId);
    const removed = before - remaining.length;
    if (removed > 0) {
      this.store.chunks = remaining;
      this.store.lastIndexedAt = new Date().toISOString();
      this.saveToDisk();
    }
    return removed;
  }

  public search(queryVector: number[], options: VectorSearchOptions = {}): SearchResult[] {
    const topK = Math.max(1, Math.min(20, options.topK ?? 4));
    const minScore = options.minScore ?? 0.25;
    const serviceFilter = options.serviceFilter?.trim();
    const severityFilter = options.severityFilter?.trim();

    const candidates = this.store.chunks.filter((chunk) => {
      if (serviceFilter && serviceFilter !== 'ALL' && chunk.service !== serviceFilter) {
        return false;
      }
      if (severityFilter && severityFilter !== 'ALL' && chunk.severity !== severityFilter) {
        return false;
      }
      return true;
    });

    const scored: SearchResult[] = candidates
      .map((chunk) => {
        const score = cosineSimilarity(queryVector, chunk.embedding);
        const { embedding, ...rest } = chunk;
        return {
          score,
          chunk: {
            ...rest,
            embeddingPreview: embedding.slice(0, 8),
            dimensions: embedding.length,
          },
        };
      })
      .filter((item) => item.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    return scored;
  }

  public listChunks(filter?: { service?: string; query?: string }): Array<
    Omit<VectorChunk, 'embedding'> & {
      embeddingPreview: number[];
      dimensions: number;
    }
  > {
    const q = filter?.query?.trim().toLowerCase() ?? '';
    const svc = filter?.service?.trim() ?? '';

    return this.store.chunks
      .filter((c) => {
        if (svc && svc !== 'ALL' && c.service !== svc) return false;
        if (q) {
          const hay = `${c.docId} ${c.title} ${c.service} ${c.text} ${c.tags.join(' ')}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .map(({ embedding, ...rest }) => ({
        ...rest,
        embeddingPreview: embedding.slice(0, 8),
        dimensions: embedding.length,
      }));
  }

  public getStats(): VectorDbStats {
    const docIds = new Set(this.store.chunks.map((c) => c.docId));
    const services = Array.from(new Set(this.store.chunks.map((c) => c.service))).sort();
    let storageBytes = 0;
    if (fs.existsSync(this.filePath)) {
      storageBytes = fs.statSync(this.filePath).size;
    }

    return {
      totalDocuments: docIds.size,
      totalChunks: this.store.chunks.length,
      dimensions: this.store.dimensions,
      embeddingModel: this.store.embeddingModel,
      lastIndexedAt: this.store.lastIndexedAt || null,
      storageBytes,
      services,
    };
  }
}

export const vectorDb = new LocalVectorDatabase();
