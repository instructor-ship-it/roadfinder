'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { APP_VERSION } from '@/components/SettingsDrawer';
import {
  getQaHistory,
  deleteQaEntry,
  toggleQaFavorite,
  clearQaHistory,
  exportQaHistory,
  importQaHistory,
  saveQaEntry,
  type QaEntry,
  splitAnswerSources,
  type QaSource,
} from '@/lib/qa-storage';
import { usePromptDialog } from '@/components/ui/prompt-dialog';
import { ClaudeAiSettings } from '@/components/ClaudeAiSettings';
import { fetchAiServerStatus, getClaudeKey, getClaudeModel } from '@/lib/ai-settings';
import {
  addAiUsage,
  getAiUsage,
  getCreditEstimate,
  getCurrencyPrefs,
  resetAiUsage,
  formatMoney,
  formatTokens,
  type AiUsageTotals,
  type QuestionCost,
} from '@/lib/ai-usage';

interface AiSource {
  n: number;
  docId: string;
  shortTitle: string;
  title: string;
  page: number;
  url: string;
}

// Types
interface SearchableDocument {
  id: string;
  title: string;
  shortTitle: string;
  category?: string;
}

/** "[S2] AGTTM Part 3, page 41" – alerts are short, so no page number */
function sourceLabel(src: { n: number; docId?: string; shortTitle: string; page: number }): string {
  return src.docId?.startsWith('alert-')
    ? `[S${src.n}] ${src.shortTitle}`
    : `[S${src.n}] ${src.shortTitle}, page ${src.page}`;
}

