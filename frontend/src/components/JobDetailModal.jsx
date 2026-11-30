import {
  Buildings,
  Calendar,
  Clock,
  CurrencyDollar,
  MapPin,
  Users,
  X,
} from '@phosphor-icons/react';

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

function labelize(value) {
  return String(value || '').replaceAll('_', ' ');
}

export default function JobDetailModal({ job, loading, onClose }) {
  if (!job && !loading) return null;

  return (
    <div
      className="modal-backdrop-custom"
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-detail-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-panel-custom">
        <div className="d-flex align-items-start justify-content-between gap-3 mb-3">
          <div>
            <span className="page-eyebrow">Job Posting #{job?.job_posting_id || '…'}</span>
            <h2 id="job-detail-title" className="h4 mb-1">
              {loading ? 'Loading posting details…' : job.title}
            </h2>
            {job && (
              <div className="d-flex flex-wrap align-items-center gap-2 text-secondary small">
                <span className="job-meta-item">
                  <Buildings size={15} aria-hidden="true" />
                  <strong>{job.company_name}</strong> ({job.company_sector})
                </span>
                <span>·</span>
                <span>{job.category_name}</span>
                <span>·</span>
                <span className={`badge-pill ${job.job_status === 'open' ? 'badge-open' : 'badge-closed'}`}>
                  {job.job_status}
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn-ghost btn-sm-inline"
            aria-label="Close job details"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {loading ? (
          <p className="text-secondary py-4">Retrieving full record from sp_get_job_posting…</p>
        ) : (
          <div className="d-grid gap-3">
            <div className="p-3 rounded border bg-light d-flex flex-wrap gap-3">
              <div className="job-meta-item">
                <CurrencyDollar size={16} aria-hidden="true" />
                <span><strong>Salary:</strong> {salaryRange(job)}</span>
              </div>
              <div className="job-meta-item">
                <Calendar size={16} aria-hidden="true" />
                <span><strong>Deadline:</strong> {displayDate(job.application_deadline)}</span>
              </div>
              <div className="job-meta-item">
                <Clock size={16} aria-hidden="true" />
                <span><strong>Hours:</strong> {job.working_hours}</span>
              </div>
              <div className="job-meta-item">
                <Users size={16} aria-hidden="true" />
                <span><strong>Applications:</strong> {job.application_count}</span>
              </div>
            </div>

            <div className="row g-2 small">
              <div className="col-sm-6">
                <strong>Level:</strong> {job.job_level}
              </div>
              <div className="col-sm-6">
                <strong>Employment Type:</strong> <span className="text-capitalize">{labelize(job.employment_type)}</span>
              </div>
              <div className="col-sm-6">
                <strong>Experience Required:</strong> <span className="text-capitalize">{labelize(job.required_experience)}</span>
              </div>
              <div className="col-sm-6">
                <strong>Saturday Policy:</strong> <span className="text-capitalize">{labelize(job.saturday_work_policy)}</span>
              </div>
              <div className="col-sm-6">
                <strong>Campaign:</strong> {job.campaign_name}
              </div>
              <div className="col-sm-6">
                <strong>Application Method:</strong>{' '}
                {job.application_method === 'external'
                  ? `External (${job.contact_detail || 'see details'})`
                  : 'On-site portal'}
              </div>
            </div>

            {job.work_locations?.length > 0 && (
              <div>
                <h3 className="h6 mb-1">Work Locations</h3>
                <ul className="list-unstyled mb-0 small d-grid gap-1">
                  {job.work_locations.map((loc, idx) => (
                    <li key={idx} className="job-meta-item text-secondary">
                      <MapPin size={15} aria-hidden="true" />
                      <span>{loc.address}, {loc.province_city}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <h3 className="h6 mb-1">Job Description</h3>
              <p className="mb-0 text-secondary">{job.description}</p>
            </div>
            <div>
              <h3 className="h6 mb-1">Key Responsibilities</h3>
              <p className="mb-0 text-secondary">{job.employee_responsibilities}</p>
            </div>
            <div>
              <h3 className="h6 mb-1">Requirements</h3>
              <p className="mb-0 text-secondary">{job.requirements}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
