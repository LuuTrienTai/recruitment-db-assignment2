import { useEffect, useRef, useState } from 'react';
import { JobPostings } from '../api/jobPostings.js';
import JobPostingForm, { formToPayload, jobToForm, newJob, validateJobForm } from '../components/JobPostingForm.jsx';

const DEFAULT_FILTERS = {
  keyword: '', company_id: '', category_id: '', job_status: '', sort_by: '',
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
  if (!minimum && !maximum) return 'Not specified';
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

export default function JobPostingsPage() {
  const [options, setOptions] = useState(null);
  const [posting, setPosting] = useState(null);
  const [form, setForm] = useState(newJob);
  const [lookupId, setLookupId] = useState('');
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(true);
  const [listings, setListings] = useState([]);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [listBusy, setListBusy] = useState(true);
  const [listError, setListError] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const deleteDialog = useRef(null);
  const feedback = useRef(null);
  const editor = useRef(null);

  async function run(action) {
    setBusy(true);
    setNotice(null);
    try {
      await action();
    } catch (error) {
      setNotice({ type: 'danger', message: error.message });
    } finally {
      setBusy(false);
    }
  }

  async function refreshListings(nextFilters = filters) {
    setListBusy(true);
    setListError('');
    try {
      const rows = await JobPostings.search(nextFilters);
      setListings(rows);
    } catch (error) {
      setListError(error.message);
      setListings([]);
    } finally {
      setListBusy(false);
    }
  }

  function loadOptions() {
    return run(async () => {
      const result = await JobPostings.options();
      setOptions(result);
      setForm(newJob(result.today));
    });
  }

  useEffect(() => {
    loadOptions();
    refreshListings(DEFAULT_FILTERS);
  }, []);

  useEffect(() => {
    if (notice) feedback.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [notice]);

  function clearPosting() {
    setPosting(null);
    setLookupId('');
    setForm(newJob(options.today));
  }

  function displayPosting(job) {
    setPosting(job);
    setLookupId(String(job.job_posting_id));
    setForm(jobToForm(job));
  }

  function loadPosting(event) {
    event.preventDefault();
    run(async () => displayPosting(await JobPostings.get(lookupId)));
  }

  function changeField(name, value) {
    setForm((current) => ({
      ...current,
      ...(name === 'company_id' ? { campaign_id: '' } : {}),
      [name]: value,
    }));
  }

  function savePosting(event) {
    event.preventDefault();
    const error = validateJobForm(form, options.today, !posting);
    if (error) {
      setNotice({ type: 'danger', message: error });
      return;
    }

    run(async () => {
      const data = formToPayload(form);
      const wasEditing = Boolean(posting);
      const job = wasEditing
        ? await JobPostings.update(posting.job_posting_id, data)
        : await JobPostings.create(data);
      displayPosting(job);
      await refreshListings();
      setNotice({
        type: 'success',
        message: `Posting #${job.job_posting_id} ${wasEditing ? 'updated' : 'created'}.`,
      });
    });
  }

  function requestDelete(job) {
    setPendingDelete(job);
    deleteDialog.current?.showModal();
  }

  function deletePosting() {
    const target = pendingDelete;
    if (!target) return;
    deleteDialog.current?.close();
    run(async () => {
      await JobPostings.remove(target.job_posting_id);
      if (posting?.job_posting_id === target.job_posting_id) clearPosting();
      await refreshListings();
      setNotice({ type: 'success', message: `Posting #${target.job_posting_id} deleted.` });
      setPendingDelete(null);
    });
  }

  function editFromList(job) {
    run(async () => {
      const fullPosting = await JobPostings.get(job.job_posting_id);
      displayPosting(fullPosting);
      editor.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
  }

  function updateFilter(name, value) {
    setFilters((current) => ({ ...current, [name]: value }));
  }

  function submitSearch(event) {
    event.preventDefault();
    refreshListings(filters);
  }

  function resetSearch() {
    setFilters(DEFAULT_FILTERS);
    refreshListings(DEFAULT_FILTERS);
  }

  return (
    <>
      <header className="site-header">
        <div className="page-width"><span className="brand">Recruitment</span></div>
      </header>
      <main className="page-width page-content">
        <div className="page-title">
          <div>
            <h1>Job postings</h1>
            <p className="page-subtitle">Search, review and manage recruitment postings.</p>
          </div>
          <button className="btn btn-success" disabled={!options || busy} onClick={() => {
            clearPosting();
            setNotice(null);
            editor.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
          }}>New posting</button>
        </div>

        <section className="panel list-panel" aria-labelledby="list-heading">
          <div className="list-heading">
            <div>
              <h2 id="list-heading">Posting list</h2>
              <p className="list-caption">Results are retrieved from the M2 stored procedure.</p>
            </div>
            <span className="result-count">{listBusy ? 'Loading…' : `${listings.length} result${listings.length === 1 ? '' : 's'}`}</span>
          </div>

          <form className="search-form" onSubmit={submitSearch}>
            <div className="search-grid">
              <div className="search-field search-keyword">
                <label className="form-label" htmlFor="filter-keyword">Keyword</label>
                <input id="filter-keyword" className="form-control" type="search" maxLength="255"
                  placeholder="Search job title…" value={filters.keyword}
                  onChange={(event) => updateFilter('keyword', event.target.value)} />
              </div>
              <div className="search-field">
                <label className="form-label" htmlFor="filter-company">Company</label>
                <select id="filter-company" className="form-select" value={filters.company_id}
                  onChange={(event) => updateFilter('company_id', event.target.value)}>
                  <option value="">All companies</option>
                  {options?.companies.map((company) => <option key={company.company_id} value={company.company_id}>{company.name}</option>)}
                </select>
              </div>
              <div className="search-field">
                <label className="form-label" htmlFor="filter-category">Specialisation</label>
                <select id="filter-category" className="form-select" value={filters.category_id}
                  onChange={(event) => updateFilter('category_id', event.target.value)}>
                  <option value="">All specialisations</option>
                  {options?.categories.map((category) => <option key={category.category_id} value={category.category_id}>{category.name}</option>)}
                </select>
              </div>
              <div className="search-field">
                <label className="form-label" htmlFor="filter-status">Status</label>
                <select id="filter-status" className="form-select" value={filters.job_status}
                  onChange={(event) => updateFilter('job_status', event.target.value)}>
                  <option value="">All statuses</option>
                  <option value="open">Open</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
              <div className="search-field">
                <label className="form-label" htmlFor="filter-sort">Sort by</label>
                <select id="filter-sort" className="form-select" value={filters.sort_by}
                  onChange={(event) => updateFilter('sort_by', event.target.value)}>
                  {SORT_OPTIONS.map((item) => <option key={item.value || 'default'} value={item.value}>{item.label}</option>)}
                </select>
              </div>
            </div>
            <div className="search-actions">
              <button className="btn btn-success" type="submit" disabled={listBusy}>Search postings</button>
              <button className="btn btn-outline-secondary" type="button" onClick={resetSearch} disabled={listBusy}>Reset filters</button>
            </div>
          </form>

          {listError && <div className="alert alert-danger list-feedback" role="alert">{listError}</div>}
          <div className="table-wrap">
            <table className="posting-table">
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">Job title</th>
                  <th scope="col">Company</th>
                  <th scope="col">Specialisation</th>
                  <th scope="col">Status</th>
                  <th scope="col">Salary range</th>
                  <th scope="col">Posted date</th>
                  <th scope="col">Deadline</th>
                  <th scope="col">Applications</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {listBusy ? (
                  <tr><td className="table-message" colSpan="10">Loading job postings…</td></tr>
                ) : listings.length === 0 ? (
                  <tr><td className="table-message" colSpan="10">No job postings match the selected filters.</td></tr>
                ) : listings.map((job) => (
                  <tr key={job.job_posting_id}>
                    <td className="id-cell">{job.job_posting_id}</td>
                    <td className="title-cell">{job.title}</td>
                    <td>{job.company_name}</td>
                    <td>{job.category_name}</td>
                    <td><span className={`status status-${job.job_status}`}>{job.job_status}</span></td>
                    <td className="salary-cell">{salaryRange(job)}</td>
                    <td>{displayDate(job.posted_date)}</td>
                    <td>{displayDate(job.application_deadline)}</td>
                    <td className="number-cell">{job.application_count}</td>
                    <td>
                      <div className="row-actions">
                        <button className="btn btn-sm btn-outline-success" type="button" disabled={busy}
                          onClick={() => editFromList(job)}>Edit</button>
                        <button className="btn btn-sm btn-outline-danger" type="button" disabled={busy}
                          onClick={() => requestDelete(job)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="workspace">
          <aside className="workspace-sidebar">
            <section className="panel lookup-panel" aria-labelledby="lookup-heading">
              <h2 id="lookup-heading">Find a posting</h2>
              <form onSubmit={loadPosting}>
                <label className="form-label" htmlFor="lookup-id">Posting ID</label>
                <div className="lookup-controls">
                  <input id="lookup-id" className="form-control" type="number" min="1" max="4294967295"
                    step="1" placeholder="e.g. 701" value={lookupId} required disabled={!options || busy}
                    onChange={(event) => setLookupId(event.target.value)} />
                  <button className="btn btn-outline-success" disabled={!options || busy}>Load</button>
                </div>
              </form>
            </section>
            {posting && (
              <section className="panel summary-panel" aria-labelledby="summary-heading">
                <h2 id="summary-heading">Posting #{posting.job_posting_id}</h2>
                <dl>
                  <div><dt>Status</dt><dd><span className={`status status-${posting.job_status}`}>{posting.job_status}</span></dd></div>
                  <div><dt>Applications</dt><dd>{posting.application_count}</dd></div>
                  <div><dt>Deadline</dt><dd>{displayDate(posting.application_deadline)}</dd></div>
                </dl>
              </section>
            )}
          </aside>

          <section ref={editor} className="panel editor" aria-labelledby="editor-heading">
            <div className="editor-heading">
              <h2 id="editor-heading">{posting ? `Edit posting #${posting.job_posting_id}` : 'Create a posting'}</h2>
            </div>
            {notice && (
              <div ref={feedback} className={`alert alert-${notice.type} feedback`} role={notice.type === 'danger' ? 'alert' : 'status'}>
                {notice.message}
              </div>
            )}
            {options ? (
              <JobPostingForm form={form} options={options} busy={busy} editing={Boolean(posting)}
                onChange={changeField} onSave={savePosting} onDelete={() => requestDelete(posting)} />
            ) : (
              <div className="feedback">
                {busy ? <p role="status">Loading form options…</p> :
                  <button className="btn btn-outline-success" onClick={loadOptions}>Retry connection</button>}
              </div>
            )}
          </section>
        </div>
      </main>

      <dialog ref={deleteDialog} aria-labelledby="delete-heading" className="delete-dialog">
        <h2 id="delete-heading">Delete posting #{pendingDelete?.job_posting_id}?</h2>
        <p>{pendingDelete?.title}</p>
        <p className="text-secondary">
          {pendingDelete?.application_count > 0
            ? `This posting has ${pendingDelete.application_count} application(s). The database will prevent deletion to preserve recruitment history.`
            : 'This action cannot be undone.'}
        </p>
        <div className="dialog-actions">
          <button className="btn btn-light" type="button" autoFocus onClick={() => {
            deleteDialog.current?.close();
            setPendingDelete(null);
          }}>Cancel</button>
          <button type="button" className="btn btn-danger" onClick={deletePosting}>Delete posting</button>
        </div>
      </dialog>
    </>
  );
}
