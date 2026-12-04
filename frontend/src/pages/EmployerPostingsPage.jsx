import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle,
  ClipboardText,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Prohibit,
  Trash,
  Users,
} from '@phosphor-icons/react';
import { JobPostings } from '../api/jobPostings.js';
import JobApplicationsModal from '../components/JobApplicationsModal.jsx';
import { useAuth } from '../context/AuthContext.jsx';

function formatSalary(value) {
  if (value === null || value === undefined || value === '') return null;
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(Number(value));
}

function salaryRange(job) {
  const minimum = formatSalary(job.min_salary);
  const maximum = formatSalary(job.max_salary);
  if (!minimum && !maximum) return 'Negotiable';
  if (minimum && maximum) return `${minimum} – ${maximum} VND`;
  if (minimum) return `From ${minimum} VND`;
  return `Up to ${maximum} VND`;
}

function displayDate(value) {
  if (!value) return '—';
  const [year, month, day] = String(value).slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return String(value);
  return new Intl.DateTimeFormat('en-GB').format(new Date(year, month - 1, day));
}

export default function EmployerPostingsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [lookupId, setLookupId] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [reviewingJob, setReviewingJob] = useState(null);
  const [busyId, setBusyId] = useState(null);

  async function loadMine() {
    setLoading(true);
    try {
      const data = await JobPostings.mine();
      setRows(data);
    } catch (error) {
      setNotice({ type: 'danger', message: error.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMine();
  }, []);

  function openById(event) {
    event.preventDefault();
    if (!lookupId.trim()) return;
    navigate(`/employer/postings/${lookupId.trim()}/edit`);
  }

  async function toggleStatus(job) {
    const nextStatus = job.job_status === 'open' ? 'closed' : 'open';
    setBusyId(job.job_posting_id);
    setNotice(null);
    try {
      await JobPostings.changeStatus(job.job_posting_id, nextStatus);
      await loadMine();
      setNotice({
        type: 'success',
        message: `Posting #${job.job_posting_id} changed to ${nextStatus}.`,
      });
    } catch (error) {
      setNotice({ type: 'danger', message: error.message });
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    setBusyId(target.job_posting_id);
    setNotice(null);
    try {
      await JobPostings.remove(target.job_posting_id);
      await loadMine();
      setNotice({
        type: 'success',
        message: `Posting #${target.job_posting_id} deleted successfully.`,
      });
    } catch (error) {
      setNotice({ type: 'danger', message: error.message });
    } finally {
      setBusyId(null);
    }
  }

  const openCount = rows.filter((r) => r.job_status === 'open').length;
  const closedCount = rows.filter((r) => r.job_status === 'closed').length;
  const totalApps = rows.reduce((acc, r) => acc + Number(r.application_count || 0), 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">
            <ClipboardText size={14} weight="bold" aria-hidden="true" />
            <span>Section 3.1 · Employer Job Posting CRUD</span>
          </div>
          <h1 className="page-heading">My Company Postings</h1>
          <p className="page-subtitle">
            Manage job postings and review candidate applications created or managed by{' '}
            <strong>{user.full_name}</strong> under <strong>{user.company_name}</strong> ({user.job_title}).
          </p>
        </div>

        <Link to="/employer/postings/new" className="btn-cta">
          <Plus size={17} weight="bold" aria-hidden="true" />
          <span>New Job Posting</span>
        </Link>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Owned Postings</div>
            <div className="kpi-value">{rows.length}</div>
            <div className="kpi-hint">{user.company_name}</div>
          </div>
          <span className="kpi-icon kpi-icon-blue" aria-hidden="true">
            <Briefcase size={20} weight="bold" />
          </span>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Open Positions</div>
            <div className="kpi-value">{openCount}</div>
            <div className="kpi-hint">Accepting applications</div>
          </div>
          <span className="kpi-icon kpi-icon-green" aria-hidden="true">
            <CheckCircle size={20} weight="bold" />
          </span>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Closed Positions</div>
            <div className="kpi-value">{closedCount}</div>
            <div className="kpi-hint">Paused or expired</div>
          </div>
          <span className="kpi-icon kpi-icon-amber" aria-hidden="true">
            <Prohibit size={20} weight="bold" />
          </span>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Applications</div>
            <div className="kpi-value">{totalApps}</div>
            <div className="kpi-hint">Maintained by M4 trigger</div>
          </div>
          <span className="kpi-icon kpi-icon-purple" aria-hidden="true">
            <Users size={20} weight="bold" />
          </span>
        </div>
      </div>

      {notice && (
        <div
          className={`alert alert-${notice.type} d-flex align-items-center justify-content-between py-2 px-3`}
          role={notice.type === 'danger' ? 'alert' : 'status'}
        >
          <span>{notice.message}</span>
          <button type="button" className="btn-close" aria-label="Dismiss message" onClick={() => setNotice(null)} />
        </div>
      )}

      <div className="surface-card mb-3 d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h2 className="h6 mb-0">Quick Load Posting by ID</h2>
          <p className="text-secondary small mb-0">
            Enter the ID of a posting in one of your campaigns to open its editor.
          </p>
        </div>
        <form className="d-flex align-items-center gap-2" onSubmit={openById}>
          <input
            type="number"
            min="1"
            className="form-control form-control-sm"
            style={{ width: 150 }}
            placeholder="Posting ID (e.g. 701)"
            value={lookupId}
            onChange={(e) => setLookupId(e.target.value)}
            required
          />
          <button type="submit" className="btn-ghost btn-sm-inline">
            <MagnifyingGlass size={15} aria-hidden="true" />
            <span>Open Editor</span>
          </button>
        </form>
      </div>

      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Title</th>
              <th>Campaign</th>
              <th>Specialisation</th>
              <th>Status</th>
              <th>Salary</th>
              <th>Deadline</th>
              <th>Apps</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={9} className="text-center py-4 text-secondary">Loading your postings…</td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center py-4 text-secondary">
                  You have no job postings under your campaigns yet.
                </td>
              </tr>
            ) : (
              rows.map((job) => (
                <tr key={job.job_posting_id}>
                  <td className="numeric-cell">{job.job_posting_id}</td>
                  <td className="fw-semibold">{job.title}</td>
                  <td>{job.campaign_name}</td>
                  <td>{job.category_name}</td>
                  <td>
                    <span className={`badge-pill ${job.job_status === 'open' ? 'badge-open' : 'badge-closed'}`}>
                      {job.job_status}
                    </span>
                  </td>
                  <td>{salaryRange(job)}</td>
                  <td>{displayDate(job.application_deadline)}</td>
                  <td className="numeric-cell">{job.application_count}</td>
                  <td>
                    <div className="d-flex flex-wrap gap-1">
                      <button
                        type="button"
                        className="btn-ghost btn-sm-inline"
                        onClick={() => setReviewingJob(job)}
                      >
                        <Users size={14} aria-hidden="true" />
                        <span>Applications ({job.application_count})</span>
                      </button>
                      <Link
                        to={`/employer/postings/${job.job_posting_id}/edit`}
                        className="btn-ghost btn-sm-inline"
                      >
                        <PencilSimple size={14} aria-hidden="true" />
                        <span>Edit</span>
                      </Link>
                      <button
                        type="button"
                        className="btn-ghost btn-sm-inline"
                        disabled={busyId === job.job_posting_id}
                        onClick={() => toggleStatus(job)}
                      >
                        {job.job_status === 'open' ? 'Close' : 'Reopen'}
                      </button>
                      <button
                        type="button"
                        className="btn-danger-outline btn-sm-inline"
                        disabled={busyId === job.job_posting_id}
                        onClick={() => setPendingDelete(job)}
                      >
                        <Trash size={14} aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <JobApplicationsModal
        job={reviewingJob}
        onClose={() => setReviewingJob(null)}
      />

      {pendingDelete && (
        <div className="modal-backdrop-custom" role="dialog" aria-modal="true" aria-labelledby="emp-delete-title">
          <div className="modal-panel-custom modal-panel-sm">
            <h2 id="emp-delete-title" className="h5 mb-2">
              Delete posting #{pendingDelete.job_posting_id}?
            </h2>
            <p className="fw-semibold mb-1">{pendingDelete.title}</p>
            <p className="text-secondary small mb-4">
              {pendingDelete.application_count > 0
                ? `This posting has ${pendingDelete.application_count} application(s). The database will prevent deletion to preserve recruitment history.`
                : 'This action cannot be undone.'}
            </p>
            <div className="d-flex justify-content-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setPendingDelete(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={confirmDelete}>
                Delete posting
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
