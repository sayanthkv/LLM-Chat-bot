import React from 'react';
import { 
  X, 
  Cpu, 
  Layers, 
  Zap, 
  ShieldCheck, 
  Database, 
  CheckCircle2 
} from 'lucide-react';

interface ArchitectureModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ArchitectureModal: React.FC<ArchitectureModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div style={styles.overlay} onClick={onClose}>
      <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.titleRow}>
            <div style={styles.iconWrap}>
              <Layers size={18} color="var(--accent-primary)" />
            </div>
            <div>
              <h2 style={styles.title}>System Architecture & AI Engineering Specs</h2>
              <p style={styles.subtitle}>Production Blueprint • Low-Latency Streaming & Structured Extraction</p>
            </div>
          </div>
          <button style={styles.closeBtn} onClick={onClose} title="Close dialog">
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div style={styles.body}>
          {/* Key Metrics Ribbon */}
          <div className="arch-metrics-grid">
            <div style={styles.metricCard}>
              <span style={styles.metricLabel}>Time-To-First-Token (TTFT)</span>
              <span style={styles.metricValue}>&lt; 380ms</span>
              <span style={styles.metricSub}>Chunked Transfer-Encoding</span>
            </div>
            <div style={styles.metricCard}>
              <span style={styles.metricLabel}>Structured Validation</span>
              <span style={styles.metricValue}>100% Zod Enforced</span>
              <span style={styles.metricSub}>2-Turn Self-Healing Loop</span>
            </div>
            <div style={styles.metricCard}>
              <span style={styles.metricLabel}>Failover Fleet</span>
              <span style={styles.metricValue}>6 Flash Models</span>
              <span style={styles.metricSub}>Automated 429/503 Cascade</span>
            </div>
            <div style={styles.metricCard}>
              <span style={styles.metricLabel}>Rate Limiting</span>
              <span style={styles.metricValue}>15 req / min</span>
              <span style={styles.metricSub}>Sliding Window Protection</span>
            </div>
          </div>

          {/* Architecture Sections */}
          <div className="arch-sections-grid">
            {/* 1. Streaming Pipeline */}
            <div style={styles.sectionCard}>
              <div style={styles.cardHeader}>
                <Zap size={16} color="#34d399" />
                <h3 style={styles.cardTitle}>1. Sub-400ms Streaming Pipeline</h3>
              </div>
              <p style={styles.cardDesc}>
                Bypasses typical API gateway buffering by configuring Express with <code>Transfer-Encoding: chunked</code> and disabling proxy buffering (<code>X-Accel-Buffering: no</code>). The client consumes tokens asynchronously via native <code>ReadableStream</code> and <code>TextDecoder</code>.
              </p>
              <div style={styles.tagRow}>
                <span style={styles.tag}>Node.js HTTP Streams</span>
                <span style={styles.tag}>ReadableStream</span>
                <span style={styles.tag}>Async Auto-Titling</span>
              </div>
            </div>

            {/* 2. Self-Healing Zod Loop */}
            <div style={styles.sectionCard}>
              <div style={styles.cardHeader}>
                <ShieldCheck size={16} color="#818cf8" />
                <h3 style={styles.cardTitle}>2. Self-Healing Zod Extraction Loop</h3>
              </div>
              <p style={styles.cardDesc}>
                Solves LLM schema hallucination. Gemini first parses unstructured resumes. If validation fails against <code>ResumeSchema</code>, formatted Zod issue trees are fed into a correction prompt, giving the model exact AST errors to heal itself in Turn 2.
              </p>
              <div style={styles.tagRow}>
                <span style={styles.tag}>Zod Runtime Schema</span>
                <span style={styles.tag}>Few-Shot Prompting</span>
                <span style={styles.tag}>AST Error Feedback</span>
              </div>
            </div>

            {/* 3. Failover Cascade Fleet */}
            <div style={styles.sectionCard}>
              <div style={styles.cardHeader}>
                <Cpu size={16} color="#fbbf24" />
                <h3 style={styles.cardTitle}>3. Multi-Model Resilience Cascade</h3>
              </div>
              <p style={styles.cardDesc}>
                Protects the application against sudden <code>429 Quota Exceeded</code> or <code>503 High Demand</code> surges. If the primary model exhausts capacity, the backend instantly cascades through an ordered pool of 6 Gemini Flash variants with stepped backoff.
              </p>
              <div style={styles.tagRow}>
                <span style={styles.tag}>Gemini 3.8 / 3.6 / 3.5 / 2.5 Flash</span>
                <span style={styles.tag}>Exponential Backoff</span>
              </div>
            </div>

            {/* 4. State & Persistence */}
            <div style={styles.sectionCard}>
              <div style={styles.cardHeader}>
                <Database size={16} color="#38bdf8" />
                <h3 style={styles.cardTitle}>4. Durable Persistence & Networking</h3>
              </div>
              <p style={styles.cardDesc}>
                Conversation dialogues and validated candidate profiles are persisted directly in MongoDB Atlas with embedded subdocuments. Windows DNS IPv4 hangs were engineered out with <code>--dns-result-order=ipv4first</code>.
              </p>
              <div style={styles.tagRow}>
                <span style={styles.tag}>MongoDB Atlas</span>
                <span style={styles.tag}>Mongoose Subdocs</span>
                <span style={styles.tag}>IPv4 First Resolution</span>
              </div>
            </div>
          </div>

          {/* Recruiter Note / Checklist */}
          <div style={styles.recruiterBanner}>
            <div style={styles.recruiterHeader}>
              <CheckCircle2 size={16} color="var(--accent-primary)" />
              <strong style={{ color: 'var(--text-primary)', fontSize: '0.86rem' }}>
                Why This Stands Out to Engineering Recruiters & Hiring Managers
              </strong>
            </div>
            <p style={styles.recruiterText}>
              Rather than a naive wrapper around an OpenAI endpoint, this system demonstrates end-to-end full-stack AI engineering: edge-case resilience, schema enforcement without hallucinations, low-latency streaming protocols, and clean separation of concerns.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const styles: { [key: string]: React.CSSProperties } = {
  overlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    backdropFilter: 'blur(6px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
    padding: '20px',
  },
  modal: {
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-medium)',
    borderRadius: 'var(--radius-xl)',
    width: '100%',
    maxWidth: '820px',
    maxHeight: '90vh',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: 'var(--shadow-lg)',
    overflow: 'hidden',
    animation: 'fadeIn 0.2s ease-out',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '18px 24px',
    borderBottom: '1px solid var(--border-subtle)',
    backgroundColor: 'var(--bg-surface)',
  },
  titleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  iconWrap: {
    width: '36px',
    height: '36px',
    borderRadius: 'var(--radius-md)',
    backgroundColor: 'var(--accent-subtle)',
    border: '1px solid var(--accent-border)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: '1rem',
    fontWeight: 700,
    color: 'var(--text-primary)',
    margin: 0,
  },
  subtitle: {
    fontSize: '0.76rem',
    color: 'var(--text-secondary)',
    margin: '2px 0 0 0',
  },
  closeBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--text-secondary)',
    cursor: 'pointer',
    padding: '6px',
    borderRadius: 'var(--radius-sm)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'color 0.15s ease',
  },
  body: {
    padding: '22px 24px',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  metricsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '12px',
  },
  metricCard: {
    backgroundColor: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    padding: '12px 14px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  metricLabel: {
    fontSize: '0.70rem',
    color: 'var(--text-muted)',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  metricValue: {
    fontSize: '1.05rem',
    fontWeight: 700,
    color: 'var(--text-primary)',
    fontFamily: 'JetBrains Mono, monospace',
  },
  metricSub: {
    fontSize: '0.68rem',
    color: 'var(--badge-emerald-text)',
  },
  sectionsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '14px',
  },
  sectionCard: {
    backgroundColor: 'var(--bg-app)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  cardTitle: {
    fontSize: '0.85rem',
    fontWeight: 600,
    color: 'var(--text-primary)',
    margin: 0,
  },
  cardDesc: {
    fontSize: '0.78rem',
    color: 'var(--text-secondary)',
    lineHeight: 1.5,
    margin: 0,
  },
  tagRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
    marginTop: '6px',
  },
  tag: {
    fontSize: '0.68rem',
    padding: '2px 8px',
    borderRadius: 'var(--radius-sm)',
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-subtle)',
    color: 'var(--text-secondary)',
    fontFamily: 'JetBrains Mono, monospace',
  },
  recruiterBanner: {
    padding: '14px 16px',
    backgroundColor: 'var(--accent-subtle)',
    border: '1px solid var(--accent-border)',
    borderRadius: 'var(--radius-md)',
  },
  recruiterHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '6px',
  },
  recruiterText: {
    fontSize: '0.78rem',
    color: 'var(--text-secondary)',
    lineHeight: 1.5,
    margin: 0,
  },
};
