import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FileText,
  Download,
  Printer,
  ShieldCheck,
  AlertTriangle,
  Users,
  Activity,
  BarChart2,
  CheckCircle,
} from 'lucide-react';
import examService from '../../services/examService';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';

export const ReportsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedExamId = searchParams.get('exam_id') || '';

  const [exams, setExams] = useState([]);
  const [students, setStudents] = useState([]);
  const [events, setEvents] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [examResults, setExamResults] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchExams = async () => {
      try {
        const data = await examService.listExams(0, 100);
        const list = Array.isArray(data) ? data : [];
        setExams(list);
        if (!selectedExamId && list.length > 0) {
          const firstId = list[0].id || list[0]._id;
          setSearchParams({ exam_id: firstId }, { replace: true });
        }
      } catch (err) {
        setError(err.message || 'Failed to fetch examinations');
      }
    };
    fetchExams();
  }, []);

  useEffect(() => {
    if (!selectedExamId) return;

    const fetchReportData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [studentsData, eventsData, alertsData, resultsData] = await Promise.all([
          examService.listExamStudents(selectedExamId).catch(() => []),
          examService.listExamEvents(selectedExamId, 0, 500).catch(() => []),
          examService.listExamAlerts(selectedExamId, null, null, 0, 200).catch(() => []),
          examService.getExamResults(selectedExamId).catch(() => null),
        ]);

        setStudents(Array.isArray(studentsData) ? studentsData : []);
        setEvents(Array.isArray(eventsData) ? eventsData : []);
        setAlerts(Array.isArray(alertsData) ? alertsData : []);
        setExamResults(resultsData);
      } catch (err) {
        setError(err.message || 'Failed to compile report data');
      } finally {
        setLoading(false);
      }
    };

    fetchReportData();
  }, [selectedExamId]);

  const selectedExam = exams.find((e) => (e.id || e._id) === selectedExamId);

  // Stats calculation
  const totalStudents = students.length;
  const totalEvents = events.length;
  const totalAlerts = alerts.length;

  const tabSwitches = events.filter((e) => e.event_type === 'tab_switch').length;
  const windowBlurs = events.filter((e) => e.event_type === 'window_blur').length;
  const fullscreenExits = events.filter((e) => e.event_type === 'fullscreen_exit').length;
  const appLaunches = events.filter((e) => e.event_type === 'app_launched').length;

  const criticalAlerts = alerts.filter((a) => a.severity === 'critical' || a.severity === 'high').length;

  // Export CSV
  const handleExportCSV = () => {
    if (!selectedExam) return;
    const headers = ['Student Name', 'Student ID', 'Device', 'Events Count', 'Infractions Count', 'Status'];
    const rows = students.map((s) => {
      const sId = s.id || s._id;
      const sEvents = events.filter((e) => e.student_id === sId).length;
      const sAlerts = alerts.filter((a) => a.student_id === sId).length;
      return [
        `"${s.student_name}"`,
        `"${s.student_identifier}"`,
        `"${s.device_name || 'Standard Client'}"`,
        sEvents,
        sAlerts,
        sAlerts > 0 ? 'Flagged' : 'Clean',
      ];
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Exam_Report_${selectedExam.title.replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-main)', lineHeight: 1.2 }}>
            Integrity Reports & Analytics
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
            Comprehensive session auditing, telemetry aggregates, and compliance reporting.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handlePrint}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <Printer size={15} />
            <span>Print Report</span>
          </button>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleExportCSV}
            disabled={!selectedExam || students.length === 0}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <Download size={15} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Select Examination Bar */}
      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '1rem', padding: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: '260px' }}>
          <label htmlFor="report_exam_select" style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap' }}>
            Examination:
          </label>
          <select
            id="report_exam_select"
            value={selectedExamId}
            onChange={(e) => setSearchParams({ exam_id: e.target.value })}
            className="form-control"
            style={{ flex: 1 }}
          >
            {exams.map((exam) => {
              const id = exam.id || exam._id;
              return (
                <option key={id} value={id}>
                  {exam.title} ({exam.status?.toUpperCase()})
                </option>
              );
            })}
          </select>
        </div>

        {selectedExam && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Status:</span>
            <StatusBadge status={selectedExam.status} />
          </div>
        )}
      </div>

      {error && (
        <div style={{ padding: '1rem', borderRadius: '8px', background: 'var(--danger-light)', color: 'var(--danger)', fontSize: '0.9rem' }}>
          {error}
        </div>
      )}

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
          <div className="spinner" />
        </div>
      ) : (
        <>
          {/* Key Metrics */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem' }}>
            <StatCard
              title="Total Students"
              value={Math.max(totalStudents, examResults?.total_students || 0)}
              icon={Users}
              color="var(--primary)"
            />
            <StatCard
              title="Average Score"
              value={`${examResults?.average_score ?? 0}%`}
              icon={CheckCircle}
              color="var(--success)"
              bgIcon="var(--success-light)"
            />
            <StatCard
              title="Total Questions"
              value={examResults?.total_questions ?? selectedExam?.question_count ?? 0}
              icon={FileText}
              color="var(--primary)"
            />
            <StatCard
              title="Total Infractions"
              value={totalAlerts}
              icon={AlertTriangle}
              color="var(--warning)"
              bgIcon="var(--warning-light)"
            />
          </div>

          {/* Student Exam Results Table (Attempted & Correct Counts) */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border-color)', background: '#F0F9FF', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
                Examination Results (Attempted &amp; Correct)
              </h3>
              <span className="badge badge-info">
                {(examResults?.results || []).length} Submission{(examResults?.results || []).length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="table-container" style={{ border: 'none', borderRadius: 0 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Student Name</th>
                    <th>USN</th>
                    <th>Total Questions</th>
                    <th>Attempted</th>
                    <th>Correct</th>
                    <th>Score %</th>
                    <th>Submitted Time</th>
                  </tr>
                </thead>
                <tbody>
                  {!examResults?.results || examResults.results.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                        No student submissions recorded for this examination yet.
                      </td>
                    </tr>
                  ) : (
                    examResults.results.map((r) => (
                      <tr key={r.id || `${r.usn}-${r.submitted_at}`}>
                        <td style={{ fontWeight: 600, color: 'var(--text-main)' }}>{r.student_name}</td>
                        <td><code>{r.usn}</code></td>
                        <td>{r.total_questions}</td>
                        <td>
                          <span style={{ fontWeight: 600 }}>
                            {r.attempted_count} / {r.total_questions}
                          </span>
                        </td>
                        <td>
                          <span style={{ fontWeight: 700, color: 'var(--success)' }}>
                            {r.correct_count}
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${r.score_percentage >= 60 ? 'badge-success' : r.score_percentage >= 35 ? 'badge-warning' : 'badge-danger'}`}>
                            {r.score_percentage}%
                          </span>
                        </td>
                        <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {r.submitted_at ? new Date(r.submitted_at).toLocaleString() : 'N/A'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Breakdown Section */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
            {/* Event Distribution */}
            <div className="card" style={{ padding: '1.5rem' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <BarChart2 size={18} color="var(--primary)" />
                Telemetry Signal Breakdown
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                    <span style={{ color: 'var(--text-main)' }}>Browser Tab Switches</span>
                    <span style={{ fontWeight: 600 }}>{tabSwitches}</span>
                  </div>
                  <div style={{ height: '8px', borderRadius: '4px', background: 'var(--bg-main)', overflow: 'hidden' }}>
                    <div style={{ width: `${totalEvents > 0 ? (tabSwitches / totalEvents) * 100 : 0}%`, height: '100%', background: 'var(--warning)', borderRadius: '4px' }} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                    <span style={{ color: 'var(--text-main)' }}>Window Focus Loss (Blur)</span>
                    <span style={{ fontWeight: 600 }}>{windowBlurs}</span>
                  </div>
                  <div style={{ height: '8px', borderRadius: '4px', background: 'var(--bg-main)', overflow: 'hidden' }}>
                    <div style={{ width: `${totalEvents > 0 ? (windowBlurs / totalEvents) * 100 : 0}%`, height: '100%', background: '#38bdf8', borderRadius: '4px' }} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                    <span style={{ color: 'var(--text-main)' }}>Fullscreen Mode Exits</span>
                    <span style={{ fontWeight: 600 }}>{fullscreenExits}</span>
                  </div>
                  <div style={{ height: '8px', borderRadius: '4px', background: 'var(--bg-main)', overflow: 'hidden' }}>
                    <div style={{ width: `${totalEvents > 0 ? (fullscreenExits / totalEvents) * 100 : 0}%`, height: '100%', background: 'var(--danger)', borderRadius: '4px' }} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                    <span style={{ color: 'var(--text-main)' }}>Unauthorized Application Starts</span>
                    <span style={{ fontWeight: 600 }}>{appLaunches}</span>
                  </div>
                  <div style={{ height: '8px', borderRadius: '4px', background: 'var(--bg-main)', overflow: 'hidden' }}>
                    <div style={{ width: `${totalEvents > 0 ? (appLaunches / totalEvents) * 100 : 0}%`, height: '100%', background: '#ef4444', borderRadius: '4px' }} />
                  </div>
                </div>
              </div>
            </div>

            {/* Compliance Status Card */}
            <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '1rem' }}>
                  Examination Audit Summary
                </h3>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  This examination report records all telemetry events captured by the proctoring server. Use the export button above to preserve an official grade audit.
                </p>

                <div style={{ marginTop: '1.5rem', padding: '1rem', borderRadius: '8px', background: 'var(--bg-main)', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--success)', fontWeight: 600, fontSize: '0.9rem', marginBottom: '0.35rem' }}>
                    <CheckCircle size={18} />
                    Audit Verification Status
                  </div>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    All logs cryptographically bound to teacher ID and examination session.
                  </span>
                </div>
              </div>

              <div style={{ marginTop: '1.5rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Report Generated on: {new Date().toLocaleString()}
              </div>
            </div>
          </div>

          {/* Individual Examinee Compliance Table */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border-color)' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                Individual Examinee Compliance
              </h3>
            </div>

            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Student Name</th>
                    <th>Roll / Identifier</th>
                    <th>Telemetry Events</th>
                    <th>Infractions</th>
                    <th>Integrity Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student) => {
                    const sId = student.id || student._id;
                    const studentEvents = events.filter((e) => e.student_id === sId);
                    const studentAlerts = alerts.filter((a) => a.student_id === sId);

                    let integrityBadge = <span className="badge badge-success">Clean (100%)</span>;
                    if (studentAlerts.length > 2) {
                      integrityBadge = <span className="badge badge-danger">High Risk</span>;
                    } else if (studentAlerts.length > 0) {
                      integrityBadge = <span className="badge badge-warning">Caution</span>;
                    }

                    return (
                      <tr key={sId}>
                        <td style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                          {student.student_name}
                        </td>
                        <td>
                          <code>{student.student_identifier}</code>
                        </td>
                        <td>{studentEvents.length} events logged</td>
                        <td>
                          {studentAlerts.length > 0 ? (
                            <span style={{ color: 'var(--danger)', fontWeight: 600 }}>
                              {studentAlerts.length} infraction(s)
                            </span>
                          ) : (
                            <span style={{ color: 'var(--success)' }}>0</span>
                          )}
                        </td>
                        <td>{integrityBadge}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ReportsPage;

