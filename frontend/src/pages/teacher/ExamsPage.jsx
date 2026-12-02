import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Plus,
  Search,
  Copy,
  Check,
  Radio,
  Users,
  Play,
  Square,
  FileText,
  Calendar,
  Clock,
  Link2,
  CheckCircle2,
  AlertCircle,
  X,
  BarChart2,
  Trash2,
} from 'lucide-react';
import examService from '../../services/examService';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import ExamBuilderModal from '../../components/teacher/ExamBuilderModal';
import AnswerKeyModal from '../../components/teacher/AnswerKeyModal';

const LEVEL_LABELS = {
  basic: 'Basic',
  intermediate: 'Intermediate',
  semester: 'Intermediate',
  advanced: 'Advanced (Conceptual)',
  gate: 'Advanced (Conceptual)',
  engaging_wit: 'Engaging / Light Wit',
};

export const ExamsPage = () => {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [copiedCode, setCopiedCode] = useState(null);
  const [copiedLink, setCopiedLink] = useState(null);

  // Modals & action states
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [answerKeyExamId, setAnswerKeyExamId] = useState(null);
  const [startingId, setStartingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchExams = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await examService.listExams(0, 100);
      setExams(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.problem?.detail || err.message || 'Failed to fetch examinations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExams();
  }, []);

  const handleCopyCode = (code, id) => {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleCopyJoinLink = (code, id) => {
    const origin = window.location.origin;
    const link = code ? `${origin}/student/join?code=${encodeURIComponent(code)}` : `${origin}/student/join`;
    navigator.clipboard?.writeText(link).catch(() => {});
    setCopiedLink(id);
    setTimeout(() => setCopiedLink(null), 2000);
  };

  const handleStatusChange = async (examId, newStatus) => {
    try {
      await examService.updateExamStatus(examId, newStatus);
      setExams((prev) =>
        prev.map((e) => ((e.id || e._id) === examId ? { ...e, status: newStatus } : e))
      );
      setSuccessMessage(`Examination status updated to ${newStatus}.`);
      setTimeout(() => setSuccessMessage(''), 4000);
    } catch (err) {
      alert(`Status transition failed: ${err.problem?.detail || err.message}`);
    }
  };

  const handleStartNow = async (examId) => {
    setStartingId(examId);
    try {
      await examService.startExam(examId);
      setSuccessMessage('Examination started immediately and is now active for students.');
      setTimeout(() => setSuccessMessage(''), 4500);
      await fetchExams();
    } catch (err) {
      setError(err.problem?.detail || err.message || 'Failed to start examination.');
    } finally {
      setStartingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget?.id) return;
    setIsDeleting(true);
    try {
      await examService.deleteExam(deleteTarget.id);
      setExams((prev) => prev.filter((e) => (e.id || e._id) !== deleteTarget.id));
      setSuccessMessage(`Examination "${deleteTarget.title}" and all associated records were deleted.`);
      setTimeout(() => setSuccessMessage(''), 4500);
      setDeleteTarget(null);
    } catch (err) {
      setError(err.problem?.detail || err.message || 'Failed to delete examination.');
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExamCreated = async (createdExam) => {
    setSuccessMessage(`Examination "${createdExam?.title || 'Assessment'}" created successfully!`);
    setTimeout(() => setSuccessMessage(''), 5000);
    await fetchExams();
  };

  const filteredExams = exams.filter((exam) => {
    const examId = exam.id || exam._id || '';
    const matchesSearch =
      (exam.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (exam.subject || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (exam.exam_code || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      examId.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || (exam.status || '').toLowerCase() === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Page Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-main)', lineHeight: 1.2 }}>
            Examination Classrooms
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
            Create multi-subject question papers, share exam codes, and review verified answer keys and results.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setIsBuilderOpen(true)}
          id="btn-new-examination"
          data-testid="new-examination-button"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}
        >
          <Plus size={18} />
          <span>New Examination</span>
        </button>
      </div>

      {/* Success Notification */}
      {successMessage && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.85rem 1.25rem',
            borderRadius: '8px',
            background: 'var(--success-light)',
            border: '1px solid #BBF7D0',
            color: 'var(--success-text)',
            fontSize: '0.9rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <CheckCircle2 size={18} color="var(--success)" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage('')}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Error Notification */}
      {error && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '1rem',
            borderRadius: '8px',
            background: 'var(--danger-light)',
            color: 'var(--danger-text)',
            fontSize: '0.9rem',
          }}
        >
          <AlertCircle size={18} color="var(--danger)" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '1rem', padding: '1rem' }}>
        <div style={{ position: 'relative', flex: '1', minWidth: '240px' }}>
          <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            placeholder="Search by title, subject, or exam code..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="form-control"
            style={{ paddingLeft: '2.5rem' }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 500 }}>Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="form-control"
            style={{ width: 'auto' }}
          >
            <option value="all">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Google Classroom-Style Course Cards */}
      {loading ? (
        <div className="card" style={{ display: 'flex', justifyContent: 'center', padding: '3.5rem' }}>
          <div className="loading-spinner" />
        </div>
      ) : filteredExams.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--text-muted)' }}>
          <BookOpen size={48} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
          <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '0.25rem' }}>
            No examinations found
          </h3>
          <p style={{ fontSize: '0.875rem', marginBottom: '1.25rem' }}>
            {searchTerm || statusFilter !== 'all'
              ? 'Try adjusting your search criteria or status filter.'
              : 'Click "New Examination" to create your first subject-calibrated exam.'}
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setIsBuilderOpen(true)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <Plus size={16} />
            <span>Create New Examination</span>
          </button>
        </div>
      ) : (
        <div className="classroom-course-grid">
          {filteredExams.map((exam) => {
            const examId = exam.id || exam._id;
            const levelLabel = LEVEL_LABELS[exam.difficulty_level] || 'Intermediate';
            const qCount = exam.question_count ?? exam.num_questions ?? 0;

            return (
              <div key={examId} className="classroom-course-card">
                {/* Soft Sky-Blue Header Strip */}
                <div className="classroom-course-banner">
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        padding: '0.18rem 0.55rem',
                        borderRadius: '9999px',
                        background: '#E0F2FE',
                        border: '1px solid #BAE6FD',
                        color: '#0369A1',
                        whiteSpace: 'normal',
                        wordBreak: 'break-word',
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {exam.subject || 'General Assessment'}
                      {exam.topic ? ` — ${exam.topic}` : ''} &bull; {levelLabel}
                    </span>

                    <StatusBadge status={exam.status} />
                  </div>

                  <h3
                    style={{
                      fontSize: '1.1rem',
                      fontWeight: 700,
                      color: '#0F172A',
                      margin: '0.15rem 0 0',
                      lineHeight: 1.28,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {exam.title}
                  </h3>
                </div>

                {/* Card Body */}
                <div style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.8rem', flex: 1 }}>
                  {/* Clickable Exam Code & Join Link */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                    {exam.exam_code && (
                      <button
                        type="button"
                        onClick={() => handleCopyCode(exam.exam_code, examId)}
                        title="Click to copy student Exam Code"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.28rem 0.6rem',
                          borderRadius: '6px',
                          background: '#EFF6FF',
                          border: '1px solid #BFDBFE',
                          color: '#1E3A8A',
                          fontFamily: "'JetBrains Mono', monospace",
                          fontWeight: 700,
                          fontSize: '0.8rem',
                        }}
                      >
                        {copiedCode === examId ? <Check size={13} color="#15803D" /> : <Copy size={13} />}
                        <span>{copiedCode === examId ? 'Copied!' : exam.exam_code}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopyJoinLink(exam.exam_code, examId)}
                      className="btn btn-secondary btn-sm"
                      style={{ fontSize: '0.75rem', padding: '0.28rem 0.55rem' }}
                    >
                      {copiedLink === examId ? <Check size={12} color="var(--success)" /> : <Link2 size={12} />}
                      <span>{copiedLink === examId ? 'Copied Link' : 'Copy Join Link'}</span>
                    </button>
                  </div>

                  {/* Metadata */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                      <Clock size={14} color="var(--primary)" />
                      {exam.duration} mins
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                      <FileText size={14} color="var(--primary)" />
                      {qCount} {qCount === 1 ? 'Question' : 'Questions'}
                    </span>
                    {(exam.scheduled_start || exam.start_time) && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: exam.status === 'scheduled' ? '#B45309' : 'var(--text-muted)', fontWeight: exam.status === 'scheduled' ? 600 : 400 }}>
                        <Calendar size={14} color={exam.status === 'scheduled' ? '#D97706' : 'var(--primary)'} />
                        {exam.status === 'scheduled' && exam.scheduled_start
                          ? `Starts ${new Date(exam.scheduled_start).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`
                          : new Date(exam.scheduled_start || exam.start_time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div
                  style={{
                    padding: '0.85rem 1.25rem',
                    borderTop: '1px solid var(--border-subtle)',
                    background: '#F8FAFC',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.45rem',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <Link
                      to={`/teacher/monitoring?exam_id=${examId}`}
                      className="btn btn-primary btn-sm"
                      style={{ fontSize: '0.76rem', padding: '0.32rem 0.65rem' }}
                    >
                      <Radio size={13} />
                      <span>Open Live Classroom</span>
                    </Link>

                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setAnswerKeyExamId(examId)}
                      style={{ fontSize: '0.76rem', padding: '0.32rem 0.65rem' }}
                    >
                      <FileText size={13} />
                      <span>Answer Key &amp; Paper</span>
                    </button>

                    <Link
                      to={`/teacher/reports?exam_id=${examId}`}
                      className="btn btn-secondary btn-sm"
                      style={{ fontSize: '0.76rem', padding: '0.32rem 0.65rem' }}
                    >
                      <BarChart2 size={13} />
                      <span>View Results</span>
                    </Link>

                    <Link
                      to={`/teacher/students?exam_id=${examId}`}
                      className="btn btn-secondary btn-sm"
                      title="View registered students"
                      style={{ fontSize: '0.76rem', padding: '0.32rem 0.55rem' }}
                    >
                      <Users size={13} />
                    </Link>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                    {exam.status === 'scheduled' && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={startingId === examId}
                        onClick={() => handleStartNow(examId)}
                        style={{ background: '#15803D', color: '#FFFFFF', fontSize: '0.74rem', padding: '0.3rem 0.65rem' }}
                      >
                        <Play size={12} />
                        <span>{startingId === examId ? 'Starting...' : 'Start Now'}</span>
                      </button>
                    )}

                    {exam.status === 'active' && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => handleStatusChange(examId, 'completed')}
                        style={{ background: '#B45309', color: '#FFFFFF', fontSize: '0.74rem', padding: '0.3rem 0.6rem' }}
                      >
                        <Square size={12} />
                        <span>End</span>
                      </button>
                    )}

                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setDeleteTarget({ id: examId, title: exam.title })}
                      title="Delete examination"
                      style={{
                        background: '#FFFFFF',
                        color: '#DC2626',
                        border: '1px solid #FCA5A5',
                        fontSize: '0.74rem',
                        padding: '0.3rem 0.6rem',
                      }}
                    >
                      <Trash2 size={12} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Multi-Subject Exam & Paper Builder Modal */}
      <ExamBuilderModal
        isOpen={isBuilderOpen}
        onClose={() => setIsBuilderOpen(false)}
        onCreated={handleExamCreated}
      />

      {/* Answer Key & Explanations Modal */}
      <AnswerKeyModal
        isOpen={Boolean(answerKeyExamId)}
        onClose={() => setAnswerKeyExamId(null)}
        examId={answerKeyExamId}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => (!isDeleting ? setDeleteTarget(null) : null)}
        title="Delete Examination"
        maxWidth="460px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.75rem',
              padding: '0.9rem 1rem',
              borderRadius: '10px',
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              color: '#991B1B',
              fontSize: '0.88rem',
              lineHeight: 1.5,
            }}
          >
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px', color: '#DC2626' }} />
            <div>
              <strong>{deleteTarget?.title}</strong>
              <p style={{ margin: '0.35rem 0 0', color: '#7F1D1D', fontSize: '0.84rem' }}>
                Delete this examination and all its records? This cannot be undone.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={isDeleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              style={{
                background: '#DC2626',
                color: '#FFFFFF',
                border: '1px solid #DC2626',
              }}
            >
              <Trash2 size={14} />
              <span>{isDeleting ? 'Deleting...' : 'Delete Examination'}</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ExamsPage;
