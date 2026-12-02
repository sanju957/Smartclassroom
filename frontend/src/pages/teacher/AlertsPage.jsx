import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle,
  Filter,
  Search,
  Plus,
  RefreshCw,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import alertService from '../../services/alertService';
import examService from '../../services/examService';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';

export const AlertsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const examIdParam = searchParams.get('exam_id') || '';

  const [alerts, setAlerts] = useState([]);
  const [exams, setExams] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [selectedExamId, setSelectedExamId] = useState(examIdParam);
  const [statusFilter, setStatusFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Create Manual Alert Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newAlert, setNewAlert] = useState({
    exam_id: '',
    student_id: '',
    alert_type: 'suspicious_activity',
    message: '',
    severity: 'medium',
  });

  const fetchAlertsAndExams = async () => {
    setLoading(true);
    setError(null);
    try {
      const [examsData, alertsData] = await Promise.all([
        examService.listExams(0, 100),
        alertService.listAlerts({
          examId: selectedExamId || undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
          severity: severityFilter !== 'all' ? severityFilter : undefined,
          limit: 200,
        }),
      ]);

      setExams(Array.isArray(examsData) ? examsData : []);
      setAlerts(Array.isArray(alertsData) ? alertsData : []);
    } catch (err) {
      setError(err.message || 'Failed to fetch alerts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlertsAndExams();
  }, [selectedExamId, statusFilter, severityFilter]);

  // When modal opens and an exam is selected, fetch students for dropdown
  const handleOpenModal = async () => {
    const defaultExamId = selectedExamId || (exams.length > 0 ? (exams[0].id || exams[0]._id) : '');
    setNewAlert({
      exam_id: defaultExamId,
      student_id: '',
      alert_type: 'unauthorized_tab_switch',
      message: 'Student switched away from active exam tab',
      severity: 'medium',
    });

    if (defaultExamId) {
      try {
        const studentList = await examService.listExamStudents(defaultExamId);
        setStudents(Array.isArray(studentList) ? studentList : []);
      } catch {
        setStudents([]);
      }
    }
    setIsModalOpen(true);
  };

  const handleExamChangeInModal = async (examId) => {
    setNewAlert((prev) => ({ ...prev, exam_id: examId, student_id: '' }));
    try {
      const studentList = await examService.listExamStudents(examId);
      setStudents(Array.isArray(studentList) ? studentList : []);
    } catch {
      setStudents([]);
    }
  };

  const handleCreateAlert = async (e) => {
    e.preventDefault();
    if (!newAlert.student_id) {
      alert('Please select a student for this alert');
      return;
    }
    setIsSubmitting(true);
    try {
      await alertService.createAlert(newAlert);
      setIsModalOpen(false);
      await fetchAlertsAndExams();
    } catch (err) {
      alert(`Failed to create alert: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAcknowledge = async (alertId) => {
    try {
      await alertService.acknowledgeAlert(alertId);
      setAlerts((prev) =>
        prev.map((a) => ((a.id || a._id) === alertId ? { ...a, status: 'acknowledged' } : a))
      );
    } catch (err) {
      alert(`Action failed: ${err.message}`);
    }
  };

  const handleResolve = async (alertId) => {
    try {
      await alertService.resolveAlert(alertId);
      setAlerts((prev) =>
        prev.map((a) => ((a.id || a._id) === alertId ? { ...a, status: 'resolved' } : a))
      );
    } catch (err) {
      alert(`Action failed: ${err.message}`);
    }
  };

  // Filter alerts by search term
  const filteredAlerts = alerts.filter((alert) => {
    const term = searchTerm.toLowerCase();
    return (
      (alert.alert_type || '').toLowerCase().includes(term) ||
      (alert.message || '').toLowerCase().includes(term) ||
      (alert.student_id || '').toLowerCase().includes(term)
    );
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 600, color: '#0F172A', lineHeight: 1.25, letterSpacing: '-0.02em', margin: 0 }}>
            Infraction &amp; Alert Triage
          </h1>
          <p style={{ color: '#475569', fontSize: '0.88rem', marginTop: '0.25rem', marginBottom: 0 }}>
            Review, acknowledge, resolve, and audit examinee integrity violations.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={fetchAlertsAndExams}
            title="Refresh alerts"
          >
            <RefreshCw size={15} />
            <span>Refresh</span>
          </Button>

          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleOpenModal}
          >
            <Plus size={16} />
            <span>Log Manual Infraction</span>
          </Button>
        </div>
      </div>

      {error && (
        <div role="alert" style={{ padding: '0.85rem 1rem', borderRadius: '8px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: '0.86rem' }}>
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <Card style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.85rem', padding: '0.85rem 1rem' }}>
        <div style={{ position: 'relative', flex: '1 1 240px', minWidth: '200px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748B', pointerEvents: 'none' }} />
          <input
            type="text"
            aria-label="Search alerts by type or message"
            placeholder="Search alerts by type or message..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="form-control"
            style={{ paddingLeft: '2.3rem', fontSize: '0.86rem', height: '38px' }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <label htmlFor="alerts_exam_filter" style={{ fontSize: '0.84rem', color: '#475569', fontWeight: 500 }}>Exam:</label>
          <select
            id="alerts_exam_filter"
            value={selectedExamId}
            onChange={(e) => {
              setSelectedExamId(e.target.value);
              setSearchParams(e.target.value ? { exam_id: e.target.value } : {});
            }}
            className="form-control"
            style={{ width: 'auto', minWidth: '150px', fontSize: '0.84rem', height: '38px' }}
          >
            <option value="">All Examinations</option>
            {exams.map((exam) => {
              const id = exam.id || exam._id;
              return (
                <option key={id} value={id}>
                  {exam.title}
                </option>
              );
            })}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <label htmlFor="alerts_severity_filter" style={{ fontSize: '0.84rem', color: '#475569', fontWeight: 500 }}>Severity:</label>
          <select
            id="alerts_severity_filter"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="form-control"
            style={{ width: 'auto', fontSize: '0.84rem', height: '38px' }}
          >
            <option value="all">All Severities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <label htmlFor="alerts_status_filter" style={{ fontSize: '0.84rem', color: '#475569', fontWeight: 500 }}>Status:</label>
          <select
            id="alerts_status_filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="form-control"
            style={{ width: 'auto', fontSize: '0.84rem', height: '38px' }}
          >
            <option value="all">All Statuses</option>
            <option value="unresolved">Unresolved</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>
      </Card>

      {/* Alerts Table */}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3.5rem' }}>
            <div className="loading-spinner" />
          </div>
        ) : filteredAlerts.length === 0 ? (
          <EmptyState
            icon={CheckCircle}
            title="No infractions to display"
            hint="All examinee sessions matching these filters are currently compliant with proctoring policies."
          />
        ) : (
          <div className="table-container" style={{ border: 'none', borderRadius: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Severity</th>
                  <th>Infraction Detail</th>
                  <th>Student & Exam Context</th>
                  <th>Status</th>
                  <th>Timestamp</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAlerts.map((alert) => {
                  const alertId = alert.id || alert._id;
                  const isUnresolved = alert.status === 'unresolved';
                  const isAcknowledged = alert.status === 'acknowledged';

                  return (
                    <tr key={alertId}>
                      <td>
                        <StatusBadge status={alert.severity} type="severity" />
                      </td>

                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.9rem' }}>
                          {alert.alert_type}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                          {alert.message}
                        </div>
                      </td>

                      <td>
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-main)' }}>
                          Student: <code style={{ fontSize: '0.75rem' }}>{alert.student_id?.slice(-8) || alert.student_id}</code>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          Exam: {alert.exam_id?.slice(-6) || alert.exam_id}
                        </div>
                      </td>

                      <td>
                        <StatusBadge status={alert.status} />
                      </td>

                      <td>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {alert.timestamp ? new Date(alert.timestamp).toLocaleString() : 'N/A'}
                        </span>
                      </td>

                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          {isUnresolved && (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => handleAcknowledge(alertId)}
                              title="Mark as Acknowledged"
                            >
                              Acknowledge
                            </Button>
                          )}

                          {(isUnresolved || isAcknowledged) && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleResolve(alertId)}
                              title="Mark as Resolved"
                              style={{ background: '#16A34A', color: '#FFFFFF', border: '1px solid #16A34A' }}
                            >
                              Resolve
                            </Button>
                          )}

                          {alert.status === 'resolved' && (
                            <span style={{ fontSize: '0.78rem', color: '#16A34A', fontWeight: 600 }}>
                              Closed
                            </span>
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
      </Card>

      {/* Manual Alert Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Log Manual Examination Infraction">
        <form onSubmit={handleCreateAlert} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          <div className="form-group">
            <label className="form-label" htmlFor="alert_exam">
              Examination
            </label>
            <select
              id="alert_exam"
              value={newAlert.exam_id}
              onChange={(e) => handleExamChangeInModal(e.target.value)}
              className="form-control"
              required
            >
              {exams.map((exam) => {
                const id = exam.id || exam._id;
                return (
                  <option key={id} value={id}>
                    {exam.title}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="alert_student">
              Student / Workstation
            </label>
            <select
              id="alert_student"
              value={newAlert.student_id}
              onChange={(e) => setNewAlert({ ...newAlert, student_id: e.target.value })}
              className="form-control"
              required
            >
              <option value="">-- Select examinee --</option>
              {students.map((student) => {
                const id = student.id || student._id;
                return (
                  <option key={id} value={id}>
                    {student.student_name} ({student.student_identifier})
                  </option>
                );
              })}
            </select>
            {students.length === 0 && (
              <span style={{ fontSize: '0.75rem', color: '#DC2626', marginTop: '0.25rem' }}>
                No students registered for this examination yet.
              </span>
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="alert_type">
              Infraction Type
            </label>
            <input
              id="alert_type"
              type="text"
              required
              value={newAlert.alert_type}
              onChange={(e) => setNewAlert({ ...newAlert, alert_type: e.target.value })}
              className="form-control"
              placeholder="e.g. secondary_device_detected"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="alert_severity">
              Severity Level
            </label>
            <select
              id="alert_severity"
              value={newAlert.severity}
              onChange={(e) => setNewAlert({ ...newAlert, severity: e.target.value })}
              className="form-control"
            >
              <option value="low">Low (Notice)</option>
              <option value="medium">Medium (Warning)</option>
              <option value="high">High (Infraction)</option>
              <option value="critical">Critical (Severe Breach)</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="alert_message">
              Observation Description
            </label>
            <textarea
              id="alert_message"
              required
              rows={3}
              value={newAlert.message}
              onChange={(e) => setNewAlert({ ...newAlert, message: e.target.value })}
              className="form-control"
              placeholder="Detailed explanation of the observed violation..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={isSubmitting}
              disabled={isSubmitting || !newAlert.student_id}
            >
              {isSubmitting ? 'Logging...' : 'Submit Infraction Alert'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AlertsPage;

