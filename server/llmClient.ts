import { GenerateContentResponse, Type } from '@google/genai';
import { getGeminiClient, withRetry } from './geminiClient.ts';
import { SearchResult, SourceDocument } from './types.ts';

export const LLM_MODEL = 'gemini-4-hydrogen';

/**
 * Step 6: LLM Client
 * Wraps Gemini `gemini-4-hydrogen` for both direct request-response Q&A
 * and RAG-augmented grounded generation.
 */
export class LlmClient {
  public readonly model = LLM_MODEL;

  async askDirect(userQuery: string): Promise<string> {
    const ai = getGeminiClient();
    const response: GenerateContentResponse = await withRetry(() =>
      ai.models.generateContent({
        model: this.model,
        contents: userQuery,
        config: {
          systemInstruction:
            'You are a general Site Reliability Engineering assistant answering without access to internal company runbooks. Answer concisely based only on general industry knowledge, and explicitly state if internal error codes, private Slack channels, or internal cluster identifiers are unknown to you.',
        },
      })
    );
    return (response.text ?? '').trim();
  }

  buildRagPrompt(userQuery: string, retrievedChunks: SearchResult[]): string {
    if (retrievedChunks.length === 0) {
      return [
        'Retrieved Runbook Context:',
        '(No matching runbook chunks met the similarity threshold.)',
        '',
        `User Question: ${userQuery}`,
      ].join('\n');
    }

    const formattedContext = retrievedChunks
      .map((item, idx) => {
        const c = item.chunk;
        return [
          `--- Context Chunk ${idx + 1} | Source: [${c.docId}] | Similarity: ${item.score.toFixed(4)} | Service: ${c.service} | Severity: ${c.severity} | Owner: ${c.owner} ---`,
          c.text,
        ].join('\n');
      })
      .join('\n\n');

    return [
      'Retrieved Runbook Context:',
      formattedContext,
      '',
      `User Question: ${userQuery}`,
    ].join('\n');
  }

  async askWithRagContext(
    userQuery: string,
    retrievedChunks: SearchResult[]
  ): Promise<{ answer: string; assembledPrompt: string }> {
    const ai = getGeminiClient();
    const assembledPrompt = this.buildRagPrompt(userQuery, retrievedChunks);

    const response: GenerateContentResponse = await withRetry(() =>
      ai.models.generateContent({
        model: this.model,
        contents: assembledPrompt,
        config: {
          systemInstruction: [
            'You are Atlas SRE Copilot, an internal incident-response assistant.',
            'Answer the user question using ONLY the provided Retrieved Runbook Context.',
            'Cite source document IDs inline using square brackets like [RB-001] or [PM-2026-04] whenever you reference a command, threshold, Slack channel, error code, or policy.',
            'Preserve exact CLI commands, SQL snippets, cluster names, and error codes verbatim in code blocks or inline backticks.',
            'If the retrieved context does not contain enough information to answer the question, state clearly what is missing instead of guessing.',
          ].join(' '),
        },
      })
    );

    return {
      answer: (response.text ?? '').trim(),
      assembledPrompt,
    };
  }

  async generateSyntheticRunbook(topic: string, nextId: string): Promise<SourceDocument> {
    const ai = getGeminiClient();
    const response: GenerateContentResponse = await withRetry(() =>
      ai.models.generateContent({
      model: this.model,
      contents: `Generate a realistic, well-annotated internal CloudOps/SRE incident runbook for Atlas Cloud Platform on the topic: "${topic}". Include concrete synthetic internal error codes, Kubernetes or CLI commands, numeric SLA thresholds, and an escalation Slack channel.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: 'Clear runbook title' },
            service: {
              type: Type.STRING,
              description: 'Kebab-case service identifier, e.g. payment-gateway',
            },
            severity: {
              type: Type.STRING,
              description: 'One of SEV-1, SEV-2, SEV-3, STANDARD',
            },
            owner: {
              type: Type.STRING,
              description: 'Team name, oncall handle, and Slack channel',
            },
            tags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 5 concise lowercase keywords',
            },
            content: {
              type: Type.STRING,
              description:
                'Detailed Markdown runbook with ## Symptom, ## Diagnostics, and ## Mitigation sections',
            },
          },
          required: ['title', 'service', 'severity', 'owner', 'tags', 'content'],
        },
      },
    })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<SourceDocument>;
    const validSeverities = new Set(['SEV-1', 'SEV-2', 'SEV-3', 'STANDARD']);
    const severity = validSeverities.has(String(parsed.severity))
      ? (parsed.severity as SourceDocument['severity'])
      : 'SEV-2';

    return {
      id: nextId,
      title: parsed.title || `Incident Runbook: ${topic}`,
      service: parsed.service || 'platform-core',
      severity,
      owner: parsed.owner || 'Platform SRE (@platform-oncall · #ops-triage)',
      tags: Array.isArray(parsed.tags) && parsed.tags.length > 0 ? parsed.tags : ['sre', 'runbook'],
      lastUpdated: new Date().toISOString().slice(0, 10),
      content: parsed.content || `## Overview\nOperational procedure for ${topic}.`,
    };
  }
}

export const llmClient = new LlmClient();
