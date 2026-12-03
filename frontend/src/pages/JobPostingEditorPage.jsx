import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ClipboardText } from '@phosphor-icons/react';
import { JobPostings } from '../api/jobPostings.js';
import JobPostingForm, {
  formToPayload,
  jobToForm,
  newJob,
  validateJobForm,
} from '../components/JobPostingForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function JobPostingEditorPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { pathname, state } = useLocation();
  const { user } = useAuth();

  const [options, setOptions] = useState(null);
  const [form, setForm] = useState(() => newJob('', user.company_id));
  const [postingMeta, setPostingMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [ownershipBlocked, setOwnershipBlocked] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotice(null);
    setOwnershipBlocked('');

    async function load() {
      try {
        const opts = await JobPostings.options();
        if (cancelled) return;
        setOptions(opts);

        if (editing) {
          const job = await JobPostings.get(id);
          if (cancelled) return;
          if (!job.can_manage) {
            setOwnershipBlocked(
              `Posting #${job.job_posting_id} belongs to ${job.company_name} (${job.campaign_name}). You can only edit postings created or managed by your account under ${user.company_name}.`
            );
            return;
          }
          setPostingMeta(job);
          setForm(jobToForm(job));
        } else {
          setPostingMeta(null);
          setForm(newJob(opts.today, user.company_id));
        }
      } catch (error) {
        if (!cancelled) setNotice({ type: 'danger', message: error.message });
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id, editing, user.company_id, user.company_name]);

  useEffect(() => {
    const createdPostingId = state?.createdPostingId;
    if (!editing || createdPostingId == null || String(createdPostingId) !== id) return;

    setNotice({
      type: 'success',
      message: `Posting #${createdPostingId} created successfully.`,
    });
    navigate(pathname, { replace: true, state: null });
  }, [editing, id, navigate, pathname, state]);

  function changeField(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handleSave(event) {
    event.preventDefault();
    const error = validateJobForm(form, options.today, !editing, postingMeta?.job_status);
    if (error) {
      setNotice({ type: 'danger', message: error });
      return;
    }

    setBusy(true);
    setNotice(null);
    try {
      const payload = formToPayload({ ...form, company_id: user.company_id });
      const saved = editing
        ? await JobPostings.update(id, payload)
        : await JobPostings.create(payload);
      if (!editing) {
        navigate(`/employer/postings/${saved.job_posting_id}/edit`, {
          replace: true,
          state: { createdPostingId: saved.job_posting_id },
        });
        return;
      }

      setPostingMeta(saved);
      setForm(jobToForm(saved));
      setNotice({
        type: 'success',
        message: `Posting #${saved.job_posting_id} updated successfully.`,
      });
    } catch (err) {
      setNotice({ type: 'danger', message: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    setConfirmDeleteOpen(false);
    setBusy(true);
    setNotice(null);
    try {
      await JobPostings.remove(id);
      navigate('/employer/postings', { replace: true });
    } catch (err) {
      setNotice({ type: 'danger', message: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">
            <ClipboardText size={14} weight="bold" aria-hidden="true" />
            <span>Section 3.1 · {editing ? `Edit Posting #${id}` : 'Create Posting'}</span>
          </div>
          <h1 className="page-heading">
            {editing ? `Edit Job Posting #${id}` : 'Create New Job Posting'}
          </h1>
          <p className="page-subtitle">
            Posting on behalf of <strong>{user.company_name}</strong> using M3 stored procedures.
          </p>
        </div>

        <Link to="/employer/postings" className="btn-ghost">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to My Postings</span>
        </Link>
      </div>

      {notice && (
        <div
          className={`alert alert-${notice.type} py-2 px-3`}
          role={notice.type === 'danger' ? 'alert' : 'status'}
        >
          {notice.message}
        </div>
      )}

      {loading ? (
        <div className="surface-card text-center py-5 text-secondary">Loading form…</div>
      ) : ownershipBlocked ? (
        <div className="surface-card">
          <h2 className="h5 text-danger mb-2">You don’t have permission to edit this posting</h2>
          <p className="text-secondary mb-3">{ownershipBlocked}</p>
          <Link to="/employer/postings" className="btn-brand">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Return to My Postings</span>
          </Link>
        </div>
      ) : options ? (
        <div>
          {editing && postingMeta && (
            <div className="surface-card mb-3 d-flex flex-wrap align-items-center gap-3 small">
              <span>
                <strong>Status:</strong>{' '}
                <span className={`badge-pill ${postingMeta.job_status === 'open' ? 'badge-open' : 'badge-closed'}`}>
                  {postingMeta.job_status}
                </span>
              </span>
              <span><strong>Applications:</strong> {postingMeta.application_count}</span>
              <span><strong>Campaign:</strong> {postingMeta.campaign_name}</span>
            </div>
          )}

          <JobPostingForm
            form={form}
            options={options}
            busy={busy}
            editing={editing}
            lockedCompanyName={user.company_name}
            onChange={changeField}
            onSave={handleSave}
            onDelete={() => setConfirmDeleteOpen(true)}
          />
        </div>
      ) : null}

      {confirmDeleteOpen && (
        <div className="modal-backdrop-custom" role="dialog" aria-modal="true" aria-labelledby="editor-delete-title">
          <div className="modal-panel-custom modal-panel-sm">
            <h2 id="editor-delete-title" className="h5 mb-2">Delete posting #{id}?</h2>
            <p className="text-secondary small mb-4">
              {postingMeta?.application_count > 0
                ? `This posting has ${postingMeta.application_count} application(s). MySQL sp_delete_job_posting will reject deletion to preserve application history.`
                : 'This action permanently deletes this job posting.'}
            </p>
            <div className="d-flex justify-content-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setConfirmDeleteOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={handleDelete}>
                Delete posting
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
