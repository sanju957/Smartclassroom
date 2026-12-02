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
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';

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
          <h1 style={{ fontSize: '1.5rem', fontWeight: 600, color: '#0F172A', lineHeight: 1.25, letterSpacing: '-0.02em', margin: 0 }}>
            Registered Examinees &amp; Devices
          </h1>
          <p style={{ color: '#475569', fontSize: '0.88rem', marginTop: '0.25rem', marginBottom: 0 }}>
            Verify examinee rosters, connected workstations, and device status.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          {selectedExamId && (
            <Link to={`/teacher/monitoring?exam_id=${selectedExamId}`} style={{ textDecoration: 'none' }}>
              <Button variant="primary" size="sm" type="button">
                <Radio size={15} />
                <span>Open Live Feed</span>
              </Button>
            </Link>
          )}

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => fetchStudents(selectedExamId)}
            disabled={!selectedExamId || loadingStudents}
          >
            <RefreshCw size={15} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Select Examination Bar */}
      <Card style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '1rem', padding: '1rem 1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: '240px' }}>
          <label htmlFor="exam_select" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#0F172A', whiteSpace: 'nowrap' }}>
            Select Exam:
          </label>
          <select
            id="exam_select"
            value={selectedExamId}
            onChange={(e) => setSearchParams({ exam_id: e.target.value })}
            className="form-control"
            disabled={loadingExams}
            style={{ flex: 1, height: '38px' }}
          >
            {exams.length === 0 && <option value="">No examinations available</option>}
            {exams.map((exam) => {
              const id = exam.id || exam._id;
              return (
                <option key={id} value={id}>
                  {exam.title} ({exam.exam_code || id.slice(-6)}) - {exam.status?.toUpperCase()}
                </option>
              );
            })}
          </select>
        </div>

        {selectedExam && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={{ fontSize: '0.84rem', color: '#475569' }}>Status:</span>
            <StatusBadge status={selectedExam.status} />
          </div>
        )}
      </Card>

      {error && (
        <div role="alert" style={{ padding: '0.85rem 1rem', borderRadius: '8px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: '0.86rem' }}>
          {error}
        </div>
      )}

      {/* Summary Stat Cards */}
      <div className="stats-grid-3">
        <StatCard
          title="Total Registered"
          value={students.length}
          icon={Users}
          color="#2563EB"
          bgIcon="#EFF6FF"
        />
        <StatCard
          title="Online Devices"
          value={onlineCount}
          icon={CheckCircle}
          color="#16A34A"
          bgIcon="#F0FDF4"
        />
        <StatCard
          title="Offline Devices"
          value={offlineCount}
          icon={XCircle}
          color="#DC2626"
          bgIcon="#FEF2F2"
        />
      </div>

      {/* Search and Table */}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: '400px' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748B', pointerEvents: 'none' }} />
            <input
              type="text"
              aria-label="Search students by name or roll ID"
              placeholder="Search by student name or roll ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="form-control"
              style={{ paddingLeft: '2.3rem', fontSize: '0.86rem', height: '38px' }}
            />
          </div>
        </div>

        {loadingStudents ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3.5rem' }}>
            <div className="loading-spinner" />
          </div>
        ) : filteredStudents.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No examinees registered yet"
            hint={
              selectedExam?.exam_code
                ? `Share Exam Code ${selectedExam.exam_code} so students can register through the Examinee Portal.`
                : 'Students appear here once they join this examination.'
            }
          />
        ) : (
          <div className="table-container" style={{ border: 'none', borderRadius: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student Info</th>
                  <th>Student ID / Roll</th>
                  <th>Device &amp; Hardware</th>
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
                        <div style={{ fontWeight: 600, color: '#0F172A' }}>
                          {student.student_name}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                          Dev ID: {studentId}
                        </div>
                      </td>

                      <td>
                        <code style={{ fontSize: '0.8rem', background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '0.2rem 0.45rem', borderRadius: '6px', color: '#0F172A' }}>
                          {student.student_identifier}
                        </code>
                      </td>

                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.84rem', color: '#0F172A' }}>
                          <Laptop size={15} color="#2563EB" />
                          <span>{student.device_name || 'Standard PC'}</span>
                        </div>
                      </td>

                      <td>
                        <StatusBadge status={student.connection_status || 'online'} />
                      </td>

                      <td>
                        <span style={{ fontSize: '0.82rem', color: '#475569' }}>
                          {student.registered_at ? new Date(student.registered_at).toLocaleTimeString() : 'N/A'}
                        </span>
                      </td>

                      <td>
                        <Button
                          type="button"
                          size="sm"
                          variant={isOnline ? 'secondary' : 'primary'}
                          onClick={() => handleToggleStatus(student)}
                          title="Toggle connection status"
                        >
                          {isOnline ? 'Mark Offline' : 'Mark Online'}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};

export default StudentsPage;

