import { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle,
  ClipboardText,
  MapPin,
  Prohibit,
  Users,
  X,
} from '@phosphor-icons/react';
import { JobPostings } from '../api/jobPostings.js';

const APPLICATION_STATUSES = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'viewed', label: 'Viewed' },
  { value: 'interviewing', label: 'Interviewing' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'rejected', label: 'Rejected' },
];

const STATUS_CHIP_CLASS = {
  submitted: '',
  viewed: 'status-chip-viewed',
  interviewing: 'status-chip-interviewing',
  accepted: 'status-chip-accepted',
  rejected: 'status-chip-rejected',
};

function displayDateTime(value) {
  if (!value) return '—';
  const normalized = String(value).replace(' ', 'T');
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

function labelize(value) {
  return String(value || '').replaceAll('_', ' ');
}

export default function JobApplicationsModal({ job, onClose }) {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyAppId, setBusyAppId] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!job?.job_posting_id) {
      setApplications([]);
      setNotice(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setNotice(null);

    JobPostings.listApplications(job.job_posting_id)
      .then((rows) => {
        if (!cancelled) {
          setApplications(rows);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setApplications([]);
          setNotice({ type: 'danger', message: error.message });
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [job?.job_posting_id]);

  useEffect(() => {
    if (!job) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [job, onClose]);

  if (!job) return null;

  async function updateStatus(app, nextStatus) {
    if (app.application_status === nextStatus) return;
    setBusyAppId(app.application_id);
    setNotice(null);
    try {
      const updated = await JobPostings.changeApplicationStatus(
        job.job_posting_id,
        app.application_id,
        nextStatus,
      );
      setApplications((prev) =>
        prev.map((item) =>
          item.application_id === app.application_id ? updated : item,
        ),
      );
      setNotice({
        type: 'success',
        message: `Application #${app.application_id} (${app.contact_name}) status set to ${nextStatus}.`,
      });
    } catch (error) {
      setNotice({ type: 'danger', message: error.message });
    } finally {
      setBusyAppId(null);
    }
  }

  const stageCounts = APPLICATION_STATUSES.reduce((acc, item) => {
    acc[item.value] = applications.filter((a) => a.application_status === item.value).length;
    return acc;
  }, {});

  return (
    <div
      className="modal-backdrop-custom"
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-apps-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-panel-custom modal-panel-lg">
        <div className="d-flex align-items-start justify-content-between gap-3 mb-3">
          <div>
            <span className="page-eyebrow">
              <Users size={14} weight="bold" aria-hidden="true" />
              <span>Candidate Applications · Posting #{job.job_posting_id}</span>
            </span>
            <h2 id="job-apps-title" className="h4 mb-1">
              {job.title}
            </h2>
            <p className="text-secondary small mb-2">
              {job.company_name ? `${job.company_name} · ` : ''}
              Review applicants and update their status to <code>accepted</code>,{' '}
              <code>rejected</code>, or an active stage.
            </p>
            <div className="status-chip-group">
              <span className="status-chip">Total: {applications.length}</span>
              <span className="status-chip">Sub: {stageCounts.submitted}</span>
              <span className="status-chip status-chip-viewed">View: {stageCounts.viewed}</span>
              <span className="status-chip status-chip-interviewing">Int: {stageCounts.interviewing}</span>
              <span className="status-chip status-chip-accepted">Acc: {stageCounts.accepted}</span>
              <span className="status-chip status-chip-rejected">Rej: {stageCounts.rejected}</span>
            </div>
          </div>
          <button
            type="button"
            className="btn-ghost btn-sm-inline"
            aria-label="Close candidate applications"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {notice && (
          <div
            className={`alert alert-${notice.type} d-flex align-items-center justify-content-between py-2 px-3 mb-3`}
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

        {loading ? (
          <div className="surface-card text-center py-4 text-secondary">
            Loading candidate applications…
          </div>
        ) : applications.length === 0 ? (
          <div className="surface-card text-center py-4 text-secondary">
            No candidates have applied to this job posting yet.
          </div>
        ) : (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>App ID</th>
                  <th>Candidate</th>
                  <th>CV &amp; Submission</th>
                  <th>Current Status</th>
                  <th>Decision / Stage</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((app) => {
                  const isBusy = busyAppId === app.application_id;
                  const chipClass = STATUS_CHIP_CLASS[app.application_status] || '';
                  return (
                    <tr key={app.application_id}>
                      <td className="numeric-cell">#{app.application_id}</td>
                      <td>
                        <div className="fw-semibold">{app.contact_name}</div>
                        <div className="text-secondary small">{app.email}</div>
                        <div className="text-secondary small">
                          {app.phone_number} · <span className="text-capitalize">{labelize(app.experience_level)}</span>
                        </div>
                      </td>
                      <td>
                        <div className="job-meta-item small fw-semibold">
                          <ClipboardText size={14} aria-hidden="true" />
                          <span>{app.cv_name}</span>
                        </div>
                        <div className="job-meta-item text-secondary small">
                          <MapPin size={14} aria-hidden="true" />
                          <span>{app.work_location}</span>
                        </div>
                        <div className="job-meta-item text-secondary small">
                          <Calendar size={14} aria-hidden="true" />
                          <span>{displayDateTime(app.submission_time)}</span>
                        </div>
                      </td>
                      <td>
                        <span className={`status-chip ${chipClass}`}>
                          {app.application_status}
                        </span>
                      </td>
                      <td>
                        <div className="d-flex flex-wrap align-items-center gap-1">
                          <button
                            type="button"
                            className="btn-accept-outline btn-sm-inline"
                            disabled={isBusy || app.application_status === 'accepted'}
                            onClick={() => updateStatus(app, 'accepted')}
                          >
                            <CheckCircle size={14} aria-hidden="true" />
                            <span>Accept</span>
                          </button>
                          <button
                            type="button"
                            className="btn-danger-outline btn-sm-inline"
                            disabled={isBusy || app.application_status === 'rejected'}
                            onClick={() => updateStatus(app, 'rejected')}
                          >
                            <Prohibit size={14} aria-hidden="true" />
                            <span>Reject</span>
                          </button>
                          <select
                            aria-label={`Stage for application ${app.application_id}`}
                            className="form-select form-select-sm"
                            style={{ width: 'auto', minWidth: 132 }}
                            disabled={isBusy}
                            value={app.application_status}
                            onChange={(event) => updateStatus(app, event.target.value)}
                          >
                            {APPLICATION_STATUSES.map((statusOption) => (
                              <option key={statusOption.value} value={statusOption.value}>
                                {statusOption.label}
                              </option>
                            ))}
                          </select>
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
    </div>
  );
}
