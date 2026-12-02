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
  XCircle,
  FileText,
  Calendar,
  Clock,
  Link2,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import examService from '../../services/examService';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';

export const ExamsPage = () => {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [modalError, setModalError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [copiedId, setCopiedId] = useState(null);
  const [copiedCode, setCopiedCode] = useState(null);
  const [copiedLink, setCopiedLink] = useState(null);

  // Create Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    duration: 60,
    start_time: '',
    end_time: '',
  });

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

  const handleCopyId = (id) => {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCopyCode = (code, id) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleCopyJoinLink = (code, id) => {
    const origin = window.location.origin;
    const link = code ? `${origin}/student/join?code=${encodeURIComponent(code)}` : `${origin}/student/join`;
    navigator.clipboard.writeText(link);
    setCopiedLink(id);
    setTimeout(() => setCopiedLink(null), 2000);
  };

  const handleStatusChange = async (examId, newStatus) => {
    try {
      await examService.updateExamStatus(examId, newStatus);
      setExams((prev) =>
        prev.map((e) => ((e.id || e._id) === examId ? { ...e, status: newStatus } : e))
      );
      setSuccessMessage(`Examination status successfully updated to ${newStatus}.`);
      setTimeout(() => setSuccessMessage(''), 4000);
    } catch (err) {
      alert(`Status transition failed: ${err.problem?.detail || err.message}`);
    }
  };

  const formatDatetimeLocal = (d) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const handleOpenCreateModal = () => {
    const now = new Date();
    const end = new Date(now.getTime() + 60 * 60 * 1000);
    setFormData({
      title: '',
      duration: 60,
      start_time: formatDatetimeLocal(now),
      end_time: formatDatetimeLocal(end),
    });
    setModalError('');
    setIsModalOpen(true);
  };

  const handleCreateExam = async (e) => {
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

    if (formData.start_time && formData.end_time) {
      const start = new Date(formData.start_time);
      const end = new Date(formData.end_time);
      if (end <= start) {
        setModalError('End time must be later than start time.');
        return;
      }
    }

    const payload = {
      title: trimmedTitle,
      duration: durationNum,
    };

    if (formData.start_time) {
      const startDate = new Date(formData.start_time);
      if (!isNaN(startDate.getTime())) {
        payload.start_time = startDate.toISOString();
      }
    }

    if (formData.end_time) {
      const endDate = new Date(formData.end_time);
      if (!isNaN(endDate.getTime())) {
        payload.end_time = endDate.toISOString();
      }
    }

    setIsSubmitting(true);
    try {
      const createdExam = await examService.createExam(payload);
      setIsModalOpen(false);
      setFormData({ title: '', duration: 60, start_time: '', end_time: '' });
      setSuccessMessage(`Examination "${createdExam.title || trimmedTitle}" created successfully!`);
      setTimeout(() => setSuccessMessage(''), 5000);
      await fetchExams();
    } catch (err) {
      console.error('Failed to create examination:', err);
      let errMsg = err.problem?.detail || err.data?.detail || err.message || 'Failed to create examination';
      if (Array.isArray(err.data?.detail)) {
        errMsg = err.data.detail.map((d) => d.msg || `${d.loc?.join('.')} invalid`).join(', ');
      }
      setModalError(errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter exams
  const filteredExams = exams.filter((exam) => {
    const examId = exam.id || exam._id || '';
    const matchesSearch =
      (exam.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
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
            Examination Management
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
            Create, schedule, activate, and configure exam sessions for your classes.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={handleOpenCreateModal}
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
            border: '1px solid rgba(16, 185, 129, 0.3)',
            color: 'var(--success-text, #065f46)',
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

      {/* Page Error Notification */}
      {error && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '1rem',
            borderRadius: '8px',
            background: 'var(--danger-light)',
            color: 'var(--danger-text, #991b1b)',
            fontSize: '0.9rem',
          }}
        >
          <AlertCircle size={18} color="var(--danger)" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '1rem', padding: '1rem' }}>
        <div style={{ position: 'relative', flex: '1', minWidth: '240px' }}>
          <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            placeholder="Search by title or exam ID..."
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

      {/* Examinations Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3.5rem' }}>
            <div className="loading-spinner" />
          </div>
        ) : filteredExams.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--text-muted)' }}>
            <BookOpen size={48} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '0.25rem' }}>
              No examinations found
            </h3>
            <p style={{ fontSize: '0.875rem', marginBottom: '1.25rem' }}>
              {searchTerm || statusFilter !== 'all'
                ? 'Try adjusting your search criteria or status filter.'
                : 'Click "New Examination" to schedule your first exam.'}
            </p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleOpenCreateModal}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <Plus size={16} />
              <span>Create New Examination</span>
            </button>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table data-table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>Exam Title & Identifier</th>
                  <th>Status</th>
                  <th>Duration</th>
                  <th>Schedule</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredExams.map((exam) => {
                  const examId = exam.id || exam._id;
                  const isCopied = copiedId === examId;

                  return (
                    <tr key={examId}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-main)' }}>
                            {exam.title}
                          </span>
                          {exam.exam_code && (
                            <span
                              className="badge badge-primary"
                              style={{
                                fontFamily: 'monospace',
                                fontWeight: 700,
                                fontSize: '0.78rem',
                                letterSpacing: '0.04em',
                                background: '#e8f0fe',
                                color: '#1a73e8',
                                border: '1px solid #c2e7ff',
                                padding: '0.15rem 0.5rem',
                              }}
                            >
                              {exam.exam_code}
                            </span>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                          {/* Copy Exam Code */}
                          {exam.exam_code && (
                            <button
                              type="button"
                              onClick={() => handleCopyCode(exam.exam_code, examId)}
                              title="Copy student Exam Code (e.g. EG-4829)"
                              className="btn btn-secondary btn-sm"
                              style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem', height: 'auto', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                            >
                              {copiedCode === examId ? <Check size={12} color="var(--success)" /> : <Copy size={12} />}
                              <span>{copiedCode === examId ? 'Copied Code!' : 'Copy Code'}</span>
                            </button>
                          )}

                          {/* Copy Join Link */}
                          <button
                            type="button"
                            onClick={() => handleCopyJoinLink(exam.exam_code, examId)}
                            title="Copy Direct Student Join Link"
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem', height: 'auto', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                          >
                            {copiedLink === examId ? <Check size={12} color="var(--success)" /> : <Link2 size={12} />}
                            <span>{copiedLink === examId ? 'Copied Link!' : 'Copy Join Link'}</span>
                          </button>

                          {/* Legacy Exam ID */}
                          <code style={{ fontSize: '0.72rem', background: 'var(--bg-surface-alt)', padding: '0.15rem 0.4rem', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
                            {examId}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopyId(examId)}
                            title="Copy 24-char Exam ID"
                            className="btn btn-secondary btn-icon"
                            style={{ width: '22px', height: '22px', padding: 0 }}
                          >
                            {isCopied ? <Check size={12} color="var(--success)" /> : <Copy size={12} />}
                          </button>
                          {isCopied && <span style={{ fontSize: '0.72rem', color: 'var(--success)' }}>Copied!</span>}
                        </div>
                      </td>

                      <td>
                        <StatusBadge status={exam.status} />
                      </td>

                      <td>
                        <span style={{ fontSize: '0.875rem', color: 'var(--text-main)' }}>
                          {exam.duration} mins
                        </span>
                      </td>

                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Calendar size={13} />
                            <span>{exam.start_time ? new Date(exam.start_time).toLocaleString() : 'N/A'}</span>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          {/* Live Monitor */}
                          <Link
                            to={`/teacher/monitoring?exam_id=${examId}`}
                            className="btn btn-primary btn-sm"
                            title="Open live proctoring stream"
                            style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                          >
                            <Radio size={14} />
                            <span>Monitor</span>
                          </Link>

                          {/* Students List */}
                          <Link
                            to={`/teacher/students?exam_id=${examId}`}
                            className="btn btn-secondary btn-sm"
                            title="View registered students"
                            style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                          >
                            <Users size={14} />
                            <span className="hide-on-mobile">Examinees</span>
                          </Link>

                          {/* Status Transition buttons */}
                          {exam.status === 'scheduled' && (
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              onClick={() => handleStatusChange(examId, 'active')}
                              title="Start examination now"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', background: '#10b981', color: '#fff' }}
                            >
                              <Play size={13} />
                              <span>Activate</span>
                            </button>
                          )}

                          {exam.status === 'active' && (
                            <button
                              type="button"
                              className="btn btn-warning btn-sm"
                              onClick={() => handleStatusChange(examId, 'completed')}
                              title="Conclude examination"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                            >
                              <Square size={13} />
                              <span>End</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Exam Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Create New Examination">
        {modalError && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              background: 'var(--danger-light)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: 'var(--danger-text, #991b1b)',
              fontSize: '0.85rem',
              marginBottom: '1.25rem',
            }}
          >
            <AlertCircle size={16} color="var(--danger)" style={{ flexShrink: 0 }} />
            <span>{modalError}</span>
          </div>
        )}

        <form onSubmit={handleCreateExam} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="form-group">
            <label className="form-label" htmlFor="modal_title">
              Examination Title <span style={{ color: 'var(--danger)' }}>*</span>
            </label>
            <input
              id="modal_title"
              type="text"
              required
              minLength={2}
              maxLength={200}
              placeholder="e.g. CS101: Data Structures Midterm"
              value={formData.title}
              onChange={(e) => {
                setFormData({ ...formData, title: e.target.value });
                if (modalError) setModalError('');
              }}
              className="form-control"
            />
            <span className="form-hint" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Between 2 and 200 characters
            </span>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="modal_duration">
              Duration (minutes) <span style={{ color: 'var(--danger)' }}>*</span>
            </label>
            <input
              id="modal_duration"
              type="number"
              min="1"
              max="600"
              required
              value={formData.duration}
              onChange={(e) => {
                setFormData({ ...formData, duration: e.target.value });
                if (modalError) setModalError('');
              }}
              className="form-control"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="modal_start">
                Start Time
              </label>
              <input
                id="modal_start"
                type="datetime-local"
                value={formData.start_time}
                onChange={(e) => {
                  setFormData({ ...formData, start_time: e.target.value });
                  if (modalError) setModalError('');
                }}
                className="form-control"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="modal_end">
                End Time
              </label>
              <input
                id="modal_end"
                type="datetime-local"
                value={formData.end_time}
                onChange={(e) => {
                  setFormData({ ...formData, end_time: e.target.value });
                  if (modalError) setModalError('');
                }}
                className="form-control"
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsModalOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting}
              id="btn-submit-exam"
            >
              {isSubmitting ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <div className="loading-spinner" style={{ width: '16px', height: '16px', borderWidth: '2px' }} />
                  <span>Creating Exam...</span>
                </div>
              ) : (
                'Create & Schedule'
              )}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ExamsPage;
