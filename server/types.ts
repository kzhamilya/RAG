export type SeverityLevel = 'SEV-1' | 'SEV-2' | 'SEV-3' | 'STANDARD';

export interface SourceDocument {
  id: string;
  title: string;
  service: string;
  severity: SeverityLevel;
  owner: string;
  tags: string[];
  lastUpdated: string;
  content: string;
}

export interface VectorChunk {
  chunkId: string;
  docId: string;
  title: string;
  service: string;
  severity: SeverityLevel;
  owner: string;
  tags: string[];
  chunkIndex: number;
  totalChunks: number;
  text: string;
  charCount: number;
  embedding: number[];
  embeddingModel: string;
  indexedAt: string;
}

export interface VectorStoreFile {
  version: number;
  embeddingModel: string;
  dimensions: number;
  lastIndexedAt: string;
  chunks: VectorChunk[];
}

export interface SearchResult {
  chunk: Omit<VectorChunk, 'embedding'> & {
    embeddingPreview: number[];
    dimensions: number;
  };
  score: number;
}

export interface VectorDbStats {
  totalDocuments: number;
  totalChunks: number;
  dimensions: number;
  embeddingModel: string;
  lastIndexedAt: string | null;
  storageBytes: number;
  services: string[];
}

export interface RagQueryTrace {
  query: string;
  embeddingDimensions: number;
  queryEmbeddingPreview: number[];
  embeddingLatencyMs: number;
  searchLatencyMs: number;
  llmLatencyMs: number;
  topK: number;
  minScore: number;
  assembledPrompt: string;
  retrievedChunks: SearchResult[];
}

export interface RagQueryResponse {
  ragAnswer: string;
  directAnswer?: string;
  directLatencyMs?: number;
  trace: RagQueryTrace;
}
