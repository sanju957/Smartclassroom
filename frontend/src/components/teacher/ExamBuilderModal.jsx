import React, { useState, useEffect } from 'react';
import { Sparkles, Plus, Trash2, AlertCircle, CheckCircle2 } from 'lucide-react';
import Modal from '../common/Modal';
import examService from '../../services/examService';

const PRESET_COUNTS = [5, 10, 15, 20, 25, 30];
const SUBJECT_EXAMPLES = [
  { label: 'Data Structures — Linked List', subject: 'Data Structures', topic: 'Linked List' },
  { label: 'Operating Systems — Deadlocks', subject: 'Operating Systems', topic: 'Deadlocks & Scheduling' },
  { label: 'DBMS — Normalization', subject: 'DBMS', topic: 'Normalization & SQL' },
  { label: 'Computer Networks — TCP/IP', subject: 'Computer Networks', topic: 'TCP/IP & OSI Model' },
  { label: 'Indian History — Gupta Empire', subject: 'Indian History', topic: 'Gupta Empire' },
  { label: 'World History — Revolutions', subject: 'World History', topic: 'French Revolution' },
];

const DIFFICULTY_OPTIONS = [
  { value: 'basic', label: 'Basic' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced (Conceptual)' },
  { value: 'engaging_wit', label: 'Engaging / Light Wit' },
];

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

const formatDatetimeLocal = (d) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const ExamBuilderModal = ({ isOpen, onClose, onCreated }) => {
  const [formData, setFormData] = useState({
    title: '',
    duration: 60,
    subject: 'Data Structures',
    topic: 'Linked List',
    num_questions: 10,
    difficulty_level: 'advanced',
    scheduled_start: '',
    end_time: '',
  });
  const [questions, setQuestions] = useState([]);
  const [generatorSource, setGeneratorSource] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setFormData({
        title: '',
        duration: 60,
        subject: 'Data Structures',
        topic: 'Linked List',
        num_questions: 10,
        difficulty_level: 'advanced',
        scheduled_start: '',
        end_time: '',
      });
      setQuestions([]);
      setGeneratorSource('');
      setModalError('');
    }
  }, [isOpen]);

  const handleGenerateQuestions = async () => {
    setModalError('');
    const subj = formData.subject.trim();
    const top = (formData.topic || '').trim();
    if (subj.length < 2) {
      setModalError('Please enter a Subject before generating questions.');
      return;
    }

    const count = Math.max(1, Math.min(50, parseInt(formData.num_questions, 10) || 10));
    setIsGenerating(true);
    try {
      const res = await examService.generateQuestions({
        subject: subj,
        topic: top,
        num_questions: count,
        difficulty_level: formData.difficulty_level,
      });
      const generated = Array.isArray(res?.questions) ? res.questions : [];
      setQuestions(generated);
      setGeneratorSource(res?.source || 'researched_bank');
    } catch (err) {
      setModalError(err.problem?.detail || err.message || 'Failed to generate questions.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleQuestionChange = (idx, field, value) => {
    setQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, [field]: value } : q))
    );
  };

  const handleOptionChange = (qIdx, optIdx, value) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = [...(q.options || ['', '', '', ''])];
        nextOpts[optIdx] = value;
        return { ...q, options: nextOpts };
      })
    );
  };

  const handleAddCustomQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      {
        question: '',
        options: ['', '', '', ''],
        correct_index: 0,
        explanation: '',
      },
    ]);
  };

  const handleRemoveQuestion = (idx) => {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setModalError('');

    const trimmedTitle = formData.title.trim();
    if (trimmedTitle.length < 2) {
      setModalError('Examination title must be at least 2 characters long.');
      return;
    }

    const durationNum = parseInt(formData.duration, 10);
    if (isNaN(durationNum) || durationNum <= 0) {
      setModalError('Duration must be a positive number of minutes.');
      return;
    }

    if (formData.scheduled_start && formData.end_time) {
      const start = new Date(formData.scheduled_start);
      const end = new Date(formData.end_time);
      if (end <= start) {
        setModalError('End time must be later than scheduled start time.');
        return;
      }
    }

    let scheduledStartIso = null;
    if (formData.scheduled_start) {
      const parsedSched = new Date(formData.scheduled_start);
      if (isNaN(parsedSched.getTime())) {
        setModalError('Please provide a valid Schedule Start Date & Time.');
        return;
      }
      scheduledStartIso = parsedSched.toISOString();
    }

    const sanitizedQuestions = questions
      .filter((q) => q.question && q.question.trim().length >= 2)
      .map((q) => ({
        question: q.question.trim(),
        options: (q.options || []).map((o) => String(o || '').trim() || 'Option'),
        correct_index: Number(q.correct_index) || 0,
        explanation: String(q.explanation || '').trim(),
      }));

    const payload = {
      title: trimmedTitle,
      duration: durationNum,
      subject: formData.subject.trim() || 'General Computer Science',
      topic: (formData.topic || '').trim() || undefined,
      num_questions: sanitizedQuestions.length > 0
        ? sanitizedQuestions.length
        : Math.max(1, Math.min(50, parseInt(formData.num_questions, 10) || 10)),
      difficulty_level: formData.difficulty_level,
      questions: sanitizedQuestions,
      scheduled_start: scheduledStartIso,
    };

    if (scheduledStartIso) {
      payload.start_time = scheduledStartIso;
    }
    if (formData.end_time) {
      const en = new Date(formData.end_time);
      if (!isNaN(en.getTime())) payload.end_time = en.toISOString();
    }

    setIsSubmitting(true);
    try {
      const created = await examService.createExam(payload);
      if (onCreated) await onCreated(created);
      onClose();
    } catch (err) {
      let errMsg = err.problem?.detail || err.data?.detail || err.message || 'Failed to create examination';
      if (Array.isArray(err.data?.detail)) {
        errMsg = err.data.detail.map((d) => d.msg || `${d.loc?.join('.')} invalid`).join(', ');
      }
      setModalError(errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Examination & Paper Builder" maxWidth="840px">
      {modalError && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            background: 'var(--danger-light)',
            border: '1px solid #FECACA',
            color: 'var(--danger-text)',
            fontSize: '0.85rem',
            marginBottom: '1rem',
          }}
        >
          <AlertCircle size={16} style={{ flexShrink: 0 }} />
          <span>{modalError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
        <div className="builder-top-grid">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="builder_title">
              Examination Title <span style={{ color: 'var(--danger)' }}>*</span>
            </label>
            <input
              id="builder_title"
              type="text"
              required
              minLength={2}
              maxLength={200}
              placeholder="e.g. CS201: Data Structures — Linked Lists"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="form-control"
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="builder_duration">
              Duration (minutes) <span style={{ color: 'var(--danger)' }}>*</span>
            </label>
            <input
              id="builder_duration"
              type="number"
              min="1"
              max="600"
              required
              value={formData.duration}
              onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
              className="form-control"
            />
          </div>
        </div>

        {/* Multi-Subject + Topic + Count + Paper Level */}
        <div
          style={{
            padding: '1rem',
            borderRadius: '10px',
            background: '#F8FAFC',
            border: '1px solid #E2E8F0',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.9rem',
          }}
        >
          <div className="builder-two-col">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="builder_subject">
                Subject <span style={{ color: 'var(--danger)' }}>*</span>
              </label>
              <input
                id="builder_subject"
                type="text"
                placeholder="e.g. Data Structures, Indian History, Physics"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                className="form-control"
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="builder_topic">
                Specific Topic <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(Optional)</span>
              </label>
              <input
                id="builder_topic"
                type="text"
                placeholder="e.g. Linked List, Gupta Empire, Thermodynamics"
                value={formData.topic}
                onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                className="form-control"
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
            {SUBJECT_EXAMPLES.map((example) => {
              const isSelected =
                formData.subject === example.subject && formData.topic === example.topic;
              return (
                <button
                  key={example.label}
                  type="button"
                  onClick={() =>
                    setFormData({
                      ...formData,
                      subject: example.subject,
                      topic: example.topic,
                    })
                  }
                  style={{
                    fontSize: '0.72rem',
                    padding: '0.2rem 0.6rem',
                    borderRadius: '9999px',
                    border: isSelected ? '1px solid #0284C7' : '1px solid #CBD5E1',
                    background: isSelected ? '#E0F2FE' : '#FFFFFF',
                    color: isSelected ? '#0369A1' : '#475569',
                    fontWeight: 600,
                  }}
                >
                  {example.label}
                </button>
              );
            })}
          </div>

          <div className="builder-two-col">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="builder_num_questions">
                Number of Questions (1–50)
              </label>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <select
                  value={PRESET_COUNTS.includes(Number(formData.num_questions)) ? Number(formData.num_questions) : 'custom'}
                  onChange={(e) => {
                    if (e.target.value !== 'custom') {
                      setFormData({ ...formData, num_questions: Number(e.target.value) });
                    }
                  }}
                  className="form-control"
                  style={{ flex: 1 }}
                >
                  {PRESET_COUNTS.map((n) => (
                    <option key={n} value={n}>{n} Questions</option>
                  ))}
                  <option value="custom">Custom Count</option>
                </select>
                <input
                  id="builder_num_questions"
                  type="number"
                  min="1"
                  max="50"
                  value={formData.num_questions}
                  onChange={(e) => setFormData({ ...formData, num_questions: e.target.value })}
                  className="form-control"
                  style={{ width: '84px' }}
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="builder_level">
                Paper Level
              </label>
              <select
                id="builder_level"
                value={formData.difficulty_level}
                onChange={(e) => setFormData({ ...formData, difficulty_level: e.target.value })}
                className="form-control"
              >
                {DIFFICULTY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleGenerateQuestions}
              disabled={isGenerating}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
            >
              <Sparkles size={15} />
              <span>{isGenerating ? 'Generating Researched Paper...' : 'Generate Researched Questions'}</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleAddCustomQuestion}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Plus size={14} />
              <span>Add Custom Question</span>
            </button>
          </div>
        </div>

        {/* Editable Question Paper List */}
        {questions.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0F172A', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <CheckCircle2 size={16} color="#15803D" />
                Question Paper Draft ({questions.length} MCQs)
              </span>
              {generatorSource && (
                <span className="badge badge-info">
                  Source: {generatorSource === 'gemini-2.5-flash' ? 'Gemini Researched' : 'Verified Academic Bank'}
                </span>
              )}
            </div>

            <div style={{ maxHeight: '320px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.75rem', paddingRight: '0.25rem' }}>
              {questions.map((q, qIdx) => (
                <div
                  key={qIdx}
                  style={{
                    padding: '0.9rem',
                    borderRadius: '10px',
                    background: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.6rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0F766E' }}>
                      Question {qIdx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveQuestion(qIdx)}
                      title="Remove question"
                      style={{ color: 'var(--danger)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.74rem', fontWeight: 600 }}
                    >
                      <Trash2 size={13} /> Remove
                    </button>
                  </div>

                  <textarea
                    rows={2}
                    className="form-control"
                    placeholder="Enter question statement..."
                    value={q.question}
                    onChange={(e) => handleQuestionChange(qIdx, 'question', e.target.value)}
                    style={{ fontSize: '0.84rem' }}
                  />

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                    {(q.options || ['', '', '', '']).slice(0, 4).map((opt, optIdx) => (
                      <div key={optIdx} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <input
                          type="radio"
                          name={`correct_${qIdx}`}
                          checked={Number(q.correct_index) === optIdx}
                          onChange={() => handleQuestionChange(qIdx, 'correct_index', optIdx)}
                          title={`Mark Option ${OPTION_LETTERS[optIdx]} as correct`}
                        />
                        <span style={{ fontSize: '0.76rem', fontWeight: 700, color: Number(q.correct_index) === optIdx ? '#15803D' : '#475569' }}>
                          {OPTION_LETTERS[optIdx]}
                        </span>
                        <input
                          type="text"
                          className="form-control"
                          value={opt}
                          placeholder={`Option ${OPTION_LETTERS[optIdx]}`}
                          onChange={(e) => handleOptionChange(qIdx, optIdx, e.target.value)}
                          style={{ fontSize: '0.8rem', padding: '0.35rem 0.6rem' }}
                        />
                      </div>
                    ))}
                  </div>

                  <input
                    type="text"
                    className="form-control"
                    placeholder="Answer key explanation (hidden from students)..."
                    value={q.explanation || ''}
                    onChange={(e) => handleQuestionChange(qIdx, 'explanation', e.target.value)}
                    style={{ fontSize: '0.78rem', background: '#F8FAFC' }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="builder-two-col">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="builder_scheduled_start">
              Schedule Start Date &amp; Time <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(Optional)</span>
            </label>
            <input
              id="builder_scheduled_start"
              type="datetime-local"
              value={formData.scheduled_start}
              onChange={(e) => setFormData({ ...formData, scheduled_start: e.target.value })}
              className="form-control"
            />
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.25rem', display: 'block' }}>
              Leave blank to start immediately
            </span>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="builder_end">
              End Time <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(Optional)</span>
            </label>
            <input
              id="builder_end"
              type="datetime-local"
              value={formData.end_time}
              onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
              className="form-control"
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border-color)' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={isSubmitting} id="btn-submit-exam">
            {isSubmitting ? 'Saving Examination...' : 'Create & Publish Exam'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default ExamBuilderModal;
