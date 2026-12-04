import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Buildings,
  Calendar,
  CurrencyDollar,
  Eye,
  Funnel,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Prohibit,
  CheckCircle,
  SquaresFour,
  Table as TableIcon,
  Trash,
  Users,
} from '@phosphor-icons/react';
import { JobPostings } from '../api/jobPostings.js';
import JobApplicationsModal from '../components/JobApplicationsModal.jsx';
import JobDetailModal from '../components/JobDetailModal.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const DEFAULT_FILTERS = {
  keyword: '',
  company_id: '',
  category_id: '',
  job_status: '',
  sort_by: '',
};

const SORT_OPTIONS = [
  { value: '', label: 'Default: newest first' },
  { value: 'title', label: 'Title (A–Z)' },
  { value: 'posted_date', label: 'Posted date (newest)' },
  { value: 'application_deadline', label: 'Application deadline (latest)' },
  { value: 'min_salary', label: 'Minimum salary (highest)' },
  { value: 'max_salary', label: 'Maximum salary (highest)' },
];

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

export default function JobSearchPage() {
  const { user } = useAuth();
  const [options, setOptions] = useState(null);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [viewMode, setViewMode] = useState('cards');
  const [selectedJob, setSelectedJob] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [reviewingJob, setReviewingJob] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [busyId, setBusyId] = useState(null);

  async function refreshListings(nextFilters = filters) {
    setLoading(true);
    try {
      const rows = await JobPostings.search(nextFilters);
      setListings(rows);
    } catch (error) {
      setNotice({ type: 'danger', message: error.message });
      setListings([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    JobPostings.options().then(setOptions).catch(() => {});
    refreshListings(DEFAULT_FILTERS);
  }, []);

  function updateFilter(name, value) {
    setFilters((current) => ({ ...current, [name]: value }));
  }

  function handleSearch(event) {
    event.preventDefault();
    setNotice(null);
    refreshListings(filters);
  }

  function handleReset() {
    setFilters(DEFAULT_FILTERS);
    setNotice(null);
    refreshListings(DEFAULT_FILTERS);
  }

  async function openDetail(jobId) {
    setDetailLoading(true);
    setSelectedJob({ job_posting_id: jobId });
    try {
      const full = await JobPostings.get(jobId);
      setSelectedJob(full);
    } catch (error) {
      setSelectedJob(null);
      setNotice({ type: 'danger', message: error.message });
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleToggleStatus(job) {
    const nextStatus = job.job_status === 'open' ? 'closed' : 'open';
    setBusyId(job.job_posting_id);
    setNotice(null);
    try {
      await JobPostings.changeStatus(job.job_posting_id, nextStatus);
      await refreshListings(filters);
      setNotice({
        type: 'success',
        message: `Posting #${job.job_posting_id} status updated to ${nextStatus}.`,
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
      await refreshListings(filters);
      setNotice({
        type: 'success',
        message: `Posting #${target.job_posting_id} ("${target.title}") deleted.`,
      });
    } catch (error) {
      setNotice({ type: 'danger', message: error.message });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">
            <MagnifyingGlass size={14} weight="bold" aria-hidden="true" />
            <span>Section 3.2 · Job Search &amp; Discovery</span>
          </div>
          <h1 className="page-heading">Job Board</h1>
          <p className="page-subtitle">
            Search, filter, and sort live positions using stored procedure <code>sp_search_job_postings</code>.
          </p>
        </div>

        {user.role === 'employer' && (
          <Link to="/employer/postings/new" className="btn-cta">
            <Plus size={17} weight="bold" aria-hidden="true" />
            <span>Post a new job</span>
          </Link>
        )}
      </div>

      {notice && (
        <div
          className={`alert alert-${notice.type} d-flex align-items-center justify-content-between py-2 px-3`}
          role={notice.type === 'danger' ? 'alert' : 'status'}
        >
          <span>{notice.message}</span>
          <button
            type="button"
            className="btn-close"
            aria-label="Dismiss message"
            onClick={() => setNotice(null)}
          />
        </div>
      )}

      <form className="filter-bar" onSubmit={handleSearch}>
        <div className="filter-grid">
          <div>
            <label htmlFor="search-keyword" className="form-label">Keyword</label>
            <input
              id="search-keyword"
              type="search"
              maxLength={255}
              className="form-control"
              placeholder="Search by job title…"
              value={filters.keyword}
              onChange={(e) => updateFilter('keyword', e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="search-company" className="form-label">Company</label>
            <select
              id="search-company"
              className="form-select"
              value={filters.company_id}
              onChange={(e) => updateFilter('company_id', e.target.value)}
            >
              <option value="">All companies</option>
              {options?.companies.map((c) => (
                <option key={c.company_id} value={c.company_id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="search-category" className="form-label">Specialisation</label>
            <select
              id="search-category"
              className="form-select"
              value={filters.category_id}
              onChange={(e) => updateFilter('category_id', e.target.value)}
            >
              <option value="">All specialisations</option>
              {options?.categories.map((cat) => (
                <option key={cat.category_id} value={cat.category_id}>{cat.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="search-status" className="form-label">Status</label>
            <select
              id="search-status"
              className="form-select"
              value={filters.job_status}
              onChange={(e) => updateFilter('job_status', e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="open">Open</option>
              <option value="closed">Closed</option>
            </select>
          </div>

          <div>
            <label htmlFor="search-sort" className="form-label">Sort by</label>
            <select
              id="search-sort"
              className="form-select"
              value={filters.sort_by}
              onChange={(e) => updateFilter('sort_by', e.target.value)}
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value || 'default'} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="filter-actions">
          <div className="d-flex flex-wrap align-items-center gap-2">
            <button type="submit" className="btn-brand" disabled={loading}>
              <Funnel size={16} weight="bold" aria-hidden="true" />
              <span>{loading ? 'Searching…' : 'Search jobs'}</span>
            </button>
            <button type="button" className="btn-ghost" disabled={loading} onClick={handleReset}>
              Reset filters
            </button>
            <span className="text-secondary small ms-2 fw-semibold">
              {loading ? 'Loading…' : `${listings.length} job${listings.length === 1 ? '' : 's'} found`}
            </span>
          </div>

          <div className="view-toggle" role="group" aria-label="Result view mode">
            <button
              type="button"
              className={viewMode === 'cards' ? 'active' : ''}
              onClick={() => setViewMode('cards')}
            >
              <SquaresFour size={15} aria-hidden="true" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              className={viewMode === 'table' ? 'active' : ''}
              onClick={() => setViewMode('table')}
            >
              <TableIcon size={15} aria-hidden="true" />
              <span>Table</span>
            </button>
          </div>
        </div>
      </form>

      {loading ? (
        <div className="surface-card text-center py-5 text-secondary">
          Loading job postings from database…
        </div>
      ) : listings.length === 0 ? (
        <div className="surface-card text-center py-5">
          <p className="fw-semibold mb-1">No job postings match your current filters</p>
          <p className="text-secondary small mb-3">Try clearing keywords or resetting filters.</p>
          <button type="button" className="btn-ghost" onClick={handleReset}>Reset all filters</button>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="job-cards-grid">
          {listings.map((job) => (
            <article key={job.job_posting_id} className="job-card">
              <div className="job-card-header">
                <div>
                  <h2 className="job-card-title">{job.title}</h2>
                  <div className="job-card-company">
                    <Buildings size={15} aria-hidden="true" />
                    <span>{job.company_name}</span>
                    <span>·</span>
                    <span>{job.category_name}</span>
                  </div>
                </div>
                <span className={`badge-pill ${job.job_status === 'open' ? 'badge-open' : 'badge-closed'}`}>
                  {job.job_status}
                </span>
              </div>

              <div className="job-salary-tag">
                <CurrencyDollar size={16} className="me-1" aria-hidden="true" />
                {salaryRange(job)}
              </div>

              <div className="job-card-meta">
                <span className="job-meta-item">
                  <Calendar size={15} aria-hidden="true" />
                  <span>Posted {displayDate(job.posted_date)}</span>
                </span>
                <span className="job-meta-item">
                  <Calendar size={15} aria-hidden="true" />
                  <span>Deadline {displayDate(job.application_deadline)}</span>
                </span>
                <span className="job-meta-item">
                  <Users size={15} aria-hidden="true" />
                  <span>{job.application_count} applicant{job.application_count === 1 ? '' : 's'}</span>
                </span>
              </div>

              {job.can_manage && (
                <div>
                  <span className="badge-pill badge-owner">Your company campaign</span>
                </div>
              )}

              <div className="job-card-footer">
                <button
                  type="button"
                  className="btn-ghost btn-sm-inline"
                  onClick={() => openDetail(job.job_posting_id)}
                >
                  <Eye size={15} aria-hidden="true" />
                  <span>Details</span>
                </button>

                <div className="d-flex flex-wrap gap-2">
                  {(job.can_manage || user.role === 'administrator') && (
                    <button
                      type="button"
                      className="btn-ghost btn-sm-inline"
                      onClick={() => setReviewingJob(job)}
                    >
                      <Users size={15} aria-hidden="true" />
                      <span>Applications ({job.application_count})</span>
                    </button>
                  )}

                  {job.can_manage && (
                    <Link
                      to={`/employer/postings/${job.job_posting_id}/edit`}
                      className="btn-ghost btn-sm-inline"
                    >
                      <PencilSimple size={15} aria-hidden="true" />
                      <span>Edit</span>
                    </Link>
                  )}

                  {job.can_toggle_status && (
                    <button
                      type="button"
                      className="btn-ghost btn-sm-inline"
                      disabled={busyId === job.job_posting_id}
                      onClick={() => handleToggleStatus(job)}
                    >
                      {job.job_status === 'open' ? (
                        <>
                          <Prohibit size={15} aria-hidden="true" />
                          <span>Close</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle size={15} aria-hidden="true" />
                          <span>Reopen</span>
                        </>
                      )}
                    </button>
                  )}

                  {job.can_manage && (
                    <button
                      type="button"
                      className="btn-danger-outline btn-sm-inline"
                      disabled={busyId === job.job_posting_id}
                      onClick={() => setPendingDelete(job)}
                    >
                      <Trash size={15} aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Job Title</th>
                <th>Company</th>
                <th>Specialisation</th>
                <th>Status</th>
                <th>Salary Range</th>
                <th>Posted</th>
                <th>Deadline</th>
                <th>Apps</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {listings.map((job) => (
                <tr key={job.job_posting_id}>
                  <td className="numeric-cell">{job.job_posting_id}</td>
                  <td>
                    <div className="fw-semibold">{job.title}</div>
                    {job.can_manage && <span className="badge-pill badge-owner mt-1">Owned</span>}
                  </td>
                  <td>{job.company_name}</td>
                  <td>{job.category_name}</td>
                  <td>
                    <span className={`badge-pill ${job.job_status === 'open' ? 'badge-open' : 'badge-closed'}`}>
                      {job.job_status}
                    </span>
                  </td>
                  <td>{salaryRange(job)}</td>
                  <td>{displayDate(job.posted_date)}</td>
                  <td>{displayDate(job.application_deadline)}</td>
                  <td className="numeric-cell">{job.application_count}</td>
                  <td>
                    <div className="d-flex flex-wrap gap-1">
                      <button
                        type="button"
                        className="btn-ghost btn-sm-inline"
                        onClick={() => openDetail(job.job_posting_id)}
                      >
                        View
                      </button>
                      {(job.can_manage || user.role === 'administrator') && (
                        <button
                          type="button"
                          className="btn-ghost btn-sm-inline"
                          onClick={() => setReviewingJob(job)}
                        >
                          Applications ({job.application_count})
                        </button>
                      )}
                      {job.can_manage && (
                        <Link
                          to={`/employer/postings/${job.job_posting_id}/edit`}
                          className="btn-ghost btn-sm-inline"
                        >
                          Edit
                        </Link>
                      )}
                      {job.can_toggle_status && (
                        <button
                          type="button"
                          className="btn-ghost btn-sm-inline"
                          disabled={busyId === job.job_posting_id}
                          onClick={() => handleToggleStatus(job)}
                        >
                          {job.job_status === 'open' ? 'Close' : 'Reopen'}
                        </button>
                      )}
                      {job.can_manage && (
                        <button
                          type="button"
                          className="btn-danger-outline btn-sm-inline"
                          disabled={busyId === job.job_posting_id}
                          onClick={() => setPendingDelete(job)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <JobDetailModal
        job={selectedJob}
        loading={detailLoading}
        onClose={() => setSelectedJob(null)}
      />

      <JobApplicationsModal
        job={reviewingJob}
        onClose={() => setReviewingJob(null)}
      />

      {pendingDelete && (
        <div className="modal-backdrop-custom" role="dialog" aria-modal="true" aria-labelledby="delete-job-title">
          <div className="modal-panel-custom modal-panel-sm">
            <h2 id="delete-job-title" className="h5 mb-2">
              Delete posting #{pendingDelete.job_posting_id}?
            </h2>
            <p className="fw-semibold mb-1">{pendingDelete.title}</p>
            <p className="text-secondary small mb-4">
              {pendingDelete.application_count > 0
                ? `This posting has ${pendingDelete.application_count} application(s). MySQL stored procedure sp_delete_job_posting will block deletion to preserve recruitment history.`
                : 'This action permanently deletes the posting.'}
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