export default function QaPage() {
  const router = useRouter();
  const promptDialog = usePromptDialog();

  // State
  const [activeTab, setActiveTab] = useState('ask');
  const answerRef = useRef<HTMLDivElement>(null);
  const [documents, setDocuments] = useState<SearchableDocument[]>([]);
  const [selectedDocs, setSelectedDocs] = useState<Set<string>>(new Set());
  const [question, setQuestion] = useState('');
  // "Ask about this site" from the work zone report (?site=…): sent with each question
  const [siteContext, setSiteContext] = useState('');
  const [generatedPrompt, setGeneratedPrompt] = useState<string | null>(null);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [savedQAs, setSavedQAs] = useState<QaEntry[]>([]);
  const [filter, setFilter] = useState<'all' | 'favorites'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [copied, setCopied] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // AI direct chat state
  const [aiReady, setAiReady] = useState(false);
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [aiSources, setAiSources] = useState<AiSource[]>([]);
  const [aiModelUsed, setAiModelUsed] = useState<string | null>(null);
  const [aiCost, setAiCost] = useState<QuestionCost | null>(null);
  // Library documents that have a PDF: docId -> shortTitle (for saved-answer links)
  const [libraryFiles, setLibraryFiles] = useState<Map<string, string> | null>(null);
  const [usage, setUsage] = useState<AiUsageTotals | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Load documents and saved Q&As on mount
  useEffect(() => {
    const loadDocuments = async () => {
      try {
        const response = await fetch('/api/qa');
        if (response.ok) {
          const data = await response.json();
          setDocuments(data.documents || []);
        }
      } catch (err) {
        console.error('Failed to load documents:', err);
      } finally {
        setLoadingDocs(false);
      }
    };

    const loadSavedQAs = async () => {
      try {
        // Load from API (file-based storage)
        const response = await fetch('/api/qa-saved');
        if (response.ok) {
          const data = await response.json();
          const apiQAs = data.entries || [];

          // Load from localStorage
          const localQAs = getQaHistory();

          // Merge: API entries first, then local entries (avoiding duplicates by ID)
          const apiIds = new Set(apiQAs.map((qa: QaEntry) => qa.id));
          const uniqueLocalQAs = localQAs.filter((qa) => !apiIds.has(qa.id));

          // Combine and sort by date (newest first)
          const allQAs = [...apiQAs, ...uniqueLocalQAs].sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );

          setSavedQAs(allQAs);
          return;
        }
      } catch (err) {
        console.error('Failed to load saved Q&As from API:', err);
      }

      // Fallback to localStorage only
      setSavedQAs(getQaHistory());
    };

    loadDocuments();
    loadSavedQAs();

    // Claude can be used if the server has a key or this phone has one
    fetchAiServerStatus().then((st) => setAiReady(st.serverKey || Boolean(getClaudeKey())));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads data that only exists in the browser (storage, database or network) once the page is showing
    setUsage(getAiUsage());
    const site = new URLSearchParams(window.location.search).get('site');
    if (site) setSiteContext(site.slice(0, 600));
    fetch('/library/registry.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((reg) => {
        if (!reg?.documents) return;
        const map = new Map<string, string>();
        for (const d of reg.documents as { id: string; shortTitle: string; file?: string }[]) {
          if (d.file) map.set(d.id, d.shortTitle);
        }
        setLibraryFiles(map);
      })
      .catch(() => setLibraryFiles(new Map()));
  }, []);

  // Toggle document selection
  const toggleDocument = (docId: string) => {
    setSelectedDocs((prev) => {
      const next = new Set(prev);
      if (next.has(docId)) {
        next.delete(docId);
      } else {
        next.add(docId);
      }
      return next;
    });
  };

  // Select all documents
  const selectAllDocuments = () => {
    setSelectedDocs(new Set(documents.map((d) => d.id)));
  };

  // Clear selection
  const clearSelection = () => {
    setSelectedDocs(new Set());
  };

  // Generate prompt for AI (for external use)
  const generatePrompt = () => {
    if (!question.trim()) return;

    const docsToSearch =
      selectedDocs.size > 0 ? documents.filter((d) => selectedDocs.has(d.id)) : documents;

    const docList = docsToSearch
      .slice(0, 10)
      .map((d) => `- ${d.shortTitle} (${d.id})`)
      .join('\n');

    const prompt = `🔍 **TC Work Zone Locator - Q&A Request**

**Documents to search:**
${docList}

**Question:**
${question}

---
Please answer this question based on the documents listed above. After answering, please save the Q&A to GitHub using this format:

\`\`\`json
{
  "question": "${question.replace(/"/g, '\\"')}",
  "answer": "<your answer here>",
  "documents": ${JSON.stringify(docsToSearch.slice(0, 10).map((d) => d.id))},
  "documentNames": ${JSON.stringify(docsToSearch.slice(0, 10).map((d) => d.shortTitle))}
}
\`\`\`

Save this to: \`public/library/qa-saved.json\` (append to the array)`;

    setGeneratedPrompt(prompt);
  };

  // Ask Claude directly (needs a key on the server or on this phone)
  const askAiDirectly = async () => {
    if (!question.trim()) return;

    if (!aiReady) {
      setAiError('Claude is not set up yet. Tap ⚙️ Claude to add an API key.');
      return;
    }

    setAiLoading(true);
    setAiError(null);
    setAiAnswer(null);
    setAiSources([]);
    setAiModelUsed(null);
    setAiCost(null);

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: getClaudeKey() || undefined,
          model: getClaudeModel(),
          messages: [{ role: 'user', content: question }],
          docIds: Array.from(selectedDocs),
          siteContext: siteContext || undefined,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setAiAnswer(data.answer);
        setAiSources(data.sources || []);
        setAiModelUsed(data.model || null);
        if (data.cost) {
          setAiCost(data.cost);
          setUsage(addAiUsage(data.cost));
        }
      } else {
        setAiError(data.error || 'Failed to get answer');
      }
      setTimeout(
        () => answerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
        100
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setAiLoading(false);
    }
  };

  // Link for a saved source, only if that document's PDF is in the library
  const savedSourceLink = (src: QaSource): string | null => {
    // MRWA safety alerts open in the viewer from the alerts library
    if (src.docId?.startsWith('alert-')) return `/library/viewer/${src.docId}/${src.page}`;
    if (!libraryFiles) return null;
    let docId = src.docId;
    if (!docId) {
      for (const [id, title] of libraryFiles) if (title === src.shortTitle) docId = id;
    }
    return docId && libraryFiles.has(docId) ? `/library/viewer/${docId}/${src.page}` : null;
  };

  // Saved answer with its source list, for copying
  const savedAnswerText = (qa: { answer: string; sources?: QaSource[] }): string => {
    const { text, sources } = splitAnswerSources(qa);
    if (!sources.length) return text;
    const list = sources.map(sourceLabel).join('\n');
    return `${text}\n\n**Sources**\n${list}`;
  };

  // Answer text with its source list, for saving and copying
  const answerWithSources = (): string => {
    if (!aiAnswer) return '';
    if (!aiSources.length) return aiAnswer;
    const list = aiSources.map(sourceLabel).join('\n');
    return `${aiAnswer}\n\n**Sources**\n${list}`;
  };

  // Save AI answer to history
  const saveAiAnswer = () => {
    if (!aiAnswer || !question) return;

    const citedDocs = Array.from(new Map(aiSources.map((src) => [src.docId, src])).values());

    const entry = saveQaEntry({
      question,
      answer: aiAnswer,
      sources: aiSources.map((src) => ({
        n: src.n,
        docId: src.docId,
        shortTitle: src.shortTitle,
        page: src.page,
      })),
      documents: citedDocs.map((d) => d.docId),
      documentNames: citedDocs.map((d) => d.shortTitle),
      category: 'AI Chat (Claude)',
    });

    setSavedQAs((prev) => [entry, ...prev]);
    setAiAnswer(null);
    setAiSources([]);
    setQuestion('');
    alert('Saved to Q&A history!');
  };

  // Copy to clipboard
  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  // Toggle favorite
  const handleToggleFavorite = async (id: string) => {
    // Update in local state immediately for UI responsiveness
    setSavedQAs((prev) =>
      prev.map((qa) => (qa.id === id ? { ...qa, isFavorite: !qa.isFavorite } : qa))
    );

    try {
      // Try to update in API (file-based storage)
      const entry = savedQAs.find((qa) => qa.id === id);
      if (entry) {
        await fetch('/api/qa-saved', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id,
            updates: { isFavorite: !entry.isFavorite },
          }),
        });
      }
    } catch (err) {
      console.error('Failed to update favorite in API:', err);
    }

    // Also update localStorage
    toggleQaFavorite(id);
  };

  // Delete entry
  const handleDeleteEntry = async (id: string) => {
    if (!confirm('Delete this Q&A?')) return;

    try {
      // Try to delete from API first (file-based storage)
      const response = await fetch(`/api/qa-saved?id=${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        // Remove from local state
        setSavedQAs((prev) => prev.filter((qa) => qa.id !== id));
        return;
      }
    } catch (err) {
      console.error('Failed to delete from API:', err);
    }

    // Fallback: delete from localStorage
    deleteQaEntry(id);
    setSavedQAs((prev) => prev.filter((qa) => qa.id !== id));
  };

  // Clear all Q&As
  const handleClearAll = () => {
    if (!confirm('Clear ALL saved Q&As? This cannot be undone.')) return;
    clearQaHistory();
    setSavedQAs([]);
  };

  // Export Q&As
  const handleExport = () => {
    const json = exportQaHistory();
    copyToClipboard(json);
    alert('Q&A history copied to clipboard!');
  };

  // Import Q&As
  const handleImport = async () => {
    const json = await promptDialog.prompt({
      title: 'Import Q&A History',
      message: 'Paste your exported Q&A history JSON below:',
      placeholder: 'Paste JSON here...',
      multiline: true,
      confirmLabel: 'Import',
    });
    if (!json) return;

    const result = importQaHistory(json);
    if (result.success) {
      setSavedQAs(getQaHistory());
      alert(`Imported ${result.count} Q&As`);
    } else {
      alert(`Import failed: ${result.error}`);
    }
  };

  // Group documents by category
  const documentsByCategory = documents.reduce(
    (acc, doc) => {
      const cat = doc.category || 'other';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(doc);
      return acc;
    },
    {} as Record<string, SearchableDocument[]>
  );

  // Filter saved Q&As
  const filteredQAs = savedQAs.filter((qa) => {
    if (filter === 'favorites' && !qa.isFavorite) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return qa.question.toLowerCase().includes(term) || qa.answer.toLowerCase().includes(term);
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <div className="bg-gray-800 border-b border-gray-700 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.back()}
                className="text-gray-400 hover:text-white"
              >
                ← Back
              </Button>
              <div>
                <h1 className="text-xl font-bold text-white">🤖 Ask the Documents</h1>
                <p className="text-xs text-gray-500">{APP_VERSION}</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSavedQAs(getQaHistory())}
              className="bg-gray-700 border-gray-600"
            >
              🔄 Refresh
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-gray-700 border border-gray-600 mb-6 h-12">
            <TabsTrigger
              value="ask"
              className="text-gray-300 data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=inactive]:hover:bg-gray-600 transition-colors"
            >
              💬 Ask
            </TabsTrigger>
            <TabsTrigger
              value="answers"
              className="text-gray-300 data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=inactive]:hover:bg-gray-600 transition-colors"
            >
              📚 Saved ({savedQAs.length})
            </TabsTrigger>
          </TabsList>

          {/* ANSWERS TAB */}
          <TabsContent value="answers" className="space-y-4">
            {/* Search and Filter */}
            <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-white">Saved Q&As</h3>
                <div className="flex gap-2">
                  <Button
                    variant={filter === 'all' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setFilter('all')}
                    className={filter === 'all' ? 'bg-blue-600' : 'bg-gray-700 border-gray-600'}
                  >
                    All
                  </Button>
                  <Button
                    variant={filter === 'favorites' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setFilter('favorites')}
                    className={
                      filter === 'favorites' ? 'bg-amber-600' : 'bg-gray-700 border-gray-600'
                    }
                  >
                    ⭐ Favorites
                  </Button>
                </div>
              </div>

              <Input
                type="text"
                placeholder="Search saved Q&As..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-gray-700 border-gray-600 text-white mb-3"
              />

              {filteredQAs.length === 0 ? (
                <div className="text-center py-8 text-gray-400">
                  <p>No saved Q&As yet</p>
                  <p className="text-sm mt-2">
                    Go to the "Ask" tab to generate a prompt or ask AI a question.
                  </p>
                  <Button
                    onClick={() => setActiveTab('ask')}
                    className="mt-4 bg-blue-600 hover:bg-blue-700"
                  >
                    💬 Ask a Question
                  </Button>
                </div>
              ) : (
                <div className="space-y-3 max-h-[60vh] overflow-y-auto">
                  {filteredQAs.map((qa) => (
                    <Card key={qa.id} className="bg-gray-900 border-gray-700">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              {qa.isFavorite && <span className="text-amber-400">⭐</span>}
                              {qa.category && (
                                <Badge
                                  variant="outline"
                                  className="text-xs border-blue-500 text-blue-400"
                                >
                                  {qa.category}
                                </Badge>
                              )}
                              <span className="text-xs text-gray-500">
                                {new Date(qa.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                            <p className="font-semibold text-white mb-2">{qa.question}</p>
                            <div
                              className={`text-sm text-gray-300 prose prose-invert prose-sm max-w-none ${expandedId === qa.id ? '' : 'line-clamp-3'}`}
                            >
                              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                {splitAnswerSources(qa).text}
                              </ReactMarkdown>
                            </div>
                            <button
                              onClick={() => setExpandedId(expandedId === qa.id ? null : qa.id)}
                              className="text-blue-400 text-xs mt-1 hover:underline"
                            >
                              {expandedId === qa.id ? '▲ Show less' : '▼ Show full answer'}
                            </button>
                            {(() => {
                              const sources = splitAnswerSources(qa).sources;
                              if (!sources.length) {
                                return qa.documentNames?.length > 0 ? (
                                  <p className="text-xs text-gray-500 mt-2">
                                    Sources: {qa.documentNames.join(', ')}
                                  </p>
                                ) : null;
                              }
                              return (
                                <div className="mt-2">
                                  <p className="text-xs font-semibold text-gray-400 mb-1">
                                    Sources
                                  </p>
                                  <ul className="space-y-1">
                                    {sources.map((src) => {
                                      const link = savedSourceLink(src);
                                      const label = sourceLabel(src);
                                      return (
                                        <li key={src.n} className="text-xs">
                                          {link ? (
                                            <button
                                              onClick={() => router.push(link)}
                                              className="text-cyan-400 hover:underline text-left"
                                            >
                                              {label}
                                            </button>
                                          ) : (
                                            <span className="text-gray-500">
                                              {label}
                                              {libraryFiles ? ' (not in library)' : ''}
                                            </span>
                                          )}
                                        </li>
                                      );
                                    })}
                                  </ul>
                                </div>
                              );
                            })()}
                          </div>
                          <div className="flex flex-col gap-1 shrink-0">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleFavorite(qa.id)}
                              className={qa.isFavorite ? 'text-amber-400' : 'text-gray-500'}
                            >
                              {qa.isFavorite ? '⭐' : '☆'}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => copyToClipboard(savedAnswerText(qa))}
                              className="text-blue-400"
                            >
                              📋
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteEntry(qa.id)}
                              className="text-red-400 hover:text-red-300"
                            >
                              🗑️
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              {/* Export/Import/Clear buttons */}
              <div className="flex gap-2 mt-4 pt-4 border-t border-gray-700">
                <Button
                  onClick={handleExport}
                  variant="outline"
                  size="sm"
                  className="flex-1 bg-gray-700 border-gray-600"
                >
                  📤 Export
                </Button>
                <Button
                  onClick={handleImport}
                  variant="outline"
                  size="sm"
                  className="flex-1 bg-gray-700 border-gray-600"
                >
                  📥 Import
                </Button>
                <Button
                  onClick={handleClearAll}
                  variant="outline"
                  size="sm"
                  className="bg-gray-700 border-gray-600 text-red-400 hover:text-red-300"
                >
                  🗑️ Clear
                </Button>
              </div>
            </div>
          </TabsContent>

          {/* ASK TAB */}
          <TabsContent value="ask" className="space-y-4">
            {/* Low credit warning */}
            {usage && getCreditEstimate(usage) && getCreditEstimate(usage)!.percentLeft <= 15 && (
              <div className="rounded-lg p-3 border border-red-700 bg-red-900/30 text-sm text-red-200">
                ⚠️ Claude credit is low – about {getCreditEstimate(usage)!.percentLeft}% (
                {formatMoney(getCreditEstimate(usage)!.remainingUsd)}) left. Top up at
                platform.claude.com → Settings → Billing, then update the balance under More
                options.
              </div>
            )}

            {/* Question */}
            <div className="bg-gray-800 rounded-lg p-4 border border-gray-700 space-y-3">
              <label htmlFor="qa-question" className="block text-base font-semibold text-white">
                {siteContext ? 'Ask about this site' : 'Ask a question'}
              </label>
              {siteContext && (
                <div className="flex items-start gap-2 bg-gray-900 border border-cyan-800 rounded p-2">
                  <span className="text-xs text-cyan-300 flex-1">📍 {siteContext}</span>
                  <button
                    onClick={() => setSiteContext('')}
                    className="text-gray-400 hover:text-white text-sm px-1"
                    aria-label="Stop asking about this site"
                  >
                    ✕
                  </button>
                </div>
              )}
              {siteContext && !question && (
                <div className="flex flex-wrap gap-2">
                  {[
                    'What signs and spacing do I need for a lane closure here?',
                    'What do I need for traffic control (stop/slow) here?',
                    'Do I need a speed reduction for workers here, and to what?',
                  ].map((q) => (
                    <button
                      key={q}
                      onClick={() => setQuestion(q)}
                      className="text-xs text-left bg-gray-700 hover:bg-gray-600 text-gray-200 rounded px-2 py-1"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
              <textarea
                id="qa-question"
                rows={3}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && aiReady) {
                    e.preventDefault();
                    askAiDirectly();
                  }
                }}
                enterKeyHint="send"
                placeholder="e.g. What taper length do I need for a lane closure in an 80 km/h zone?"
                className="w-full px-3 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white text-base focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />

              {aiReady ? (
                <Button
                  onClick={askAiDirectly}
                  disabled={!question.trim() || aiLoading}
                  className="w-full h-12 text-base font-semibold bg-green-600 hover:bg-green-700 disabled:opacity-50"
                >
                  {aiLoading ? '🔎 Reading the documents…' : '🤖 Get answer'}
                </Button>
              ) : (
                <div className="rounded-lg bg-blue-900/30 border border-blue-700 p-3 space-y-3">
                  <p className="text-sm text-blue-200">
                    Claude isn’t set up on this phone yet. Paste your Claude API key below, tap Save
                    Key, and the Get answer button will appear.
                  </p>
                  <ClaudeAiSettings
                    onChange={setAiReady}
                    usageVersion={usage?.allTime.questions ?? 0}
                    onCreditChange={() => setUsage(getAiUsage())}
                  />
                </div>
              )}

              {selectedDocs.size > 0 && (
                <p className="text-xs text-cyan-300">
                  Searching only {selectedDocs.size} chosen document
                  {selectedDocs.size !== 1 ? 's' : ''} ·{' '}
                  <button onClick={clearSelection} className="underline">
                    search all
                  </button>
                </p>
              )}
            </div>

            {/* Working */}
            {aiLoading && (
              <div className="rounded-lg p-4 border border-cyan-800 bg-cyan-900/20 text-sm text-cyan-200 flex items-center gap-3">
                <span className="inline-block w-4 h-4 border-2 border-cyan-300 border-t-transparent rounded-full animate-spin" />
                Claude is finding the right pages and reading them. This can take up to a minute.
              </div>
            )}

            {/* Answer */}
            {(aiAnswer || aiError) && (
              <div
                ref={answerRef}
                className={`rounded-lg p-4 border scroll-mt-24 ${aiError ? 'bg-red-900/30 border-red-700' : 'bg-green-900/20 border-green-700'}`}
              >
                <h3 className={`font-semibold mb-3 ${aiError ? 'text-red-300' : 'text-green-300'}`}>
                  {aiError ? '❌ Couldn’t get an answer' : '✅ Answer'}
                </h3>
                {aiError ? (
                  <p className="text-red-200">{aiError}</p>
                ) : aiAnswer ? (
                  <div className="prose prose-invert prose-sm max-w-none text-gray-200">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{aiAnswer}</ReactMarkdown>
                  </div>
                ) : null}

                {aiAnswer && (
                  <>
                    <div className="mt-3 pt-3 border-t border-green-800/60">
                      {aiSources.length > 0 ? (
                        <>
                          <p className="text-xs font-semibold text-gray-300 mb-1">
                            Where this comes from (tap to open the page)
                          </p>
                          <ul className="space-y-1">
                            {aiSources.map((src) => (
                              <li key={src.n} className="text-sm">
                                <button
                                  onClick={() => router.push(src.url)}
                                  className="text-cyan-400 hover:underline text-left"
                                >
                                  {sourceLabel(src)}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </>
                      ) : (
                        <p className="text-xs text-amber-300">
                          No document pages were cited – treat this answer with caution.
                        </p>
                      )}
                      <p className="text-[11px] text-gray-500 mt-2">
                        {aiModelUsed ? `Answered by ${aiModelUsed}. ` : ''}Check the source pages
                        before relying on an answer.
                      </p>
                      {aiCost && (
                        <p className="text-[11px] text-gray-400 mt-1">
                          This answer: {formatTokens(aiCost.inputTokens + aiCost.outputTokens)}{' '}
                          tokens · about {formatMoney(aiCost.usd)}
                          {usage ? ` · today ${formatMoney(usage.today.usd)}` : ''}
                          {usage && getCreditEstimate(usage)
                            ? ` · about ${getCreditEstimate(usage)!.percentLeft}% credit left`
                            : ''}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 mt-4">
                      <Button
                        onClick={saveAiAnswer}
                        className="bg-purple-600 hover:bg-purple-700 text-sm"
                      >
                        💾 Save
                      </Button>
                      <Button
                        onClick={() => copyToClipboard(answerWithSources())}
                        className="bg-blue-600 hover:bg-blue-700 text-sm"
                      >
                        {copied ? '✓ Copied' : '📋 Copy'}
                      </Button>
                      <Button
                        onClick={() => {
                          setAiAnswer(null);
                          setAiSources([]);
                          setQuestion('');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="bg-gray-700 hover:bg-gray-600 text-sm"
                      >
                        ➕ New
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* More options */}
            <details className="bg-gray-800 rounded-lg border border-gray-700 group">
              <summary className="cursor-pointer select-none px-4 py-3 text-sm text-gray-300 list-none flex items-center justify-between">
                <span>⚙️ More options</span>
                <span className="text-gray-500 group-open:rotate-180 transition-transform">▾</span>
              </summary>
              <div className="px-4 pb-4 space-y-5">
                {/* Document selection */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-semibold text-white text-sm">
                      📄 Search only certain documents
                    </h3>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={selectAllDocuments}
                        className="text-blue-400 h-7 px-2"
                      >
                        All
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={clearSelection}
                        className="text-gray-400 h-7 px-2"
                      >
                        None
                      </Button>
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mb-2">
                    Leave all unticked to search the whole library (recommended).
                  </p>
                  {loadingDocs ? (
                    <div className="text-center py-4 text-gray-400">Loading documents...</div>
                  ) : (
                    <div className="space-y-3 max-h-64 overflow-y-auto">
                      {Object.entries(documentsByCategory).map(([category, docs]) => (
                        <div key={category}>
                          <p className="text-xs text-gray-500 uppercase mb-1">{category}</p>
                          <div className="flex flex-wrap gap-2">
                            {docs.map((doc) => (
                              <button
                                key={doc.id}
                                onClick={() => toggleDocument(doc.id)}
                                className={`px-3 py-1 rounded text-sm transition-colors ${
                                  selectedDocs.has(doc.id)
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                                }`}
                              >
                                {selectedDocs.has(doc.id) ? '☑ ' : '☐ '}
                                {doc.shortTitle}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Usage on this phone */}
                {usage && (
                  <div>
                    <h3 className="font-semibold text-white text-sm mb-2">
                      💲 Claude usage on this phone
                    </h3>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      {[
                        { label: 'Today', p: usage.today },
                        { label: 'This month', p: usage.month },
                        { label: 'All time', p: usage.allTime },
                      ].map(({ label, p }) => (
                        <div key={label} className="bg-gray-900 rounded p-2">
                          <div className="text-[11px] text-gray-400">{label}</div>
                          <div className="text-sm font-semibold text-white">
                            {formatMoney(p.usd)}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            {p.questions} question{p.questions !== 1 ? 's' : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-gray-500 mt-2">
                      Estimates from Claude’s token counts
                      {getCurrencyPrefs().currency === 'AUD'
                        ? ` (converted at 1 US$ = ${getCurrencyPrefs().audPerUsd} A$)`
                        : ''}
                      . Questions asked on other phones aren’t included. Your exact spend and
                      remaining credit are at platform.claude.com → Settings → Billing.
                    </p>
                    <button
                      onClick={() => setUsage(resetAiUsage())}
                      className="text-[11px] text-gray-500 underline mt-1"
                    >
                      Reset these totals
                    </button>
                  </div>
                )}

                {/* Claude settings */}
                {aiReady && (
                  <div>
                    <h3 className="font-semibold text-white text-sm mb-2">🤖 Claude settings</h3>
                    <ClaudeAiSettings
                      onChange={setAiReady}
                      usageVersion={usage?.allTime.questions ?? 0}
                      onCreditChange={() => setUsage(getAiUsage())}
                    />
                  </div>
                )}

                {/* Prompt for another AI */}
                <div>
                  <h3 className="font-semibold text-white text-sm mb-1">
                    📋 Make a prompt for another AI app
                  </h3>
                  <p className="text-xs text-gray-500 mb-2">
                    Turns your question into text you can paste into any AI chat app.
                  </p>
                  <Button
                    onClick={generatePrompt}
                    disabled={!question.trim()}
                    className="w-full bg-gray-700 hover:bg-gray-600 disabled:opacity-50"
                  >
                    Make prompt
                  </Button>
                  {generatedPrompt && (
                    <div className="mt-3 space-y-2">
                      <pre className="bg-gray-900 rounded p-3 text-xs text-gray-300 whitespace-pre-wrap overflow-x-auto max-h-64 overflow-y-auto">
                        {generatedPrompt}
                      </pre>
                      <div className="flex gap-2">
                        <Button
                          onClick={() => copyToClipboard(generatedPrompt!)}
                          className={`flex-1 ${copied ? 'bg-green-600' : 'bg-blue-600 hover:bg-blue-700'}`}
                        >
                          {copied ? '✓ Copied!' : '📋 Copy prompt'}
                        </Button>
                        <Button
                          onClick={() => setGeneratedPrompt(null)}
                          className="bg-gray-700 hover:bg-gray-600 text-gray-300"
                        >
                          ✕
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </details>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
