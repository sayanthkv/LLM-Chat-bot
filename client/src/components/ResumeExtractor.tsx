import React, { useState, useEffect } from 'react';
import type { ParsedResume, ExtractionRecord, ExperienceLevel, MatchAnalysis } from '../types';
import { 
  FileText, 
  Sparkles, 
  Briefcase, 
  GraduationCap, 
  Code2, 
  MapPin, 
  Mail, 
  Phone, 
  AlertCircle, 
  Loader2,
  Clock,
  Copy,
  Check,
  Download,
  Trash2,
  Search,
  ShieldCheck,
  Code,
  Target,
  CheckCircle2,
  XCircle,
  HelpCircle
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const SAMPLE_RESUMES = {
  ai_engineer: `Alex Chen
San Francisco, CA | alex.chen@domain.io | +1 (555) 382-9102 | linkedin.com/in/alexchen-ai

Professional Summary:
Lead AI & Distributed Systems Engineer with 7+ years of experience architecting LLM-orchestrated microservices, low-latency token streaming pipelines, and vector retrieval architectures. Proven track record reducing inference TTFT by 45% and maintaining 99.99% availability for enterprise generative AI applications.

Technical Skills:
Python, TypeScript, Node.js, Go, PyTorch, LangChain, Google Gemini API, OpenAI SDK, Docker, Kubernetes, Redis, PostgreSQL, MongoDB, Kafka, AWS, Vector DBs (Pinecone, Qdrant), Zod, Express.

Work Experience:
Principal AI Platform Engineer @ NeuralEdge Systems (2022 - Present)
- Architected multi-model LLM gateway routing 25M daily inferences across Gemini and Claude with sub-350ms TTFT.
- Implemented automated AST self-healing retry pipelines using Zod, cutting schema parsing errors from 14% to 0.02%.
- Designed hybrid vector-sparse RAG architecture achieving 92% retrieval precision on 10M+ technical documents.

Senior Backend Engineer @ CloudScale Technologies (2019 - 2022)
- Built high-throughput WebSocket & SSE event bus handling 120k concurrent connected clients.
- Optimized PostgreSQL compound indexing and query execution plans, reducing p99 response times by 60%.
- Mentored a distributed team of 8 engineers and spearheaded strict automated CI/CD security scanning.

Education:
Master of Science in Computer Science, Stanford University (2019)
Bachelor of Science in Software Engineering, UC Berkeley (2017)`,

  backend_lead: `Samantha Rivera
Seattle, WA | s.rivera@techcorp.net | +1 (206) 441-8930

Summary:
Senior Backend Infrastructure Engineer specializing in distributed databases, fault-tolerant RPC services, and cloud-native architecture. 6 years of expertise leading microservice modernization and zero-downtime database migrations.

Skills:
Go, Java, Rust, gRPC, Apache Kafka, Cassandra, CockroachDB, Kubernetes, Terraform, Prometheus, Grafana, Linux Systems Programming.

Work Experience:
Staff Infrastructure Engineer @ DataFlow Corp (2021 - Present)
- Engineered event-driven Kafka streaming pipeline ingesting 4GB/sec of telemetry events with zero data loss.
- Deployed multi-region CockroachDB cluster ensuring sub-10ms transactional latency across 3 geographic zones.

Software Engineer II @ Hyperion Labs (2018 - 2021)
- Developed REST and gRPC microservices in Go, decreasing server memory footprint by 40%.
- Built automated chaos engineering suites utilizing Chaos Mesh to proactively discover circuit-breaker flaws.

Education:
B.S. in Computer Science, University of Washington (2018)`,
};

export const ResumeExtractor: React.FC = () => {
  const [inputText, setInputText] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [currentExtraction, setCurrentExtraction] = useState<ParsedResume | null>(null);
  const [history, setHistory] = useState<ExtractionRecord[]>([]);
  const [historySearch, setHistorySearch] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'visual' | 'json' | 'match'>('visual');
  const [copied, setCopied] = useState<boolean>(false);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [jobDescription, setJobDescription] = useState<string>('');
  const [matchLoading, setMatchLoading] = useState<boolean>(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [matchResult, setMatchResult] = useState<MatchAnalysis | null>(null);

  const fetchHistory = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/extractions`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setHistory(data.data);
      }
    } catch (err) {
      console.error('Failed to load past extractions:', err);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleExtract = async () => {
    const trimmed = inputText.trim();
    if (!trimmed) {
      setErrorMsg('Please enter or paste resume text first.');
      return;
    }

    if (trimmed.length < 50) {
      setErrorMsg('Resume text must be at least 50 characters to produce a valid candidate profile.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    const startTime = performance.now();

    try {
      const response = await fetch(`${API_BASE}/api/extract`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Extraction failed schema validation');
      }

      setLatencyMs(Math.round(performance.now() - startTime));
      setCurrentExtraction(result.data.candidate);
      fetchHistory();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An error occurred during extraction';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteHistory = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      const res = await fetch(`${API_BASE}/api/extractions/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setHistory((prev) => prev.filter((item) => item._id !== id));
      }
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  const loadPastRecord = (rec: ExtractionRecord) => {
    setCurrentExtraction(rec.candidate);
    setInputText(rec.rawText);
    setErrorMsg(null);
    setLatencyMs(null);
    setMatchResult(null);
    setMatchError(null);
  };

  const handleAnalyzeMatch = async () => {
    if (!currentExtraction) return;
    const trimmedJd = jobDescription.trim();
    if (trimmedJd.length < 30) {
      setMatchError('Please enter a Job Description (at least 30 characters).');
      return;
    }

    setMatchLoading(true);
    setMatchError(null);
    try {
      const response = await fetch(`${API_BASE}/api/match`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          candidate: currentExtraction,
          jobDescription: trimmedJd,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Failed to analyze job match');
      }
      setMatchResult(result.data);
    } catch (err: unknown) {
      setMatchError(err instanceof Error ? err.message : 'Match analysis failed');
    } finally {
      setMatchLoading(false);
    }
  };

  const SAMPLE_JD = `Senior Full-Stack AI Engineer
We are looking for a Senior Full-Stack AI Engineer to build production LLM applications.
Requirements:
- 5+ years of experience with TypeScript, Node.js, React, and Express
- Hands-on experience with Google Gemini API or OpenAI SDK, streaming (SSE/Chunked HTTP), and Zod structured outputs
- Production experience with MongoDB, Redis caching, Docker, and Kubernetes
- Strong understanding of RAG pipelines, vector databases (Pinecone or MongoDB Atlas Vector Search), and automated LLM evals`;

  const handleCopyJson = async () => {
    if (!currentExtraction) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(currentExtraction, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Copy failed:', err);
    }
  };

  const handleDownloadJson = () => {
    if (!currentExtraction) return;
    const blob = new Blob([JSON.stringify(currentExtraction, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentExtraction.candidateName.replace(/\s+/g, '_')}_parsed.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredHistory = history.filter((item) => 
    item.candidate.candidateName.toLowerCase().includes(historySearch.toLowerCase()) ||
    item.candidate.experienceLevel.toLowerCase().includes(historySearch.toLowerCase())
  );

  const getLevelBadgeColor = (level: ExperienceLevel) => {
    switch (level) {
      case 'LEAD':
        return { bg: 'var(--badge-indigo-bg)', text: 'var(--badge-indigo-text)', border: 'var(--badge-indigo-border)' };
      case 'SENIOR':
        return { bg: 'var(--badge-emerald-bg)', text: 'var(--badge-emerald-text)', border: 'var(--badge-emerald-border)' };
      case 'MID':
        return { bg: 'var(--badge-amber-bg)', text: 'var(--badge-amber-text)', border: 'var(--badge-amber-border)' };
      default:
        return { bg: 'var(--bg-surface-hover)', text: 'var(--text-secondary)', border: 'var(--border-subtle)' };
    }
  };

  return (
    <div className="extractor-container">
      {/* Top Banner */}
      <div style={styles.topHeader}>
        <div>
          <div style={styles.headerTitleRow}>
            <div style={styles.headerIcon}>
              <ShieldCheck size={20} color="var(--accent-primary)" />
            </div>
            <div>
              <h2 style={styles.headerTitle}>Smart Candidate Extractor</h2>
              <p style={styles.headerSubtitle}>
                Transforms noisy unstructured resumes into strict, Zod-validated JSON with self-healing retry recovery.
              </p>
            </div>
          </div>
        </div>

        {/* Quick Sample Fill for Recruiters */}
        <div style={styles.sampleLoaderBar}>
          <span style={styles.sampleLabel}>Sample:</span>
          <button 
            style={styles.sampleBtn}
            onClick={() => setInputText(SAMPLE_RESUMES.ai_engineer)}
          >
            AI Engineer
          </button>
          <button 
            style={styles.sampleBtn}
            onClick={() => setInputText(SAMPLE_RESUMES.backend_lead)}
          >
            Backend Lead
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="extractor-grid">
        {/* Left Column: Input Box & Past Records */}
        <div style={styles.leftCol}>
          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <label style={styles.label}>
                <FileText size={15} color="var(--text-muted)" />
                <span>Raw Unstructured Resume</span>
              </label>
              {inputText.length > 0 && (
                <button 
                  style={styles.clearTextBtn}
                  onClick={() => setInputText('')}
                >
                  Clear
                </button>
              )}
            </div>

            <textarea
              style={styles.textarea}
              rows={9}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Paste raw resume, bio, or LinkedIn summary here (minimum 50 characters)..."
              disabled={loading}
            />

            <div style={styles.actionRow}>
              <div style={styles.charStats}>
                <span>{inputText.length} characters</span>
                {inputText.length > 0 && inputText.length < 50 && (
                  <span style={{ color: 'var(--error-text)', fontSize: '0.72rem' }}>
                    (Needs {50 - inputText.length} more)
                  </span>
                )}
              </div>

              <button
                style={{
                  ...styles.submitBtn,
                  opacity: loading || inputText.trim().length < 50 ? 0.6 : 1,
                  cursor: loading || inputText.trim().length < 50 ? 'not-allowed' : 'pointer',
                }}
                onClick={handleExtract}
                disabled={loading || inputText.trim().length < 50}
              >
                {loading ? (
                  <>
                    <Loader2 size={15} className="spin" />
                    <span>Extracting & Validating...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={15} />
                    <span>Extract Candidate</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div style={styles.errorBanner}>
              <AlertCircle size={15} color="var(--error-text)" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Past Stored Records */}
          <div style={styles.historyCard}>
            <div style={styles.historyTopRow}>
              <div style={styles.historyHeaderTitle}>
                <Clock size={14} color="var(--text-muted)" />
                <span>Stored Extractions ({history.length})</span>
              </div>
              <div style={styles.searchBox}>
                <Search size={13} color="var(--text-muted)" />
                <input
                  type="text"
                  placeholder="Filter candidates..."
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  style={styles.searchInput}
                />
              </div>
            </div>

            <div style={styles.historyList}>
              {filteredHistory.length === 0 ? (
                <div style={styles.emptyHistory}>
                  {history.length === 0 ? 'No candidates extracted yet.' : 'No candidates match filter.'}
                </div>
              ) : (
                filteredHistory.map((item) => {
                  const badgeStyle = getLevelBadgeColor(item.candidate.experienceLevel);
                  return (
                    <div
                      key={item._id}
                      onClick={() => loadPastRecord(item)}
                      style={styles.historyItem}
                    >
                      <div style={styles.historyItemLeft}>
                        <span style={styles.historyName}>
                          {item.candidate.candidateName}
                        </span>
                        <span style={styles.historyRole}>
                          {item.candidate.workExperience[0]?.role || 'Candidate'}
                        </span>
                      </div>
                      <div style={styles.historyItemRight}>
                        <span
                          style={{
                            ...styles.historyBadge,
                            backgroundColor: badgeStyle.bg,
                            color: badgeStyle.text,
                            borderColor: badgeStyle.border,
                          }}
                        >
                          {item.candidate.experienceLevel}
                        </span>
                        <button
                          onClick={(e) => handleDeleteHistory(e, item._id)}
                          title="Delete candidate"
                          style={styles.deleteHistBtn}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Structured Output Display */}
        <div style={styles.rightCol}>
          {currentExtraction ? (
            <div style={styles.resultCard}>
              {/* Header Action Bar */}
              <div style={styles.resultToolbar}>
                <div style={styles.tabToggleGroup}>
                  <button
                    onClick={() => setActiveTab('visual')}
                    style={{
                      ...styles.tabSwitchBtn,
                      backgroundColor: activeTab === 'visual' ? 'var(--bg-surface)' : 'transparent',
                      color: activeTab === 'visual' ? 'var(--text-primary)' : 'var(--text-muted)',
                      boxShadow: activeTab === 'visual' ? 'var(--shadow-sm)' : 'none',
                    }}
                  >
                    Structured View
                  </button>
                  <button
                    onClick={() => setActiveTab('json')}
                    style={{
                      ...styles.tabSwitchBtn,
                      backgroundColor: activeTab === 'json' ? 'var(--bg-surface)' : 'transparent',
                      color: activeTab === 'json' ? 'var(--text-primary)' : 'var(--text-muted)',
                      boxShadow: activeTab === 'json' ? 'var(--shadow-sm)' : 'none',
                    }}
                  >
                    <Code size={13} />
                    <span>Raw JSON AST</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('match')}
                    style={{
                      ...styles.tabSwitchBtn,
                      backgroundColor: activeTab === 'match' ? 'var(--bg-surface)' : 'transparent',
                      color: activeTab === 'match' ? 'var(--accent-primary)' : 'var(--text-muted)',
                      boxShadow: activeTab === 'match' ? 'var(--shadow-sm)' : 'none',
                    }}
                  >
                    <Target size={13} />
                    <span>JD Match</span>
                  </button>
                </div>

                <div style={styles.toolBtnGroup}>
                  {latencyMs && (
                    <div style={styles.latencyBadge}>
                      <span className="live-dot" />
                      <span>{latencyMs}ms</span>
                    </div>
                  )}
                  <button onClick={handleCopyJson} style={styles.toolBtn} title="Copy JSON payload">
                    {copied ? <Check size={14} color="var(--accent-primary)" /> : <Copy size={14} />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button onClick={handleDownloadJson} style={styles.toolBtn} title="Download JSON file">
                    <Download size={14} />
                    <span>Export</span>
                  </button>
                </div>
              </div>

              {activeTab === 'visual' ? (
                <div style={styles.parsedContent}>
                  {/* Candidate Header Banner */}
                  <div style={styles.candidateHeader}>
                    <div>
                      <h3 style={styles.candidateName}>
                        {currentExtraction.candidateName}
                      </h3>
                      <div style={styles.contactRow}>
                        {currentExtraction.email && (
                          <span style={styles.contactItem}>
                            <Mail size={13} color="var(--text-muted)" />
                            {currentExtraction.email}
                          </span>
                        )}
                        {currentExtraction.phone && (
                          <span style={styles.contactItem}>
                            <Phone size={13} color="var(--text-muted)" />
                            {currentExtraction.phone}
                          </span>
                        )}
                        {currentExtraction.location && (
                          <span style={styles.contactItem}>
                            <MapPin size={13} color="var(--text-muted)" />
                            {currentExtraction.location}
                          </span>
                        )}
                      </div>
                    </div>

                    {(() => {
                      const badgeStyle = getLevelBadgeColor(currentExtraction.experienceLevel);
                      return (
                        <span
                          style={{
                            ...styles.levelBadge,
                            backgroundColor: badgeStyle.bg,
                            color: badgeStyle.text,
                            borderColor: badgeStyle.border,
                          }}
                        >
                          {currentExtraction.experienceLevel}
                        </span>
                      );
                    })()}
                  </div>

                  {currentExtraction.summary && (
                    <div style={styles.summaryBox}>
                      <p style={styles.summaryText}>{currentExtraction.summary}</p>
                    </div>
                  )}

                  {/* Skills Section */}
                  <div style={styles.section}>
                    <div style={styles.sectionTitle}>
                      <Code2 size={15} color="var(--accent-primary)" />
                      <span>Verified Technical Skills ({currentExtraction.technicalSkills.length})</span>
                    </div>
                    <div style={styles.skillsWrapper}>
                      {currentExtraction.technicalSkills.map((skill, idx) => (
                        <span key={idx} style={styles.skillTag}>
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Work Experience */}
                  <div style={styles.section}>
                    <div style={styles.sectionTitle}>
                      <Briefcase size={15} color="var(--accent-primary)" />
                      <span>Work History ({currentExtraction.workExperience.length})</span>
                    </div>
                    <div style={styles.timeline}>
                      {currentExtraction.workExperience.map((exp, idx) => (
                        <div key={idx} style={styles.timelineItem}>
                          <div style={styles.jobHeader}>
                            <div style={styles.jobTitleRow}>
                              <strong style={styles.jobRole}>{exp.role}</strong>
                              <span style={styles.jobCompany}>@ {exp.company}</span>
                            </div>
                            {(exp.startDate || exp.endDate) && (
                              <span style={styles.jobDates}>
                                {exp.startDate || 'N/A'} — {exp.endDate || 'Present'}
                              </span>
                            )}
                          </div>
                          {exp.keyHighlights && exp.keyHighlights.length > 0 && (
                            <ul style={styles.highlightsList}>
                              {exp.keyHighlights.map((hl, hIdx) => (
                                <li key={hIdx} style={styles.highlightBullet}>{hl}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Education */}
                  {currentExtraction.education && currentExtraction.education.length > 0 && (
                    <div style={styles.section}>
                      <div style={styles.sectionTitle}>
                        <GraduationCap size={15} color="var(--accent-primary)" />
                        <span>Education</span>
                      </div>
                      <div style={styles.eduGrid}>
                        {currentExtraction.education.map((edu, idx) => (
                          <div key={idx} style={styles.eduItem}>
                            <div>
                              <strong style={{ color: 'var(--text-primary)' }}>{edu.degree}</strong>
                              <div style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', marginTop: '2px' }}>
                                {edu.institution}
                              </div>
                            </div>
                            {edu.graduationYear && (
                              <span style={styles.eduYear}>{edu.graduationYear}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : activeTab === 'json' ? (
                <div style={styles.jsonViewContainer}>
                  <pre style={styles.jsonPre}>
                    <code>{JSON.stringify(currentExtraction, null, 2)}</code>
                  </pre>
                </div>
              ) : (
                <div style={styles.parsedContent}>
                  <div style={styles.matchInputBox}>
                    <div style={styles.cardHeader}>
                      <label style={styles.label}>
                        <Target size={14} color="var(--accent-primary)" />
                        <span>Target Job Description</span>
                      </label>
                      <button
                        type="button"
                        style={styles.sampleBtn}
                        onClick={() => setJobDescription(SAMPLE_JD)}
                      >
                        Load Sample JD
                      </button>
                    </div>
                    <textarea
                      style={styles.textarea}
                      rows={4}
                      value={jobDescription}
                      onChange={(e) => setJobDescription(e.target.value)}
                      placeholder="Paste target Job Description to evaluate candidate fit, missing skills, and tailored interview questions..."
                      disabled={matchLoading}
                    />
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
                      <button
                        type="button"
                        style={{
                          ...styles.submitBtn,
                          opacity: matchLoading || jobDescription.trim().length < 30 ? 0.6 : 1,
                          cursor: matchLoading || jobDescription.trim().length < 30 ? 'not-allowed' : 'pointer',
                        }}
                        onClick={handleAnalyzeMatch}
                        disabled={matchLoading || jobDescription.trim().length < 30}
                      >
                        {matchLoading ? (
                          <>
                            <Loader2 size={14} className="spin" />
                            <span>Scoring Fit...</span>
                          </>
                        ) : (
                          <>
                            <Target size={14} />
                            <span>Analyze Candidate Fit</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {matchError && (
                    <div style={styles.errorBanner}>
                      <AlertCircle size={15} color="var(--error-text)" />
                      <span>{matchError}</span>
                    </div>
                  )}

                  {matchResult && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }} className="fade-in">
                      {/* Score Banner */}
                      <div style={styles.matchScoreCard}>
                        <div style={styles.matchScoreTop}>
                          <div>
                            <div style={styles.matchScoreLabel}>OVERALL FIT SCORE</div>
                            <div style={styles.matchScoreValue}>{matchResult.matchScore}%</div>
                          </div>
                          <span
                            style={{
                              ...styles.levelBadge,
                              backgroundColor:
                                matchResult.matchScore >= 75
                                  ? 'var(--badge-emerald-bg)'
                                  : matchResult.matchScore >= 50
                                  ? 'var(--badge-amber-bg)'
                                  : 'var(--error-bg)',
                              color:
                                matchResult.matchScore >= 75
                                  ? 'var(--badge-emerald-text)'
                                  : matchResult.matchScore >= 50
                                  ? 'var(--badge-amber-text)'
                                  : 'var(--error-text)',
                              borderColor:
                                matchResult.matchScore >= 75
                                  ? 'var(--badge-emerald-border)'
                                  : matchResult.matchScore >= 50
                                  ? 'var(--badge-amber-border)'
                                  : 'var(--error-border)',
                            }}
                          >
                            {matchResult.verdict.replace('_', ' ')}
                          </span>
                        </div>
                        <div style={styles.progressTrack}>
                          <div
                            style={{
                              ...styles.progressFill,
                              width: `${matchResult.matchScore}%`,
                              backgroundColor:
                                matchResult.matchScore >= 75
                                  ? 'var(--accent-primary)'
                                  : matchResult.matchScore >= 50
                                  ? '#f59e0b'
                                  : '#ef4444',
                            }}
                          />
                        </div>
                        <p style={styles.summaryText}>{matchResult.summary}</p>
                      </div>

                      {/* Matched vs Missing Skills */}
                      <div className="match-skills-grid">
                        <div style={styles.matchSkillBox}>
                          <div style={styles.sectionTitle}>
                            <CheckCircle2 size={14} color="var(--accent-primary)" />
                            <span>Matched Skills ({matchResult.matchedSkills.length})</span>
                          </div>
                          <div style={styles.skillsWrapper}>
                            {matchResult.matchedSkills.map((s, i) => (
                              <span key={i} style={styles.skillTag}>{s}</span>
                            ))}
                          </div>
                        </div>

                        <div style={styles.matchSkillBox}>
                          <div style={styles.sectionTitle}>
                            <XCircle size={14} color="#f59e0b" />
                            <span>Missing / Gap Skills ({matchResult.missingSkills.length})</span>
                          </div>
                          <div style={styles.skillsWrapper}>
                            {matchResult.missingSkills.length === 0 ? (
                              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>None detected</span>
                            ) : (
                              matchResult.missingSkills.map((s, i) => (
                                <span key={i} style={styles.missingSkillTag}>{s}</span>
                              ))
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Tailored Interview Questions */}
                      <div style={styles.section}>
                        <div style={styles.sectionTitle}>
                          <HelpCircle size={14} color="var(--accent-primary)" />
                          <span>AI-Generated Interview Questions</span>
                        </div>
                        <div style={styles.timeline}>
                          {matchResult.interviewQuestions.map((q, idx) => (
                            <div key={idx} style={styles.timelineItem}>
                              <div style={{ fontSize: '0.68rem', color: 'var(--accent-primary)', fontWeight: 700, marginBottom: '4px', fontFamily: 'JetBrains Mono, monospace' }}>
                                FOCUS: {q.focusArea.toUpperCase()}
                              </div>
                              <div style={{ fontSize: '0.82rem', color: 'var(--text-primary)', lineHeight: 1.45 }}>
                                {q.question}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div style={styles.placeholderCard}>
              <div style={styles.placeholderIconWrap}>
                <Sparkles size={28} color="var(--text-muted)" />
              </div>
              <h4 style={styles.placeholderHeading}>No Candidate Loaded</h4>
              <p style={styles.placeholderText}>
                Select a sample profile from above or paste resume text into the left editor to trigger schema-validated extraction.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const styles: { [key: string]: React.CSSProperties } = {
  container: {
    padding: '24px 32px',
    maxWidth: '1360px',
    margin: '0 auto',
    width: '100%',
    height: '100%',
    overflowY: 'auto',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  topHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '14px',
    paddingBottom: '16px',
    borderBottom: '1px solid var(--border-subtle)',
  },
  headerTitleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  headerIcon: {
    width: '38px',
    height: '38px',
    borderRadius: 'var(--radius-md)',
    backgroundColor: 'var(--accent-subtle)',
    border: '1px solid var(--accent-border)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: '1.15rem',
    fontWeight: 700,
    color: 'var(--text-primary)',
    margin: 0,
  },
  headerSubtitle: {
    fontSize: '0.80rem',
    color: 'var(--text-secondary)',
    margin: '3px 0 0 0',
  },
  sampleLoaderBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: 'var(--bg-surface)',
    padding: '6px 10px',
    borderRadius: 'var(--radius-md)',
    border: '1px solid var(--border-subtle)',
  },
  sampleLabel: {
    fontSize: '0.72rem',
    color: 'var(--text-muted)',
    fontWeight: 600,
    textTransform: 'uppercase',
  },
  sampleBtn: {
    background: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    color: 'var(--text-primary)',
    fontSize: '0.74rem',
    padding: '4px 10px',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    fontWeight: 500,
    transition: 'all 0.15s ease',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1.25fr',
    gap: '22px',
    alignItems: 'start',
    flex: 1,
  },
  leftCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  rightCol: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
  },
  card: {
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-lg)',
    padding: '16px',
    boxShadow: 'var(--shadow-sm)',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '10px',
  },
  label: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '0.80rem',
    fontWeight: 600,
    color: 'var(--text-secondary)',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  clearTextBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--text-muted)',
    fontSize: '0.72rem',
    cursor: 'pointer',
    padding: '2px 6px',
  },
  textarea: {
    width: '100%',
    backgroundColor: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    padding: '12px 14px',
    color: 'var(--text-primary)',
    fontSize: '0.84rem',
    lineHeight: 1.55,
    fontFamily: 'JetBrains Mono, monospace',
    resize: 'vertical',
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.15s ease',
  },
  actionRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: '12px',
  },
  charStats: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '0.74rem',
    color: 'var(--text-muted)',
    fontFamily: 'JetBrains Mono, monospace',
  },
  submitBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: 'var(--accent-primary)',
    color: '#ffffff',
    border: 'none',
    padding: '8px 16px',
    borderRadius: 'var(--radius-md)',
    fontWeight: 600,
    fontSize: '0.82rem',
    boxShadow: 'var(--shadow-glow)',
    transition: 'all 0.15s ease',
  },
  errorBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '10px 14px',
    backgroundColor: 'var(--error-bg)',
    border: '1px solid var(--error-border)',
    borderRadius: 'var(--radius-md)',
    color: 'var(--error-text)',
    fontSize: '0.80rem',
  },
  historyCard: {
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-lg)',
    padding: '16px',
    boxShadow: 'var(--shadow-sm)',
  },
  historyTopRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '12px',
    gap: '10px',
  },
  historyHeaderTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '0.76rem',
    fontWeight: 600,
    color: 'var(--text-secondary)',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  searchBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    padding: '4px 8px',
    borderRadius: 'var(--radius-sm)',
    maxWidth: '160px',
  },
  searchInput: {
    background: 'transparent',
    border: 'none',
    outline: 'none',
    color: 'var(--text-primary)',
    fontSize: '0.72rem',
    width: '100%',
  },
  historyList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    maxHeight: '260px',
    overflowY: 'auto',
  },
  emptyHistory: {
    color: 'var(--text-muted)',
    fontSize: '0.78rem',
    textAlign: 'center',
    padding: '20px 0',
  },
  historyItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '9px 12px',
    backgroundColor: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    cursor: 'pointer',
    transition: 'all 0.12s ease',
  },
  historyItemLeft: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  historyName: {
    fontSize: '0.82rem',
    fontWeight: 600,
    color: 'var(--text-primary)',
  },
  historyRole: {
    fontSize: '0.70rem',
    color: 'var(--text-muted)',
  },
  historyItemRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  historyBadge: {
    fontSize: '0.68rem',
    padding: '2px 8px',
    borderRadius: 'var(--radius-sm)',
    borderWidth: '1px',
    borderStyle: 'solid',
    fontWeight: 600,
    fontFamily: 'JetBrains Mono, monospace',
  },
  deleteHistBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    padding: '4px',
    borderRadius: 'var(--radius-sm)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'color 0.15s ease',
  },
  resultCard: {
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-lg)',
    overflow: 'hidden',
    boxShadow: 'var(--shadow-sm)',
    display: 'flex',
    flexDirection: 'column',
  },
  resultToolbar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '8px',
    padding: '10px 14px',
    backgroundColor: 'var(--bg-sidebar)',
    borderBottom: '1px solid var(--border-subtle)',
  },
  tabToggleGroup: {
    display: 'flex',
    gap: '4px',
    backgroundColor: 'var(--bg-app)',
    padding: '3px',
    borderRadius: 'var(--radius-md)',
  },
  tabSwitchBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '4px 10px',
    border: 'none',
    borderRadius: 'var(--radius-sm)',
    fontSize: '0.74rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.12s ease',
  },
  toolBtnGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  latencyBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '0.72rem',
    color: 'var(--badge-emerald-text)',
    backgroundColor: 'var(--badge-emerald-bg)',
    padding: '3px 8px',
    borderRadius: 'var(--radius-full)',
    border: '1px solid var(--badge-emerald-border)',
    fontFamily: 'JetBrains Mono, monospace',
  },
  toolBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-subtle)',
    color: 'var(--text-secondary)',
    fontSize: '0.74rem',
    padding: '4px 10px',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  parsedContent: {
    padding: '20px 22px',
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    maxHeight: 'calc(100vh - 220px)',
    overflowY: 'auto',
  },
  candidateHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: '14px',
    borderBottom: '1px solid var(--border-subtle)',
  },
  candidateName: {
    fontSize: '1.3rem',
    fontWeight: 700,
    color: 'var(--text-primary)',
    margin: 0,
  },
  contactRow: {
    display: 'flex',
    gap: '14px',
    marginTop: '6px',
    flexWrap: 'wrap',
  },
  contactItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    fontSize: '0.78rem',
    color: 'var(--text-secondary)',
  },
  levelBadge: {
    padding: '4px 12px',
    borderRadius: 'var(--radius-sm)',
    fontSize: '0.72rem',
    fontWeight: 700,
    borderWidth: '1px',
    borderStyle: 'solid',
    fontFamily: 'JetBrains Mono, monospace',
  },
  summaryBox: {
    backgroundColor: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    padding: '12px 14px',
  },
  summaryText: {
    fontSize: '0.82rem',
    color: 'var(--text-secondary)',
    lineHeight: 1.55,
    margin: 0,
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  sectionTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
    fontSize: '0.76rem',
    fontWeight: 700,
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  skillsWrapper: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
  },
  skillTag: {
    backgroundColor: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    color: 'var(--badge-emerald-text)',
    padding: '3px 10px',
    borderRadius: 'var(--radius-sm)',
    fontSize: '0.74rem',
    fontWeight: 500,
    fontFamily: 'JetBrains Mono, monospace',
  },
  timeline: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  timelineItem: {
    backgroundColor: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    padding: '12px 14px',
  },
  jobHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '6px',
    flexWrap: 'wrap',
    gap: '6px',
  },
  jobTitleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  jobRole: {
    fontSize: '0.84rem',
    fontWeight: 600,
    color: 'var(--text-primary)',
  },
  jobCompany: {
    fontSize: '0.80rem',
    color: 'var(--accent-primary)',
    fontWeight: 500,
  },
  jobDates: {
    fontSize: '0.72rem',
    color: 'var(--text-muted)',
    fontFamily: 'JetBrains Mono, monospace',
  },
  highlightsList: {
    margin: '6px 0 0 16px',
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '3px',
  },
  highlightBullet: {
    fontSize: '0.78rem',
    color: 'var(--text-secondary)',
    lineHeight: 1.45,
  },
  eduGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
    gap: '8px',
  },
  eduItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 12px',
    backgroundColor: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
  },
  eduYear: {
    fontSize: '0.74rem',
    color: 'var(--text-muted)',
    fontFamily: 'JetBrains Mono, monospace',
  },
  jsonViewContainer: {
    backgroundColor: '#090a0f',
    padding: '16px',
    maxHeight: 'calc(100vh - 220px)',
    overflowY: 'auto',
  },
  jsonPre: {
    margin: 0,
    padding: 0,
    backgroundColor: 'transparent !important',
    border: 'none',
    fontFamily: 'JetBrains Mono, monospace',
    fontSize: '0.80rem',
    color: '#e2e8f0',
    lineHeight: 1.5,
  },
  placeholderCard: {
    backgroundColor: 'var(--bg-surface)',
    border: '1px dashed var(--border-medium)',
    borderRadius: 'var(--radius-lg)',
    padding: '60px 24px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    height: '100%',
    minHeight: '380px',
  },
  placeholderIconWrap: {
    width: '54px',
    height: '54px',
    borderRadius: 'var(--radius-md)',
    backgroundColor: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '14px',
  },
  placeholderHeading: {
    fontSize: '1rem',
    fontWeight: 600,
    color: 'var(--text-primary)',
    margin: '0 0 6px 0',
  },
  placeholderText: {
    fontSize: '0.82rem',
    color: 'var(--text-muted)',
    maxWidth: '340px',
    lineHeight: 1.5,
    margin: 0,
  },
  matchInputBox: {
    backgroundColor: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    padding: '14px',
  },
  matchScoreCard: {
    backgroundColor: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  matchScoreTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  matchScoreLabel: {
    fontSize: '0.68rem',
    fontWeight: 700,
    color: 'var(--text-muted)',
    letterSpacing: '0.05em',
    fontFamily: 'JetBrains Mono, monospace',
  },
  matchScoreValue: {
    fontSize: '1.75rem',
    fontWeight: 800,
    color: 'var(--text-primary)',
    fontFamily: 'JetBrains Mono, monospace',
  },
  progressTrack: {
    width: '100%',
    height: '6px',
    backgroundColor: 'var(--bg-surface)',
    borderRadius: 'var(--radius-full)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 'var(--radius-full)',
    transition: 'width 0.4s ease',
  },
  matchSkillsGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '12px',
  },
  matchSkillBox: {
    backgroundColor: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    padding: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  missingSkillTag: {
    backgroundColor: 'var(--badge-amber-bg)',
    border: '1px solid var(--badge-amber-border)',
    color: 'var(--badge-amber-text)',
    padding: '3px 10px',
    borderRadius: 'var(--radius-sm)',
    fontSize: '0.74rem',
    fontWeight: 500,
    fontFamily: 'JetBrains Mono, monospace',
  },
};
