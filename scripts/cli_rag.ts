import 'dotenv/config';
import readline from 'readline';
import { embeddingsClient } from '../server/embeddingsClient.ts';
import { ensureVectorStorePopulated } from '../server/ingestionService.ts';
import { llmClient } from '../server/llmClient.ts';
import { vectorDb } from '../server/vectorDb.ts';

/**
 * Optional CLI interface to demonstrate Steps 6-8 from the terminal:
 * Run with: npm run cli
 */
async function main() {
  await ensureVectorStorePopulated();
  const stats = vectorDb.getStats();
  console.log(
    `Atlas RAG CLI ready (${stats.totalDocuments} docs, ${stats.totalChunks} chunks, ${stats.dimensions}d).`
  );
  console.log('Type a question about internal runbooks, or "exit" to quit.\n');

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const askLoop = () => {
    rl.question('SRE Query> ', async (input) => {
      const query = input.trim();
      if (!query || query.toLowerCase() === 'exit') {
        rl.close();
        return;
      }

      try {
        const queryVector = await embeddingsClient.embedText(query);
        const results = vectorDb.search(queryVector, { topK: 4, minScore: 0.25 });

        console.log('\n[Retrieved Chunks]');
        for (const r of results) {
          console.log(
            ` - ${r.chunk.chunkId} | ${r.chunk.service} | score=${r.score.toFixed(4)}`
          );
        }

        const { answer } = await llmClient.askWithRagContext(query, results);
        console.log('\n[RAG Answer]');
        console.log(answer);
        console.log('\n----------------------------------------\n');
      } catch (err) {
        console.error('Error:', err instanceof Error ? err.message : err);
      }

      askLoop();
    });
  };

  askLoop();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
