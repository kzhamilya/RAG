import { getGeminiClient, withRetry } from './geminiClient.ts';

export const EMBEDDING_MODEL = 'gemini-embedding-2';

function l2Normalize(vector: number[]): number[] {
  let sumSq = 0;
  for (let i = 0; i < vector.length; i++) {
    sumSq += vector[i] * vector[i];
  }
  const norm = Math.sqrt(sumSq);
  if (norm === 0) return vector;
  return vector.map((v) => v / norm);
}

/**
 * Step 4: Embeddings Client
 * Converts text chunks or user queries into L2-normalized dense vectors
 * using Gemini's `gemini-embedding-2` model.
 */
export class EmbeddingsClient {
  public readonly model = EMBEDDING_MODEL;

  async embedText(text: string): Promise<number[]> {
    const vectors = await this.embedBatch([text]);
    return vectors[0];
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];

    const ai = getGeminiClient();
    const CONCURRENCY = 5;
    const allVectors: number[][] = new Array(texts.length);

    for (let i = 0; i < texts.length; i += CONCURRENCY) {
      const batch = texts.slice(i, i + CONCURRENCY);
      const batchVectors = await Promise.all(
        batch.map(async (text) => {
          const response = await withRetry(() =>
            ai.models.embedContent({
              model: this.model,
              contents: text,
            })
          );
          const values = response.embeddings?.[0]?.values ?? [];
          if (values.length === 0) {
            throw new Error(`Received empty embedding vector from ${this.model}.`);
          }
          return l2Normalize(values);
        })
      );

      for (let j = 0; j < batchVectors.length; j++) {
        allVectors[i + j] = batchVectors[j];
      }
    }

    return allVectors;
  }
}

export const embeddingsClient = new EmbeddingsClient();
