import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Users,
  Laptop,
  Radio,
  Search,
  CheckCircle,
  XCircle,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import examService from '../../services/examService';
import studentService from '../../services/studentService';
import StatusBadge from '../../components/common/StatusBadge';
import StatCard from '../../components/common/StatCard';

export const StudentsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedExamId = searchParams.get('exam_id') || '';

  const [exams, setExams] = useState([]);
  const [students, setStudents] = useState([]);
  const [loadingExams, setLoadingExams] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState(null);

  // Fetch teacher's exams
  useEffect(() => {
    const fetchExams = async () => {
      setLoadingExams(true);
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
      } finally {
        setLoadingExams(false);
      }
    };

    fetchExams();
  }, []);

  // Fetch students when selectedExamId changes
  const fetchStudents = async (examId) => {
    if (!examId) return;
    setLoadingStudents(true);
    setError(null);
    try {
      const data = await examService.listExamStudents(examId);
      setStudents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Failed to fetch examinee registrations');
      setStudents([]);
    } finally {
      setLoadingStudents(false);
    }
  };

  useEffect(() => {
    if (selectedExamId) {
      fetchStudents(selectedExamId);
    }
  }, [selectedExamId]);

  const handleToggleStatus = async (student) => {
    const studentId = student.id || student._id;
    const newStatus = student.connection_status === 'online' ? 'offline' : 'online';
    try {
      await studentService.updateDeviceStatus(studentId, newStatus);
      setStudents((prev) =>
        prev.map((s) => ((s.id || s._id) === studentId ? { ...s, connection_status: newStatus } : s))
      );
    } catch (err) {
      alert(`Failed to update device status: ${err.message}`);
    }
  };

  const selectedExam = exams.find((e) => (e.id || e._id) === selectedExamId);

  // Filter students
  const filteredStudents = students.filter((s) => {
    const term = searchTerm.toLowerCase();
    return (
      (s.student_name || '').toLowerCase().includes(term) ||
      (s.student_identifier || '').toLowerCase().includes(term) ||
      (s.device_name || '').toLowerCase().includes(term)
    );
  });

  const onlineCount = students.filter((s) => s.connection_status === 'online').length;
  const offlineCount = students.filter((s) => s.connection_status !== 'online').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-main)', lineHeight: 1.2 }}>
            Registered Examinees & Devices
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
            Verify examinee rosters, connected workstations, and device telemetry.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {selectedExamId && (
            <Link
              to={`/teacher/monitoring?exam_id=${selectedExamId}`}
              className="btn btn-primary btn-sm"
              style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <Radio size={15} />
              <span>Open Live Feed</span>
            </Link>
          )}

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => fetchStudents(selectedExamId)}
            disabled={!selectedExamId || loadingStudents}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Select Examination Bar */}
      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '1rem', padding: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: '280px' }}>
          <label htmlFor="exam_select" style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap' }}>
            Select Exam:
          </label>
          <select
            id="exam_select"
            value={selectedExamId}
            onChange={(e) => setSearchParams({ exam_id: e.target.value })}
            className="form-control"
            disabled={loadingExams}
            style={{ flex: 1 }}
          >
            {exams.length === 0 && <option value="">No examinations available</option>}
            {exams.map((exam) => {
              const id = exam.id || exam._id;
              return (
                <option key={id} value={id}>
                  {exam.title} ({id.slice(-6)}) - {exam.status?.toUpperCase()}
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

      {/* Summary Stat Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <StatCard
          title="Total Registered"
          value={students.length}
          icon={Users}
          color="var(--primary)"
        />
        <StatCard
          title="Online Devices"
          value={onlineCount}
          icon={CheckCircle}
          color="var(--success)"
        />
        <StatCard
          title="Offline Devices"
          value={offlineCount}
          icon={XCircle}
          color="var(--danger)"
        />
      </div>

      {/* Search and Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: '400px' }}>
            <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Search by student name or roll ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="form-control"
              style={{ paddingLeft: '2.2rem', fontSize: '0.875rem' }}
            />
          </div>
        </div>

        {loadingStudents ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3.5rem' }}>
            <div className="spinner" />
          </div>
        ) : filteredStudents.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--text-muted)' }}>
            <Users size={48} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '0.25rem' }}>
              No examinees registered yet
            </h3>
            <p style={{ fontSize: '0.875rem', maxWidth: '450px', margin: '0 auto' }}>
              Students can join this examination using the Student Portal with Exam ID:
              {selectedExamId && (
                <code style={{ display: 'block', margin: '0.5rem auto', background: 'var(--bg-main)', padding: '0.4rem', borderRadius: '4px', width: 'fit-content' }}>
                  {selectedExamId}
                </code>
              )}
            </p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Student Info</th>
                  <th>Student ID / Roll</th>
                  <th>Device & Hardware</th>
                  <th>Status</th>
                  <th>Registered At</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student) => {
                  const studentId = student.id || student._id;
                  const isOnline = student.connection_status === 'online';

                  return (
                    <tr key={studentId}>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                          {student.student_name}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          Dev ID: {studentId}
                        </div>
                      </td>

                      <td>
                        <code style={{ fontSize: '0.8rem', background: 'var(--bg-main)', padding: '0.2rem 0.4rem', borderRadius: '4px' }}>
                          {student.student_identifier}
                        </code>
                      </td>

                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', color: 'var(--text-main)' }}>
                          <Laptop size={15} color="var(--primary)" />
                          <span>{student.device_name || 'Standard PC'}</span>
                        </div>
                      </td>

                      <td>
                        <StatusBadge status={student.connection_status || 'online'} />
                      </td>

                      <td>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {student.registered_at ? new Date(student.registered_at).toLocaleTimeString() : 'N/A'}
                        </span>
                      </td>

                      <td>
                        <button
                          type="button"
                          className={`btn btn-sm ${isOnline ? 'btn-secondary' : 'btn-primary'}`}
                          onClick={() => handleToggleStatus(student)}
                          title="Toggle connection status"
                        >
                          {isOnline ? 'Mark Offline' : 'Mark Online'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default StudentsPage;

