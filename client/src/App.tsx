import React, { useState, useRef, useEffect } from 'react';
import type { ChatMessage, ConversationSummary } from './types';
import { ResumeExtractor } from './components/ResumeExtractor';
import { MarkdownRenderer } from './components/MarkdownRenderer';
import { ArchitectureModal } from './components/ArchitectureModal';
import { 
  Sparkles, 
  MessageSquare, 
  Trash2, 
  Plus, 
  Send, 
  PanelLeftClose, 
  PanelLeft, 
  AlertCircle,
  Bot,
  User,
  FileCheck2,
  ChevronRight,
  ShieldCheck,
  Square,
  Copy,
  Check,
  Download,
  Search,
  Sun,
  Moon,
  Terminal,
  Cpu,
  SlidersHorizontal,
  Database
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const PERSONA_PRESETS: Record<string, { label: string; prompt: string }> = {
  default: {
    label: 'Default Assistant',
    prompt: 'You are a helpful, knowledgeable AI assistant. Keep responses clear, helpful, and concise.',
  },
  architect: {
    label: 'Systems Architect',
    prompt: 'You are a Principal Distributed Systems Architect. Provide deep, production-grade architectural trade-offs, latency budgets, and concrete code patterns.',
  },
  reviewer: {
    label: 'Strict Code Reviewer',
    prompt: 'You are a Staff Engineer conducting a strict code review. Point out edge cases, security risks, time/space complexity, and concrete refactors.',
  },
  recruiter: {
    label: 'Recruiter Copilot',
    prompt: 'You are a Technical Recruiter Copilot. Use the candidate database tools when asked about saved resumes, skills, or hiring pipeline stats.',
  },
};

const STARTER_PROMPTS = [
  {
    title: 'Query Candidate DB (Tool Calling)',
    desc: 'Stage 3 Function Calling: search saved MongoDB resumes live.',
    prompt: 'Check the candidate database stats and list any saved candidates along with their top technical skills.',
  },
  {
    title: 'Streaming Architecture',
    desc: 'Explain how Node.js HTTP chunked transfer enables sub-400ms TTFT.',
    prompt: 'Explain the technical architecture of sub-400ms low-latency token streaming using Node.js HTTP chunked transfer encoding and client-side ReadableStream.',
  },
  {
    title: 'Self-Healing Zod Parser',
    desc: 'How AST error reflection corrects JSON schema hallucinations.',
    prompt: 'Explain how a 2-turn self-healing Zod validation loop works with LLMs to eliminate JSON hallucinations without human intervention.',
  },
  {
    title: 'Resilient Multi-Model Fleet',
    desc: 'Design pattern for automatic 429/503 quota exhaustion cascades.',
    prompt: 'How do you architect a multi-model failover cascade across LLM tiers to achieve 99.99% availability against rate limits and 503 surges?',
  },
];

export default function App() {
  const [viewMode, setViewMode] = useState<'chat' | 'extractor'>('chat');
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputPrompt, setInputPrompt] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isArchModalOpen, setIsArchModalOpen] = useState<boolean>(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('coreai_theme') as 'dark' | 'light' | null;
      if (savedTheme) {
        document.documentElement.setAttribute('data-theme', savedTheme);
        return savedTheme;
      }
    }
    return 'dark';
  });
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [showControls, setShowControls] = useState<boolean>(false);
  const [temperature, setTemperature] = useState<number>(0.7);
  const [maxOutputTokens, setMaxOutputTokens] = useState<number>(2048);
  const [personaKey, setPersonaKey] = useState<string>('default');
  const [enableTools, setEnableTools] = useState<boolean>(true);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    localStorage.setItem('coreai_theme', nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
  };

  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);
  };

  const handleNewChat = () => {
    handleStopGeneration();
    setViewMode('chat');
    setActiveConversationId(null);
    setMessages([]);
    setErrorMessage(null);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const fetchConversations = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/conversations`);
      if (!res.ok) throw new Error('Failed to load conversation list');
      const data: ConversationSummary[] = await res.json();
      setConversations(data);
    } catch (err) {
      console.error('Fetch conversations error:', err);
    }
  };

  useEffect(() => {
    if (viewMode === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, viewMode]);

  useEffect(() => {
    fetchConversations();
  }, []);

  // Keyboard shortcut: Cmd/Ctrl+K for new chat
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        handleNewChat();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Auto-resize textarea as user types
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  }, [inputPrompt]);

  const handleSelectConversation = async (id: string) => {
    if (isLoading || id === activeConversationId) return;
    setViewMode('chat');
    setActiveConversationId(id);
    setErrorMessage(null);

    try {
      const res = await fetch(`${API_BASE}/api/conversations/${id}`);
      if (!res.ok) throw new Error('Failed to load conversation');
      const data = await res.json();

      const loadedMessages: ChatMessage[] = data.messages.map((m: any) => ({
        id: m._id || crypto.randomUUID(),
        role: m.role,
        content: m.content,
        createdAt: m.createdAt,
      }));

      setMessages(loadedMessages);
    } catch (err: any) {
      setErrorMessage(err.message || 'Could not load messages.');
    }
  };

  const handleDeleteConversation = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();

    try {
      const res = await fetch(`${API_BASE}/api/conversations/${id}`, {
        method: 'DELETE',
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to delete conversation.');
      }

      setConversations((prev) => prev.filter((conv) => conv._id !== id));

      if (activeConversationId === id) {
        setActiveConversationId(null);
        setMessages([]);
      }
    } catch (err: any) {
      console.error('Delete error:', err);
      setErrorMessage(err.message || 'Failed to delete conversation.');
    }
  };

  const handleSubmit = async (textToSubmit?: string) => {
    const trimmedPrompt = (textToSubmit || inputPrompt).trim();
    if (!trimmedPrompt || isLoading) return;

    setInputPrompt('');
    setErrorMessage(null);

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    let currentConvId = activeConversationId;

    if (!currentConvId) {
      try {
        const createRes = await fetch(`${API_BASE}/api/conversations`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: trimmedPrompt.slice(0, 32) }),
        });
        if (!createRes.ok) throw new Error('Failed to create new conversation session');
        const newConv = await createRes.json();
        currentConvId = newConv._id;
        setActiveConversationId(currentConvId);
        setConversations((prev) => [newConv, ...prev]);
      } catch (err: any) {
        setErrorMessage(err.message || 'Error creating conversation.');
        return;
      }
    }

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: trimmedPrompt,
      createdAt: new Date().toISOString(),
    };

    const assistantMessageId = crypto.randomUUID();
    const assistantMessage: ChatMessage = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage, assistantMessage]);
    setIsLoading(true);

    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    const requestStartTime = performance.now();
    let recordedTtftMs: number | undefined;

    try {
      const response = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: abortController.signal,
        body: JSON.stringify({
          conversationId: currentConvId,
          prompt: trimmedPrompt,
          temperature,
          maxOutputTokens,
          systemInstruction: PERSONA_PRESETS[personaKey]?.prompt,
          enableTools,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP error: ${response.status}`);
      }

      if (!response.body) throw new Error('Streaming not supported by browser.');

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let done = false;

      while (!done) {
        const { value, done: streamDone } = await reader.read();
        done = streamDone;

        if (value) {
          if (recordedTtftMs === undefined) {
            recordedTtftMs = Math.round(performance.now() - requestStartTime);
          }
          const ttftSnapshot = recordedTtftMs;
          const chunkText = decoder.decode(value, { stream: true });
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMessageId
                ? { ...msg, content: msg.content + chunkText, ttftMs: msg.ttftMs ?? ttftSnapshot }
                : msg
            )
          );
        }
      }

      // Re-fetch conversation list to pick up the AI generated title
      await fetchConversations();
    } catch (err: any) {
      if (err.name === 'AbortError') {
        console.log('Stream generation aborted by user.');
      } else {
        console.error('Chat error:', err);
        setErrorMessage(err.message || 'An error occurred during response streaming.');
        setMessages((prev) =>
          prev.filter((msg) => !(msg.id === assistantMessageId && msg.content === ''))
        );
      }
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleCopyMessage = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMsgId(id);
      setTimeout(() => setCopiedMsgId(null), 2000);
    } catch (err) {
      console.error('Copy message failed:', err);
    }
  };

  const handleExportChat = (format: 'markdown' | 'json') => {
    if (messages.length === 0) return;
    const title = conversations.find((c) => c._id === activeConversationId)?.title || 'chat-session';
    let fileContent = '';
    let fileName = '';

    if (format === 'markdown') {
      fileName = `${title.replace(/\s+/g, '_')}.md`;
      fileContent = `# ${title}\n\n` + messages.map((m) => 
        `### ${m.role === 'user' ? 'User' : 'Assistant'} (${m.createdAt ? new Date(m.createdAt).toLocaleTimeString() : ''})\n\n${m.content}\n`
      ).join('\n---\n\n');
    } else {
      fileName = `${title.replace(/\s+/g, '_')}.json`;
      fileContent = JSON.stringify(messages, null, 2);
    }

    const blob = new Blob([fileContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredConversations = conversations.filter((c) =>
    (c.title || 'Untitled Session').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const activeTitle = conversations.find((c) => c._id === activeConversationId)?.title || 'New Session';

  return (
    <div style={styles.appLayout}>
      {/* Collapsible Left Sidebar */}
      <aside
        style={{
          ...styles.sidebar,
          width: isSidebarOpen ? '280px' : '0px',
          padding: isSidebarOpen ? '16px 14px' : '0px',
          borderRightWidth: isSidebarOpen ? '1px' : '0px',
        }}
      >
        {/* Brand Header */}
        <div style={styles.sidebarHeader}>
          <div style={styles.brandContainer}>
            <div style={styles.brandIcon}>
              <Sparkles size={16} color="#ffffff" />
            </div>
            <div>
              <div style={styles.brandTitle}>CoreAI Studio</div>
              <div style={styles.brandSubtitle}>LLM Platform & Parser</div>
            </div>
          </div>
          <button
            onClick={() => setIsSidebarOpen(false)}
            title="Collapse Sidebar"
            style={styles.iconBtn}
          >
            <PanelLeftClose size={16} color="var(--text-muted)" />
          </button>
        </div>

        {/* View Mode Switcher Pill */}
        <div style={styles.tabSwitcher}>
          <button
            onClick={() => setViewMode('chat')}
            style={{
              ...styles.tabBtn,
              backgroundColor: viewMode === 'chat' ? 'var(--bg-surface)' : 'transparent',
              color: viewMode === 'chat' ? 'var(--text-primary)' : 'var(--text-muted)',
              boxShadow: viewMode === 'chat' ? 'var(--shadow-sm)' : 'none',
              fontWeight: viewMode === 'chat' ? 600 : 500,
            }}
          >
            <MessageSquare size={13} />
            <span>Chat Console</span>
          </button>
          <button
            onClick={() => setViewMode('extractor')}
            style={{
              ...styles.tabBtn,
              backgroundColor: viewMode === 'extractor' ? 'var(--bg-surface)' : 'transparent',
              color: viewMode === 'extractor' ? 'var(--text-primary)' : 'var(--text-muted)',
              boxShadow: viewMode === 'extractor' ? 'var(--shadow-sm)' : 'none',
              fontWeight: viewMode === 'extractor' ? 600 : 500,
            }}
          >
            <FileCheck2 size={13} />
            <span>Resume Parser</span>
          </button>
        </div>

        {viewMode === 'chat' ? (
          <>
            {/* New Conversation Button */}
            <button onClick={handleNewChat} style={styles.newChatBtn} disabled={isLoading}>
              <Plus size={15} color="#ffffff" />
              <span>New Conversation</span>
              <span style={styles.kbdShortcut}>⌘K</span>
            </button>

            {/* Search Filter for Sessions */}
            <div style={styles.searchWrapper}>
              <Search size={13} color="var(--text-muted)" />
              <input
                type="text"
                placeholder="Filter sessions..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={styles.sessionSearch}
              />
            </div>

            {/* Session List Header */}
            <div style={styles.sessionHeaderRow}>
              <span>RECENT SESSIONS</span>
              <span>{filteredConversations.length}</span>
            </div>

            {/* Conversation List */}
            <div style={styles.convList}>
              {filteredConversations.length === 0 ? (
                <div style={styles.emptySidebar}>
                  {conversations.length === 0 ? 'No prior sessions found' : 'No matching sessions'}
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const isActive = conv._id === activeConversationId;
                  return (
                    <div
                      key={conv._id}
                      onClick={() => handleSelectConversation(conv._id)}
                      style={{
                        ...styles.convItem,
                        backgroundColor: isActive ? 'var(--bg-surface-active)' : 'transparent',
                        borderColor: isActive ? 'var(--border-accent)' : 'transparent',
                      }}
                    >
                      <MessageSquare 
                        size={13} 
                        color={isActive ? 'var(--accent-primary)' : 'var(--text-muted)'} 
                        style={{ flexShrink: 0 }} 
                      />
                      <span
                        style={{
                          ...styles.convTitle,
                          color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                          fontWeight: isActive ? 600 : 450,
                        }}
                      >
                        {conv.title || 'Untitled Session'}
                      </span>
                      <button
                        onClick={(e) => handleDeleteConversation(e, conv._id)}
                        title="Delete session"
                        style={styles.deleteBtn}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </>
        ) : (
          <div style={styles.extractorInfoBox}>
            <div style={styles.infoBoxHeader}>
              <ShieldCheck size={16} color="var(--accent-primary)" />
              <strong style={{ fontSize: '0.80rem', color: 'var(--text-primary)' }}>Zod-Enforced Schema</strong>
            </div>
            <p style={styles.extractorInfoText}>
              Submits unstructured candidate summaries into a strict TypeScript schema with 2-turn self-correcting error reflection.
            </p>
          </div>
        )}

        {/* Sidebar Footer with Architecture Blueprint Link */}
        <div style={styles.sidebarFooter}>
          <button 
            style={styles.archSpecsBtn}
            onClick={() => setIsArchModalOpen(true)}
            title="Inspect System Architecture"
          >
            <Cpu size={14} color="var(--accent-primary)" />
            <span>Architecture & Specs</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div style={styles.mainContainer}>
        {viewMode === 'extractor' ? (
          <ResumeExtractor />
        ) : (
          <>
            {/* Top Navigation Bar */}
            <header style={styles.navbar}>
              <div style={styles.navLeft}>
                {!isSidebarOpen && (
                  <button
                    onClick={() => setIsSidebarOpen(true)}
                    title="Open Sidebar"
                    style={styles.sidebarToggleBtn}
                  >
                    <PanelLeft size={15} color="var(--text-secondary)" />
                  </button>
                )}
                <div style={styles.breadcrumbs}>
                  <span style={styles.breadcrumbMuted}>Sessions</span>
                  <ChevronRight size={13} color="var(--text-muted)" />
                  <span style={styles.navTitle}>{activeTitle}</span>
                </div>
              </div>

              {/* Right Controls */}
              <div style={styles.navRight}>
                {messages.length > 0 && (
                  <div style={styles.exportGroup}>
                    <button 
                      style={styles.navIconBtn} 
                      onClick={() => handleExportChat('markdown')}
                      title="Export as Markdown"
                    >
                      <Download size={13} />
                      <span style={{ fontSize: '0.72rem' }}>MD</span>
                    </button>
                    <button 
                      style={styles.navIconBtn} 
                      onClick={() => handleExportChat('json')}
                      title="Export as JSON"
                    >
                      <Download size={13} />
                      <span style={{ fontSize: '0.72rem' }}>JSON</span>
                    </button>
                  </div>
                )}

                {/* Model Parameters & Tools Toggle */}
                <button
                  onClick={() => setShowControls((prev) => !prev)}
                  style={{
                    ...styles.navIconBtn,
                    borderColor: showControls ? 'var(--border-accent)' : 'var(--border-subtle)',
                    color: showControls ? 'var(--badge-emerald-text)' : 'var(--text-secondary)',
                    backgroundColor: showControls ? 'var(--accent-subtle)' : 'var(--bg-app)',
                  }}
                  title="Toggle LLM Parameters & DB Tools"
                >
                  <SlidersHorizontal size={13} />
                  <span style={{ fontSize: '0.72rem' }}>Params</span>
                </button>

                {/* Model Pill */}
                <div style={styles.modelPill} onClick={() => setIsArchModalOpen(true)}>
                  <span className="live-dot" />
                  <span>Gemini Flash Cascade</span>
                </div>

                {/* Theme Toggle */}
                <button 
                  onClick={toggleTheme} 
                  style={styles.themeToggleBtn}
                  title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
                >
                  {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
                </button>
              </div>
            </header>

            {/* Conversation Flow */}
            <main style={styles.chatArea}>
              {messages.length === 0 ? (
                <div style={styles.emptyStateContainer} className="fade-in">
                  <div style={styles.emptyIconCircle}>
                    <Sparkles size={22} color="var(--accent-primary)" />
                  </div>
                  <h2 style={styles.emptyHeading}>Enterprise LLM Operations Console</h2>
                  <p style={styles.emptySubtext}>
                    Test sub-400ms chunked streaming, multi-turn memory persistence, and automated Gemini Flash failover.
                  </p>

                  {/* Starter Prompt Cards */}
                  <div style={styles.starterGrid}>
                    {STARTER_PROMPTS.map((starter, idx) => (
                      <div 
                        key={idx} 
                        style={styles.starterCard}
                        onClick={() => handleSubmit(starter.prompt)}
                      >
                        <div style={styles.starterTitleRow}>
                          <Terminal size={13} color="var(--accent-primary)" />
                          <span style={styles.starterTitle}>{starter.title}</span>
                        </div>
                        <p style={styles.starterDesc}>{starter.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      style={{
                        ...styles.messageRow,
                        justifyContent: isUser ? 'flex-end' : 'flex-start',
                      }}
                      className="fade-in"
                    >
                      <div
                        style={{
                          ...styles.messageContainer,
                          flexDirection: isUser ? 'row-reverse' : 'row',
                        }}
                      >
                        <div
                          style={{
                            ...styles.avatar,
                            backgroundColor: isUser ? 'var(--accent-primary)' : 'var(--bg-surface)',
                            borderColor: isUser ? 'var(--accent-primary)' : 'var(--border-subtle)',
                            color: isUser ? '#ffffff' : 'var(--accent-primary)',
                          }}
                        >
                          {isUser ? <User size={13} color="#ffffff" /> : <Bot size={14} color="var(--accent-primary)" />}
                        </div>

                        <div
                          style={{
                            ...styles.bubble,
                            backgroundColor: isUser ? 'var(--accent-primary)' : 'var(--bg-surface)',
                            color: isUser ? '#ffffff' : 'var(--text-primary)',
                            borderColor: isUser ? 'var(--accent-primary)' : 'var(--border-subtle)',
                            boxShadow: isUser 
                              ? '0 2px 8px rgba(16, 185, 129, 0.2)' 
                              : 'var(--shadow-sm)',
                          }}
                        >
                          {!isUser ? (
                            <div>
                              {msg.content ? (
                                <MarkdownRenderer content={msg.content} />
                              ) : null}
                              {isLoading && msg.id === messages[messages.length - 1]?.id && (
                                <span className="streaming-cursor" />
                              )}
                              {/* Bottom Message Action Bar */}
                              {msg.content && !isLoading && (
                                <div style={styles.msgActionBar}>
                                  <span style={styles.msgMeta}>
                                    {msg.ttftMs !== undefined ? `TTFT: ${msg.ttftMs}ms • ` : ''}
                                    {msg.content.length} chars • ~{Math.round(msg.content.length / 4)} tokens
                                  </span>
                                  <button
                                    onClick={() => handleCopyMessage(msg.id, msg.content)}
                                    style={styles.copyMsgBtn}
                                    title="Copy response"
                                  >
                                    {copiedMsgId === msg.id ? (
                                      <>
                                        <Check size={12} color="var(--accent-primary)" />
                                        <span style={{ color: 'var(--accent-primary)' }}>Copied</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy size={12} />
                                        <span>Copy</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div style={styles.userMessageText}>{msg.content}</div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {errorMessage && (
                <div style={styles.errorBanner} className="fade-in">
                  <AlertCircle size={15} color="var(--error-text)" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </main>

            {/* Input Composer */}
            <div style={styles.composerWrapper}>
              {showControls && (
                <div style={styles.controlsBar} className="fade-in">
                  <div style={styles.controlItem}>
                    <label style={styles.controlLabel}>Persona</label>
                    <select
                      value={personaKey}
                      onChange={(e) => setPersonaKey(e.target.value)}
                      style={styles.controlSelect}
                    >
                      {Object.entries(PERSONA_PRESETS).map(([key, val]) => (
                        <option key={key} value={key}>
                          {val.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={styles.controlItem}>
                    <label style={styles.controlLabel}>
                      Temp: <strong style={{ color: 'var(--text-primary)' }}>{temperature.toFixed(1)}</strong>
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="1.5"
                      step="0.1"
                      value={temperature}
                      onChange={(e) => setTemperature(parseFloat(e.target.value))}
                      style={styles.rangeInput}
                    />
                  </div>

                  <div style={styles.controlItem}>
                    <label style={styles.controlLabel}>Max Tokens</label>
                    <select
                      value={maxOutputTokens}
                      onChange={(e) => setMaxOutputTokens(Number(e.target.value))}
                      style={styles.controlSelect}
                    >
                      <option value={512}>512</option>
                      <option value={1024}>1024</option>
                      <option value={2048}>2048</option>
                      <option value={4096}>4096</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEnableTools((prev) => !prev)}
                    style={{
                      ...styles.toolToggleBtn,
                      backgroundColor: enableTools ? 'var(--badge-emerald-bg)' : 'var(--bg-app)',
                      borderColor: enableTools ? 'var(--badge-emerald-border)' : 'var(--border-subtle)',
                      color: enableTools ? 'var(--badge-emerald-text)' : 'var(--text-muted)',
                    }}
                    title="Enable Stage 3 Gemini Function Calling against MongoDB candidates"
                  >
                    <Database size={12} />
                    <span>DB Tools: {enableTools ? 'ON' : 'OFF'}</span>
                  </button>
                </div>
              )}

              <div style={styles.inputBox}>
                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={inputPrompt}
                  onChange={(e) => setInputPrompt(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask a systems question, evaluate algorithms, or generate code..."
                  disabled={isLoading}
                  style={styles.textarea}
                />
                
                {isLoading ? (
                  <button
                    onClick={handleStopGeneration}
                    style={styles.stopBtn}
                    title="Stop generation"
                  >
                    <Square size={13} color="#ffffff" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    onClick={() => handleSubmit()}
                    disabled={!inputPrompt.trim()}
                    style={{
                      ...styles.sendBtn,
                      backgroundColor: !inputPrompt.trim() ? 'var(--bg-surface-hover)' : 'var(--accent-primary)',
                      cursor: !inputPrompt.trim() ? 'not-allowed' : 'pointer',
                    }}
                    title="Send prompt (Enter)"
                  >
                    <Send 
                      size={14} 
                      color={!inputPrompt.trim() ? 'var(--text-muted)' : '#ffffff'} 
                    />
                  </button>
                )}
              </div>
              <div style={styles.footerNote}>
                HTTP Chunked Streaming with Gemini Flash Fleet Cascade • Shift+Enter for new line • Enter to send
              </div>
            </div>
          </>
        )}
      </div>

      {/* System Architecture & Blueprint Modal */}
      <ArchitectureModal 
        isOpen={isArchModalOpen} 
        onClose={() => setIsArchModalOpen(false)} 
      />
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  appLayout: {
    display: 'flex',
    height: '100vh',
    width: '100vw',
    backgroundColor: 'var(--bg-app)',
    color: 'var(--text-primary)',
    overflow: 'hidden',
  },
  sidebar: {
    backgroundColor: 'var(--bg-sidebar)',
    borderRight: '1px solid var(--border-subtle)',
    display: 'flex',
    flexDirection: 'column',
    transition: 'width 0.2s cubic-bezier(0.4, 0, 0.2, 1), padding 0.2s',
    overflow: 'hidden',
    boxSizing: 'border-box',
    zIndex: 10,
  },
  sidebarHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '14px',
    padding: '0 2px',
  },
  brandContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  brandIcon: {
    width: '28px',
    height: '28px',
    borderRadius: 'var(--radius-sm)',
    backgroundColor: 'var(--accent-primary)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: 'var(--shadow-glow)',
  },
  brandTitle: {
    fontSize: '0.88rem',
    fontWeight: 700,
    color: 'var(--text-primary)',
    lineHeight: 1.2,
  },
  brandSubtitle: {
    fontSize: '0.68rem',
    color: 'var(--text-muted)',
    fontWeight: 500,
  },
  tabSwitcher: {
    display: 'flex',
    gap: '3px',
    padding: '3px',
    backgroundColor: 'var(--bg-app)',
    borderRadius: 'var(--radius-md)',
    marginBottom: '12px',
    border: '1px solid var(--border-subtle)',
  },
  tabBtn: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '6px 8px',
    borderRadius: 'var(--radius-sm)',
    fontSize: '0.76rem',
    border: 'none',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  newChatBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: '8px 12px',
    borderRadius: 'var(--radius-md)',
    border: 'none',
    backgroundColor: 'var(--accent-primary)',
    color: '#ffffff',
    fontSize: '0.80rem',
    fontWeight: 600,
    cursor: 'pointer',
    marginBottom: '10px',
    boxShadow: 'var(--shadow-glow)',
    transition: 'background-color 0.15s ease',
  },
  kbdShortcut: {
    fontSize: '0.64rem',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    padding: '1px 5px',
    borderRadius: '4px',
    fontFamily: 'JetBrains Mono, monospace',
    marginLeft: 'auto',
  },
  searchWrapper: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-sm)',
    padding: '5px 8px',
    marginBottom: '10px',
  },
  sessionSearch: {
    background: 'transparent',
    border: 'none',
    outline: 'none',
    color: 'var(--text-primary)',
    fontSize: '0.74rem',
    width: '100%',
  },
  sessionHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '0.66rem',
    fontWeight: 700,
    letterSpacing: '0.05em',
    color: 'var(--text-muted)',
    padding: '0 4px 6px 4px',
  },
  convList: {
    flex: 1,
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  convItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '7px 9px',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    border: '1px solid transparent',
    transition: 'all 0.12s ease',
  },
  convTitle: {
    flex: 1,
    fontSize: '0.80rem',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  deleteBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    padding: '4px',
    borderRadius: 'var(--radius-sm)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'color 0.12s ease',
  },
  emptySidebar: {
    color: 'var(--text-muted)',
    fontSize: '0.76rem',
    textAlign: 'center',
    marginTop: '32px',
  },
  extractorInfoBox: {
    padding: '12px',
    backgroundColor: 'var(--accent-subtle)',
    borderRadius: 'var(--radius-md)',
    border: '1px solid var(--accent-border)',
  },
  infoBoxHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    marginBottom: '6px',
  },
  extractorInfoText: {
    fontSize: '0.74rem',
    color: 'var(--text-secondary)',
    lineHeight: 1.45,
    margin: 0,
  },
  sidebarFooter: {
    marginTop: 'auto',
    paddingTop: '10px',
    borderTop: '1px solid var(--border-subtle)',
  },
  archSpecsBtn: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 10px',
    backgroundColor: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    color: 'var(--text-secondary)',
    fontSize: '0.76rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  mainContainer: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    backgroundColor: 'var(--bg-app)',
    overflow: 'hidden',
    alignItems: 'stretch',
  },
  navbar: {
    height: '50px',
    borderBottom: '1px solid var(--border-subtle)',
    backgroundColor: 'var(--bg-sidebar)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 20px',
    flexShrink: 0,
  },
  navLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  sidebarToggleBtn: {
    background: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-sm)',
    padding: '5px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  breadcrumbs: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  breadcrumbMuted: {
    fontSize: '0.78rem',
    color: 'var(--text-muted)',
    fontWeight: 500,
  },
  navTitle: {
    fontSize: '0.82rem',
    fontWeight: 600,
    color: 'var(--text-primary)',
    maxWidth: '320px',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  navRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  exportGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
  },
  navIconBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    background: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-sm)',
    color: 'var(--text-secondary)',
    padding: '4px 8px',
    cursor: 'pointer',
    fontSize: '0.72rem',
  },
  modelPill: {
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
    padding: '4px 10px',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--badge-emerald-bg)',
    border: '1px solid var(--badge-emerald-border)',
    color: 'var(--badge-emerald-text)',
    fontSize: '0.72rem',
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: 'JetBrains Mono, monospace',
  },
  themeToggleBtn: {
    background: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-sm)',
    padding: '5px',
    cursor: 'pointer',
    color: 'var(--text-secondary)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: {
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '4px',
    borderRadius: 'var(--radius-sm)',
  },
  chatArea: {
    flex: 1,
    overflowY: 'auto',
    padding: '24px 20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    maxWidth: '860px',
    width: '100%',
    margin: '0 auto',
    boxSizing: 'border-box',
  },
  emptyStateContainer: {
    margin: 'auto',
    textAlign: 'center',
    maxWidth: '560px',
    padding: '30px 16px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: '46px',
    height: '46px',
    borderRadius: 'var(--radius-md)',
    backgroundColor: 'var(--accent-subtle)',
    border: '1px solid var(--accent-border)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '14px',
  },
  emptyHeading: {
    fontSize: '1.2rem',
    fontWeight: 700,
    color: 'var(--text-primary)',
    margin: '0 0 6px 0',
  },
  emptySubtext: {
    fontSize: '0.82rem',
    color: 'var(--text-secondary)',
    lineHeight: 1.5,
    margin: '0 0 24px 0',
  },
  starterGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '10px',
    width: '100%',
  },
  starterCard: {
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    padding: '12px 14px',
    textAlign: 'left',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  starterTitleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    marginBottom: '4px',
  },
  starterTitle: {
    fontSize: '0.80rem',
    fontWeight: 600,
    color: 'var(--text-primary)',
  },
  starterDesc: {
    fontSize: '0.72rem',
    color: 'var(--text-muted)',
    lineHeight: 1.4,
    margin: 0,
  },
  messageRow: {
    display: 'flex',
    width: '100%',
  },
  messageContainer: {
    display: 'flex',
    gap: '10px',
    maxWidth: '85%',
  },
  avatar: {
    width: '28px',
    height: '28px',
    borderRadius: 'var(--radius-sm)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: '2px',
    borderWidth: '1px',
    borderStyle: 'solid',
  },
  bubble: {
    padding: '12px 16px',
    borderRadius: 'var(--radius-lg)',
    borderWidth: '1px',
    borderStyle: 'solid',
    maxWidth: '100%',
    wordBreak: 'break-word',
  },
  userMessageText: {
    fontSize: '0.88rem',
    color: '#ffffff',
    whiteSpace: 'pre-wrap',
    lineHeight: 1.55,
  },
  msgActionBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: '10px',
    paddingTop: '8px',
    borderTop: '1px solid var(--border-subtle)',
  },
  msgMeta: {
    fontSize: '0.68rem',
    color: 'var(--text-muted)',
    fontFamily: 'JetBrains Mono, monospace',
  },
  copyMsgBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    background: 'transparent',
    border: 'none',
    color: 'var(--text-muted)',
    fontSize: '0.70rem',
    cursor: 'pointer',
    padding: '2px 6px',
    borderRadius: 'var(--radius-sm)',
    transition: 'color 0.15s ease',
  },
  errorBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 14px',
    backgroundColor: 'var(--error-bg)',
    border: '1px solid var(--error-border)',
    borderRadius: 'var(--radius-md)',
    color: 'var(--error-text)',
    fontSize: '0.80rem',
  },
  composerWrapper: {
    maxWidth: '860px',
    width: '100%',
    margin: '0 auto',
    padding: '0 20px 18px 20px',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    flexShrink: 0,
  },
  controlsBar: {
    width: '100%',
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    padding: '10px 14px',
    marginBottom: '8px',
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    boxShadow: 'var(--shadow-sm)',
  },
  controlItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  controlLabel: {
    fontSize: '0.72rem',
    color: 'var(--text-muted)',
    fontFamily: 'JetBrains Mono, monospace',
  },
  controlSelect: {
    backgroundColor: 'var(--bg-app)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-sm)',
    padding: '4px 8px',
    fontSize: '0.74rem',
    outline: 'none',
    cursor: 'pointer',
  },
  rangeInput: {
    width: '80px',
    accentColor: 'var(--accent-primary)',
    cursor: 'pointer',
  },
  toolToggleBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '4px 10px',
    borderRadius: 'var(--radius-full)',
    borderWidth: '1px',
    borderStyle: 'solid',
    fontSize: '0.72rem',
    fontWeight: 600,
    fontFamily: 'JetBrains Mono, monospace',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  inputBox: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: '10px',
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-medium)',
    borderRadius: 'var(--radius-lg)',
    padding: '10px 14px',
    boxShadow: 'var(--shadow-sm)',
    width: '100%',
    boxSizing: 'border-box',
  },
  textarea: {
    flex: 1,
    background: 'transparent',
    border: 'none',
    outline: 'none',
    color: 'var(--text-primary)',
    fontSize: '0.88rem',
    resize: 'none',
    fontFamily: 'inherit',
    lineHeight: 1.45,
    maxHeight: '180px',
  },
  sendBtn: {
    width: '32px',
    height: '32px',
    borderRadius: 'var(--radius-sm)',
    border: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'all 0.15s ease',
    flexShrink: 0,
  },
  stopBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    height: '32px',
    padding: '0 10px',
    borderRadius: 'var(--radius-sm)',
    border: 'none',
    backgroundColor: '#ef4444',
    color: '#ffffff',
    fontSize: '0.74rem',
    fontWeight: 600,
    cursor: 'pointer',
    flexShrink: 0,
  },
  footerNote: {
    textAlign: 'center',
    fontSize: '0.68rem',
    color: 'var(--text-muted)',
    marginTop: '6px',
    fontFamily: 'JetBrains Mono, monospace',
  },
};
