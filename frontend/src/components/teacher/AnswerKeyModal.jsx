import React, { useState, useEffect } from 'react';
import { Copy, Check, Printer, FileCheck2, AlertCircle } from 'lucide-react';
import Modal from '../common/Modal';
import examService from '../../services/examService';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const LEVEL_LABELS = {
  basic: 'Basic',
  intermediate: 'Intermediate',
  semester: 'Intermediate',
  advanced: 'Advanced (Conceptual)',
  gate: 'Advanced (Conceptual)',
  engaging_wit: 'Engaging / Light Wit',
};

export const AnswerKeyModal = ({ isOpen, onClose, examId }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen || !examId) return;

    let active = true;
    const loadKey = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await examService.getAnswerKey(examId);
        if (active) setData(res);
      } catch (err) {
        if (active) setError(err.problem?.detail || err.message || 'Unable to load answer key.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadKey();
    return () => { active = false; };
  }, [isOpen, examId]);

  const handleCopyAll = () => {
    if (!data?.questions?.length) return;
    const subjectLine = data.topic ? `${data.subject} — ${data.topic}` : data.subject;
    const text = [
      `${data.title} (${subjectLine}) — Answer Key`,
      `Exam Code: ${data.exam_code || 'N/A'} | Level: ${LEVEL_LABELS[data.difficulty_level] || data.difficulty_level}`,
      '',
      ...data.questions.map((q) => {
        const optsText = (q.options || [])
          .map((o, i) => `   ${OPTION_LETTERS[i] || i + 1}. ${o}`)
          .join('\n');
        return `Q${q.number}. ${q.question}\n${optsText}\nAnswer: ${q.correct_letter} (${q.correct_answer})\nExplanation: ${q.explanation || 'N/A'}\n`;
      }),
    ].join('\n');

    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Answer Key & Verified Solutions" maxWidth="820px">
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <div className="loading-spinner" />
        </div>
      ) : error ? (
        <div style={{ padding: '1rem', borderRadius: '8px', background: 'var(--danger-light)', color: 'var(--danger-text)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      ) : data ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          {/* Summary Header */}
          <div
            style={{
              padding: '1rem 1.15rem',
              borderRadius: '10px',
              background: '#F0F9FF',
              border: '1px solid #BAE6FD',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.75rem',
            }}
          >
            <div>
              <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
                {data.title}
              </h4>
              <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: '0.2rem' }}>
                Subject: <strong>{data.subject}</strong>
                {data.topic ? (
                  <> &bull; Topic: <strong>{data.topic}</strong></>
                ) : null}
                {' '}&bull; Level: <strong>{LEVEL_LABELS[data.difficulty_level] || data.difficulty_level}</strong> &bull; Code: <code>{data.exam_code || 'N/A'}</code>
              </div>
            </div>

            <div className="no-print" style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleCopyAll}
                disabled={!data.questions?.length}
              >
                {copied ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
                <span>{copied ? 'Copied!' : 'Copy Key'}</span>
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => window.print()}
                disabled={!data.questions?.length}
              >
                <Printer size={14} />
                <span>Print Key</span>
              </button>
            </div>
          </div>

          {!data.questions || data.questions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--text-muted)' }}>
              <FileCheck2 size={40} style={{ opacity: 0.35, marginBottom: '0.5rem' }} />
              <p style={{ margin: 0, fontWeight: 600 }}>No generated questions attached to this exam yet.</p>
              <span style={{ fontSize: '0.82rem' }}>Use "New Examination" &rarr; "Generate Researched Questions" when creating an assessment.</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              {data.questions.map((q) => (
                <div
                  key={q.number}
                  style={{
                    padding: '1rem',
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    background: '#FFFFFF',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.6rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0F172A', whiteSpace: 'pre-line' }}>
                      {q.number}. {q.question}
                    </span>
                    <span className="badge badge-success" style={{ flexShrink: 0 }}>
                      Ans: {q.correct_letter}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.45rem' }}>
                    {(q.options || []).map((opt, idx) => {
                      const isCorrect = idx === q.correct_index;
                      return (
                        <div
                          key={idx}
                          style={{
                            padding: '0.45rem 0.65rem',
                            borderRadius: '6px',
                            fontSize: '0.82rem',
                            border: isCorrect ? '1px solid #86EFAC' : '1px solid #E2E8F0',
                            background: isCorrect ? '#DCFCE7' : '#F8FAFC',
                            color: isCorrect ? '#166534' : '#334155',
                            fontWeight: isCorrect ? 600 : 400,
                          }}
                        >
                          <strong>{OPTION_LETTERS[idx] || idx + 1}.</strong> {opt}
                        </div>
                      );
                    })}
                  </div>

                  {q.explanation && (
                    <div
                      style={{
                        padding: '0.55rem 0.75rem',
                        borderRadius: '6px',
                        background: '#EFF6FF',
                        border: '1px solid #BFDBFE',
                        fontSize: '0.8rem',
                        color: '#1E3A8A',
                      }}
                    >
                      <strong>Explanation:</strong> {q.explanation}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </Modal>
  );
};

export default AnswerKeyModal;
