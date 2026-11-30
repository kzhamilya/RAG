import { SourceDocument } from './types.ts';

export interface TextChunkDraft {
  chunkId: string;
  docId: string;
  title: string;
  service: string;
  severity: SourceDocument['severity'];
  owner: string;
  tags: string[];
  chunkIndex: number;
  totalChunks: number;
  text: string;
  charCount: number;
}

export interface ChunkOptions {
  chunkSize?: number;
  chunkOverlap?: number;
}

/**
 * Splits a Markdown document into overlapping semantic chunks while
 * preserving document title/service context inside each chunk header.
 */
export function chunkDocument(
  doc: SourceDocument,
  options: ChunkOptions = {}
): TextChunkDraft[] {
  const chunkSize = options.chunkSize ?? 520;
  const chunkOverlap = options.chunkOverlap ?? 100;

  const normalizedContent = doc.content.replace(/\r\n/g, '\n').trim();
  if (!normalizedContent) {
    return [];
  }

  const paragraphs = normalizedContent.split(/\n{2,}/);
  const rawSegments: string[] = [];
  let buffer = '';

  for (const para of paragraphs) {
    const candidate = buffer ? `${buffer}\n\n${para}` : para;
    if (candidate.length <= chunkSize) {
      buffer = candidate;
    } else {
      if (buffer) {
        rawSegments.push(buffer.trim());
        const tail = buffer.slice(Math.max(0, buffer.length - chunkOverlap)).trim();
        buffer = tail ? `${tail}\n\n${para}` : para;
      } else {
        // Single paragraph longer than chunkSize: split cleanly by window
        let start = 0;
        while (start < para.length) {
          const end = Math.min(para.length, start + chunkSize);
          rawSegments.push(para.slice(start, end).trim());
          if (end >= para.length) break;
          start = Math.max(0, end - chunkOverlap);
        }
        buffer = '';
      }
    }
  }

  if (buffer.trim()) {
    rawSegments.push(buffer.trim());
  }

  const totalChunks = rawSegments.length;

  return rawSegments.map((segment, index) => {
    const enrichedText = `[${doc.id}] ${doc.title} (Service: ${doc.service}, Severity: ${doc.severity})\n${segment}`;
    return {
      chunkId: `${doc.id}#chunk-${index + 1}`,
      docId: doc.id,
      title: doc.title,
      service: doc.service,
      severity: doc.severity,
      owner: doc.owner,
      tags: doc.tags,
      chunkIndex: index,
      totalChunks,
      text: enrichedText,
      charCount: enrichedText.length,
    };
  });
}
