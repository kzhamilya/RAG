import React, { useEffect, useState } from 'react';
import { Check, Download } from 'lucide-react';
import { MarkdownText } from './MarkdownText';

const ASSIGNMENT_STEPS = [
  {
    step: '1. Project Idea & .md Doc',
    artifact: 'PROJECT_DESCRIPTION.md',
    detail: 'Defines Atlas SRE Copilot, dataset schema, architecture, requirements, and limitations.',
  },
  {
    step: '2. Source Dataset',
    artifact: 'data/source_documents.json',
    detail: '10 annotated SRE runbooks & postmortems + in-app LLM synthetic runbook generator.',
  },
  {
    step: '3. Local Vector Database',
    artifact: 'server/vectorDb.ts + data/vector_store.json',
    detail: 'Persistent local vector store with exact cosine similarity & metadata filters (+ optional docker-compose.yml).',
  },
  {
    step: '4. Embeddings Client',
    artifact: 'server/embeddingsClient.ts',
    detail: 'Uses Gemini gemini-embedding-2 to convert chunks and queries into L2-normalized vectors.',
  },
  {
    step: '5. DB Population Script',
    artifact: 'scripts/ingest.ts (npm run ingest)',
    detail: 'Chunks Markdown documents with overlap, generates embeddings, and populates the vector DB.',
  },
  {
    step: '6. LLM Client',
    artifact: 'server/llmClient.ts',
    detail: 'Uses Gemini gemini-4-hydrogen for both direct request-response Q&A and grounded RAG answers.',
  },
  {
    step: '7. User Interface',
    artifact: 'src/App.tsx + scripts/cli_rag.ts',
    detail: 'Interactive web console (plus optional terminal CLI) to submit queries and view results.',
  },
  {
    step: '8. Joined End-to-End RAG',
    artifact: 'server.ts (/api/rag/query)',
    detail: 'Embeds query -> vector search -> builds augmented context window -> returns cited LLM response.',
  },
  {
    step: '9. Video & Submission',
    artifact: 'Module_3_RAG_[Name]_[LastName].txt',
    detail: 'Record 2-3 min demo video, attach link to PROJECT_DESCRIPTION.md, commit to Git, upload .txt.',
  },
];

export const DocsAndSubmissionView: React.FC = () => {
  const [markdown, setMarkdown] = useState('');
  const [firstName, setFirstName] = useState('Zhamilya');
  const [lastName, setLastName] = useState('Kaniyeva');
  const [email, setEmail] = useState('name_surname@epam.com');
  const [gitUrl, setGitUrl] = useState('https://github.com/username/atlas-rag-studio');
  const [videoUrl, setVideoUrl] = useState('https://drive.google.com/file/d/your-video-link/view');

  useEffect(() => {
    fetch('/api/project-doc')
      .then((r) => r.json())
      .then((d) => setMarkdown(d.markdown ?? ''))
      .catch(() => setMarkdown('Unable to load PROJECT_DESCRIPTION.md'));
  }, []);

  const fileName = `Module_3_RAG_${firstName.trim() || 'First'}_${lastName.trim() || 'Last'}.txt`;
  const fileContent = `${email.trim()}\n${gitUrl.trim()}\n${videoUrl.trim()}\n`;

  const handleDownloadTxt = () => {
    const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {/* Assignment Coverage Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            RAG Practical Task Coverage &amp; Submission Guide
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Every acceptance requirement (Steps 1–8) is implemented in this repository. Use the guide below when recording your Step 9 video.
          </p>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-3">Step</th>
                <th className="py-2.5 px-3">Repository Artifact</th>
                <th className="py-2.5 px-3">Implementation Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {ASSIGNMENT_STEPS.map((row) => (
                <tr key={row.step} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      {row.step}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                    {row.artifact}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">{row.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2-3 Minute Video Script + Submission File Builder */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">
            2–3 Minute Video Walkthrough Script (Step 9)
          </h2>
          <ol className="list-decimal pl-5 space-y-2.5 text-xs text-slate-700 leading-relaxed">
            <li>
              <strong className="text-slate-900">0:00–0:30 · Intro &amp; Docs:</strong> Open <code className="font-mono">PROJECT_DESCRIPTION.md</code> and explain the goal—an SRE Runbook Copilot that grounds Gemini in internal runbooks instead of generic advice.
            </li>
            <li>
              <strong className="text-slate-900">0:30–1:00 · Dataset &amp; Ingestion:</strong> Show the <strong>Source Dataset</strong> tab (<code className="font-mono">data/source_documents.json</code>), then open <strong>Vector Database</strong> and show the chunking &amp; embedding pipeline (<code className="font-mono">gemini-embedding-2</code> + <code className="font-mono">data/vector_store.json</code>).
            </li>
            <li>
              <strong className="text-slate-900">1:00–1:30 · Pure Vector Search:</strong> Run a phrase in <em>Pure Vector Similarity Search</em> to prove semantic retrieval returns ranked chunks by cosine score without an LLM.
            </li>
            <li>
              <strong className="text-slate-900">1:30–2:30 · End-to-End RAG Demo:</strong> Go to <strong>RAG Console</strong>, ask <code className="font-mono">What causes ERR-CHK-5039?</code> with <em>Compare with Raw LLM</em> enabled. Point out how the Direct LLM does not know internal code <code className="font-mono">ERR-CHK-5039</code> or <code className="font-mono">#inc-checkout-warroom</code>, while the RAG Copilot retrieves <code className="font-mono">[RB-001]</code> and gives exact commands. Expand the Pipeline Trace to show the query vector and assembled prompt.
            </li>
          </ol>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              Submission Text File Generator
            </h2>
            <p className="text-xs text-slate-600">
              Generates <code className="font-mono">{fileName}</code> formatted per course instructions.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="First Name"
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Last Name"
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your @epam.com email"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
            <input
              type="url"
              value={gitUrl}
              onChange={(e) => setGitUrl(e.target.value)}
              placeholder="Public/shared Git repository URL"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="Public/shared video URL"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>

          <button
            type="button"
            onClick={handleDownloadTxt}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download {fileName}
          </button>
        </div>
      </section>

      {/* Rendered PROJECT_DESCRIPTION.md */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="text-xs font-mono text-slate-500 pb-3 mb-4 border-b border-slate-100">
          PROJECT_DESCRIPTION.md
        </div>
        <MarkdownText content={markdown} />
      </section>
    </div>
  );
};
