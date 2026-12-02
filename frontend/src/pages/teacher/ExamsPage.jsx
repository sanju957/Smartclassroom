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
  AlertTriangle,
  X,
  BarChart2,
} from 'lucide-react';
import examService from '../../services/examService';
import StatusBadge from '../../components/common/StatusBadge';
import ExamBuilderModal from '../../components/teacher/ExamBuilderModal';
import AnswerKeyModal from '../../components/teacher/AnswerKeyModal';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';

const LEVEL_LABELS = {
  basic: 'Basic',
  intermediate: 'Intermediate',
  semester: 'Intermediate',
  advanced: 'Advanced',
  gate: 'Advanced',
  engaging_wit: 'Applied & Analytical',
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

  // Modals
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [answerKeyExamId, setAnswerKeyExamId] = useState(null);
  const [examPendingEnd, setExamPendingEnd] = useState(null);
  const [endingExam, setEndingExam] = useState(false);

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
      setError(`Status update failed: ${err.problem?.detail || err.message}`);
    }
  };

  const confirmEndExam = async () => {
    if (!examPendingEnd) return;
    setEndingExam(true);
    try {
      await handleStatusChange(examPendingEnd.id, 'completed');
      setExamPendingEnd(null);
    } finally {
      setEndingExam(false);
    }
  };

  const handleExamCreated = async (createdExam) => {
    setSuccessMessage(`Examination "${createdExam?.title || 'Assessment'}" created successfully.`);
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
          <h1 style={{ fontSize: '1.5rem', fontWeight: 600, color: '#0F172A', lineHeight: 1.25, letterSpacing: '-0.02em', margin: 0 }}>
            Examination Classrooms
          </h1>
          <p style={{ color: '#475569', fontSize: '0.88rem', marginTop: '0.25rem', marginBottom: 0 }}>
            Create subject question papers, share student join codes, and manage active exam sessions.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={() => setIsBuilderOpen(true)}
          id="btn-new-examination"
          data-testid="new-examination-button"
        >
          <Plus size={17} />
          <span>Create Examination</span>
        </Button>
      </div>

      {/* Success Notification */}
      {successMessage && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.8rem 1rem',
            borderRadius: '8px',
            background: '#F0FDF4',
            border: '1px solid #BBF7D0',
            color: '#166534',
            fontSize: '0.86rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <CheckCircle2 size={17} color="#16A34A" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage('')}
            aria-label="Dismiss message"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: '0.2rem' }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Error Notification */}
      {error && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            padding: '0.85rem 1rem',
            borderRadius: '8px',
            background: '#FEF2F2',
            border: '1px solid #FECACA',
            color: '#991B1B',
            fontSize: '0.86rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={17} color="#DC2626" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: '0.2rem' }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <Card style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem', padding: '0.85rem 1rem' }}>
        <div style={{ position: 'relative', flex: '1 1 260px', minWidth: '220px' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#64748B',
              pointerEvents: 'none',
            }}
          />
          <input
            type="text"
            aria-label="Search examinations"
            placeholder="Search by title, subject, or exam code..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="form-control"
            style={{ paddingLeft: '2.3rem', height: '38px' }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <label htmlFor="exam-status-filter" style={{ fontSize: '0.84rem', color: '#475569', fontWeight: 500 }}>
            Status:
          </label>
          <select
            id="exam-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="form-control"
            style={{ width: 'auto', minWidth: '140px', height: '38px' }}
          >
            <option value="all">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </Card>

      {/* Examinations Grid */}
      {loading ? (
        <Card style={{ display: 'flex', justifyContent: 'center', padding: '3.5rem' }}>
          <div className="loading-spinner" />
        </Card>
      ) : filteredExams.length === 0 ? (
        <Card>
          <EmptyState
            icon={BookOpen}
            title="No examinations found"
            hint={
              searchTerm || statusFilter !== 'all'
                ? 'Try adjusting your search keywords or status filter to view matching exams.'
                : 'Create your first examination classroom to generate an exam code and share it with students.'
            }
            action={
              <Button variant="primary" size="sm" type="button" onClick={() => setIsBuilderOpen(true)}>
                <Plus size={16} />
                <span>Create Examination</span>
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="classroom-course-grid">
          {filteredExams.map((exam) => {
            const examId = exam.id || exam._id;
            const levelLabel = LEVEL_LABELS[exam.difficulty_level] || 'Intermediate';
            const qCount = exam.question_count ?? exam.num_questions ?? 0;
            const isMissingQuestions = exam.status === 'active' && qCount === 0;

            return (
              <div key={examId} className="classroom-course-card">
                {/* Clean Card Header */}
                <div className="classroom-course-banner">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <Badge variant="primary" style={{ maxWidth: '100%' }}>
                      {exam.subject || 'General Assessment'} &bull; {levelLabel}
                    </Badge>
                    <StatusBadge status={exam.status} />
                  </div>

                  <h3
                    title={exam.title}
                    style={{
                      fontSize: '1.05rem',
                      fontWeight: 600,
                      color: '#0F172A',
                      margin: '0.2rem 0 0',
                      lineHeight: 1.35,
                      wordBreak: 'break-word',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {exam.title}
                  </h3>
                </div>

                {/* Card Body */}
                <div style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', flex: 1 }}>
                  {/* Exam Code & Join Link Row */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {exam.exam_code && (
                      <button
                        type="button"
                        onClick={() => handleCopyCode(exam.exam_code, examId)}
                        title="Click to copy student Exam Code"
                        aria-label={`Copy exam code ${exam.exam_code}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          height: '30px',
                          padding: '0 0.6rem',
                          borderRadius: '6px',
                          background: '#EFF6FF',
                          border: '1px solid #BFDBFE',
                          color: '#1D4ED8',
                          fontFamily: "'JetBrains Mono', monospace",
                          fontWeight: 600,
                          fontSize: '0.78rem',
                        }}
                      >
                        {copiedCode === examId ? <Check size={13} color="#16A34A" /> : <Copy size={13} />}
                        <span>{copiedCode === examId ? 'Copied!' : exam.exam_code}</span>
                      </button>
                    )}

                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => handleCopyJoinLink(exam.exam_code, examId)}
                      style={{ height: '30px', fontSize: '0.76rem', padding: '0 0.6rem' }}
                    >
                      {copiedLink === examId ? <Check size={12} color="#16A34A" /> : <Link2 size={12} />}
                      <span>{copiedLink === examId ? 'Copied Link' : 'Copy Join Link'}</span>
                    </Button>
                  </div>

                  {/* Metadata */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.9rem', fontSize: '0.8rem', color: '#475569' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Clock size={14} color="#64748B" />
                      {exam.duration} mins
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <FileText size={14} color="#64748B" />
                      {qCount} {qCount === 1 ? 'Question' : 'Questions'}
                    </span>
                    {exam.start_time && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                        <Calendar size={14} color="#64748B" />
                        {new Date(exam.start_time).toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  {/* Subtle Warning Strip when Active Exam has 0 Questions */}
                  {isMissingQuestions && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        padding: '0.5rem 0.7rem',
                        borderRadius: '8px',
                        background: '#FFFBEB',
                        border: '1px solid #FDE68A',
                        color: '#92400E',
                        fontSize: '0.76rem',
                        fontWeight: 500,
                      }}
                    >
                      <AlertTriangle size={14} color="#D97706" style={{ flexShrink: 0 }} />
                      <span>Active session has 0 questions attached. Verify paper before admitting students.</span>
                    </div>
                  )}
                </div>

                {/* Card Actions Footer */}
                <div
                  style={{
                    padding: '0.85rem 1.25rem',
                    borderTop: '1px solid #E2E8F0',
                    background: '#F8FAFC',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <Link to={`/teacher/monitoring?exam_id=${examId}`} style={{ textDecoration: 'none' }}>
                      <Button variant="primary" size="sm" type="button">
                        <Radio size={13} />
                        <span>Open Live Classroom</span>
                      </Button>
                    </Link>

                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setAnswerKeyExamId(examId)}
                    >
                      <FileText size={13} />
                      <span>Answer Key &amp; Paper</span>
                    </Button>

                    <Link to={`/teacher/reports?exam_id=${examId}`} style={{ textDecoration: 'none' }}>
                      <Button variant="secondary" size="sm" type="button">
                        <BarChart2 size={13} />
                        <span>View Results</span>
                      </Button>
                    </Link>

                    <Link
                      to={`/teacher/students?exam_id=${examId}`}
                      aria-label={`View registered students for ${exam.title}`}
                      title="View registered students"
                      style={{ textDecoration: 'none' }}
                    >
                      <Button variant="secondary" size="sm" type="button" style={{ padding: '0 0.55rem' }}>
                        <Users size={14} />
                      </Button>
                    </Link>
                  </div>

                  {exam.status === 'scheduled' && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleStatusChange(examId, 'active')}
                      style={{ background: '#16A34A', color: '#FFFFFF', border: '1px solid #16A34A' }}
                    >
                      <Play size={12} />
                      <span>Activate</span>
                    </Button>
                  )}

                  {exam.status === 'active' && (
                    <Button
                      type="button"
                      variant="danger-outline"
                      size="sm"
                      onClick={() => setExamPendingEnd({ id: examId, title: exam.title })}
                    >
                      <Square size={12} />
                      <span>End</span>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Multi-Subject Exam Builder Modal */}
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

      {/* End Exam Confirmation Modal */}
      <Modal
        isOpen={Boolean(examPendingEnd)}
        onClose={() => !endingExam && setExamPendingEnd(null)}
        title="End Examination Session?"
        maxWidth="440px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#475569', lineHeight: 1.55 }}>
            Are you sure you want to end <strong style={{ color: '#0F172A' }}>{examPendingEnd?.title}</strong>? Active candidates will no longer be able to join this classroom once marked completed.
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.25rem' }}>
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={endingExam}
              onClick={() => setExamPendingEnd(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="md"
              loading={endingExam}
              onClick={confirmEndExam}
            >
              Confirm End Exam
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ExamsPage;
