import { useEffect, useState } from 'react';
import {
  Briefcase,
  ChartBar,
  CheckCircle,
  TrendUp,
  Users,
  Wallet,
} from '@phosphor-icons/react';
import { AnalyticsApi } from '../api/analytics.js';
import { useAuth } from '../context/AuthContext.jsx';

function formatMoney(value) {
  if (value === null || value === undefined || value === '') return null;
  return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(Number(value))} VND`;
}

function displayDate(value) {
  if (!value) return '—';
  const [year, month, day] = String(value).slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return String(value);
  return new Intl.DateTimeFormat('en-GB').format(new Date(year, month - 1, day));
}

export default function AnalyticsPage() {
  const { user } = useAuth();
  const isCandidate = user.role === 'candidate';
  const isEmployer = user.role === 'employer';
  const isAdmin = user.role === 'administrator';

  const availableTabs = [
    ...(!isCandidate ? [{ id: 'report', label: 'Application Report (2.3)', icon: ChartBar }] : []),
    ...(!isCandidate ? [{ id: 'budget', label: 'Recruitment Budget (2.4)', icon: Wallet }] : []),
    ...(!isEmployer ? [{ id: 'acceptance', label: 'Candidate Acceptance Rate (2.4)', icon: TrendUp }] : []),
  ];

  const [activeTab, setActiveTab] = useState(() => availableTabs[0]?.id || 'acceptance');
  const [options, setOptions] = useState({ companies: [], employers: [], candidates: [] });
  const [error, setError] = useState('');

  // Tab 1: Application Report state (sp_report_job_applications)
  const [reportFilters, setReportFilters] = useState({
    from_date: '',
    to_date: '',
    company_id: '',
    min_applications: '0',
  });
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);

  // Tab 2: Employer Budget state (fn_employer_recruitment_budget)
  const [budgetFilters, setBudgetFilters] = useState({
    employer_id: '',
    from_date: '',
    to_date: '',
  });
  const [budgetData, setBudgetData] = useState(null);
  const [budgetLoading, setBudgetLoading] = useState(false);

  // Tab 3: Candidate Acceptance state (fn_candidate_acceptance_rate)
  const [acceptFilters, setAcceptFilters] = useState({
    candidate_id: '',
    from_date: '',
    to_date: '',
  });
  const [acceptData, setAcceptData] = useState(null);
  const [acceptLoading, setAcceptLoading] = useState(false);

  useEffect(() => {
    AnalyticsApi.options()
      .then((opts) => {
        setOptions(opts);
        if (opts.employers?.length && !budgetFilters.employer_id) {
          setBudgetFilters((prev) => ({ ...prev, employer_id: String(opts.employers[0].employer_id) }));
        }
        if (opts.candidates?.length && !acceptFilters.candidate_id) {
          setAcceptFilters((prev) => ({ ...prev, candidate_id: String(opts.candidates[0].candidate_id) }));
        }
      })
      .catch((err) => setError(err.message));
  }, []);

  async function runReport(next = reportFilters) {
    setReportLoading(true);
    setError('');
    try {
      const data = await AnalyticsApi.applicationReport(next);
      setReportData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setReportLoading(false);
    }
  }

  async function runBudget(next = budgetFilters) {
    setBudgetLoading(true);
    setError('');
    try {
      const data = await AnalyticsApi.employerBudget(next);
      setBudgetData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBudgetLoading(false);
    }
  }

  async function runAcceptance(next = acceptFilters) {
    setAcceptLoading(true);
    setError('');
    try {
      const data = await AnalyticsApi.candidateAcceptance(next);
      setAcceptData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setAcceptLoading(false);
    }
  }

  useEffect(() => {
    if (activeTab === 'report' && !reportData) runReport();
    if (activeTab === 'budget' && !budgetData) runBudget();
    if (activeTab === 'acceptance' && !acceptData) runAcceptance();
  }, [activeTab]);

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">
            <ChartBar size={14} weight="bold" aria-hidden="true" />
            <span>Section 3.3 · Stored Procedure &amp; Function Insights</span>
          </div>
          <h1 className="page-heading">
            {isCandidate
              ? 'My Application Insights'
              : isEmployer
                ? `Hiring Analytics · ${user.company_name}`
                : 'Platform Recruitment Analytics'}
          </h1>
          <p className="page-subtitle">
            {isCandidate && 'Track your personal application acceptance rate computed by fn_candidate_acceptance_rate.'}
            {isEmployer && 'Analyze your company application funnel (sp_report_job_applications) and declared recruitment budget (fn_employer_recruitment_budget).'}
            {isAdmin && 'Full platform view across sp_report_job_applications, fn_employer_recruitment_budget, and fn_candidate_acceptance_rate.'}
          </p>
        </div>
      </div>

      <div className="tab-bar" role="tablist" aria-label="Analytics sections">
        {availableTabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            className={`tab-btn${activeTab === id ? ' active' : ''}`}
            onClick={() => {
              setError('');
              setActiveTab(id);
            }}
          >
            <Icon size={17} weight="bold" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {error && (
        <div className="alert alert-danger py-2 px-3" role="alert">
          {error}
        </div>
      )}

      {activeTab === 'report' && !isCandidate && (
        <div>
          <form
            className="filter-bar"
            onSubmit={(e) => {
              e.preventDefault();
              runReport();
            }}
          >
            <div className="row g-3 align-items-end">
              <div className="col-sm-6 col-md-3">
                <label htmlFor="rep-from" className="form-label">From submission date</label>
                <input
                  id="rep-from"
                  type="date"
                  className="form-control"
                  value={reportFilters.from_date}
                  onChange={(e) => setReportFilters((f) => ({ ...f, from_date: e.target.value }))}
                />
              </div>
              <div className="col-sm-6 col-md-3">
                <label htmlFor="rep-to" className="form-label">To submission date</label>
                <input
                  id="rep-to"
                  type="date"
                  className="form-control"
                  value={reportFilters.to_date}
                  onChange={(e) => setReportFilters((f) => ({ ...f, to_date: e.target.value }))}
                />
              </div>
              {isAdmin && (
                <div className="col-sm-6 col-md-3">
                  <label htmlFor="rep-company" className="form-label">Company (WHERE)</label>
                  <select
                    id="rep-company"
                    className="form-select"
                    value={reportFilters.company_id}
                    onChange={(e) => setReportFilters((f) => ({ ...f, company_id: e.target.value }))}
                  >
                    <option value="">All companies</option>
                    {options.companies.map((c) => (
                      <option key={c.company_id} value={c.company_id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="col-sm-6 col-md-2">
                <label htmlFor="rep-min" className="form-label">Min apps (HAVING)</label>
                <input
                  id="rep-min"
                  type="number"
                  min="0"
                  required
                  className="form-control"
                  value={reportFilters.min_applications}
                  onChange={(e) => setReportFilters((f) => ({ ...f, min_applications: e.target.value }))}
                />
              </div>
              <div className="col-auto d-flex gap-2">
                <button type="submit" className="btn-brand" disabled={reportLoading}>
                  {reportLoading ? 'Running…' : 'Run Report'}
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    const reset = { from_date: '', to_date: '', company_id: '', min_applications: '0' };
                    setReportFilters(reset);
                    runReport(reset);
                  }}
                >
                  Reset
                </button>
              </div>
            </div>
          </form>

          {reportData && (
            <>
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div>
                    <div className="kpi-label">Postings Matched</div>
                    <div className="kpi-value">{reportData.summary.total_postings}</div>
                  </div>
                  <span className="kpi-icon kpi-icon-blue" aria-hidden="true"><Briefcase size={20} weight="bold" /></span>
                </div>
                <div className="kpi-card">
                  <div>
                    <div className="kpi-label">Total Applications</div>
                    <div className="kpi-value">{reportData.summary.total_applications}</div>
                  </div>
                  <span className="kpi-icon kpi-icon-purple" aria-hidden="true"><Users size={20} weight="bold" /></span>
                </div>
                <div className="kpi-card">
                  <div>
                    <div className="kpi-label">Interviewing</div>
                    <div className="kpi-value">{reportData.summary.interviewing}</div>
                  </div>
                  <span className="kpi-icon kpi-icon-amber" aria-hidden="true"><TrendUp size={20} weight="bold" /></span>
                </div>
                <div className="kpi-card">
                  <div>
                    <div className="kpi-label">Accepted</div>
                    <div className="kpi-value">{reportData.summary.accepted}</div>
                  </div>
                  <span className="kpi-icon kpi-icon-green" aria-hidden="true"><CheckCircle size={20} weight="bold" /></span>
                </div>
              </div>

              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Job Title</th>
                      <th>Company</th>
                      <th>Status</th>
                      <th>Total Apps</th>
                      <th>Stage Breakdown</th>
                      <th>Last Submission</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.rows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-4 text-secondary">
                          No job postings match the HAVING / WHERE thresholds.
                        </td>
                      </tr>
                    ) : (
                      reportData.rows.map((row) => (
                        <tr key={row.job_posting_id}>
                          <td className="numeric-cell">{row.job_posting_id}</td>
                          <td className="fw-semibold">{row.title}</td>
                          <td>{row.company_name}</td>
                          <td>
                            <span className={`badge-pill ${row.job_status === 'open' ? 'badge-open' : 'badge-closed'}`}>
                              {row.job_status}
                            </span>
                          </td>
                          <td className="numeric-cell">{row.total_applications}</td>
                          <td>
                            <div className="status-chip-group">
                              <span className="status-chip">Sub: {row.submitted_count}</span>
                              <span className="status-chip">View: {row.viewed_count}</span>
                              <span className="status-chip status-chip-interviewing">Int: {row.interviewing_count}</span>
                              <span className="status-chip status-chip-accepted">Acc: {row.accepted_count}</span>
                              <span className="status-chip status-chip-rejected">Rej: {row.rejected_count}</span>
                            </div>
                          </td>
                          <td>{row.last_submission ? displayDate(row.last_submission) : '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'budget' && !isCandidate && (
        <div>
          <form
            className="filter-bar"
            onSubmit={(e) => {
              e.preventDefault();
              runBudget();
            }}
          >
            <div className="row g-3 align-items-end">
              {isAdmin && (
                <div className="col-md-4">
                  <label htmlFor="bud-emp" className="form-label">Employer</label>
                  <select
                    id="bud-emp"
                    className="form-select"
                    value={budgetFilters.employer_id}
                    onChange={(e) => setBudgetFilters((f) => ({ ...f, employer_id: e.target.value }))}
                  >
                    {options.employers.map((emp) => (
                      <option key={emp.employer_id} value={emp.employer_id}>
                        {emp.full_name} — {emp.company_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="col-sm-6 col-md-3">
                <label htmlFor="bud-from" className="form-label">Declared from</label>
                <input
                  id="bud-from"
                  type="date"
                  className="form-control"
                  value={budgetFilters.from_date}
                  onChange={(e) => setBudgetFilters((f) => ({ ...f, from_date: e.target.value }))}
                />
              </div>
              <div className="col-sm-6 col-md-3">
                <label htmlFor="bud-to" className="form-label">Declared to</label>
                <input
                  id="bud-to"
                  type="date"
                  className="form-control"
                  value={budgetFilters.to_date}
                  onChange={(e) => setBudgetFilters((f) => ({ ...f, to_date: e.target.value }))}
                />
              </div>
              <div className="col-auto">
                <button type="submit" className="btn-brand" disabled={budgetLoading}>
                  {budgetLoading ? 'Calculating…' : 'Calculate Budget'}
                </button>
              </div>
            </div>
          </form>

          {budgetData && (
            <>
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div>
                    <div className="kpi-label">Total Declared Budget (fn_employer_recruitment_budget)</div>
                    <div className="kpi-value">
                      {budgetData.total_budget === null
                        ? 'Undetermined (NULL)'
                        : formatMoney(budgetData.total_budget)}
                    </div>
                    <div className="kpi-hint">
                      {budgetData.total_budget === null
                        ? 'Needs exist in period, but all have NULL budget.'
                        : `Computed via CURSOR + LOOP over ${budgetData.needs.length} recruitment need(s).`}
                    </div>
                  </div>
                  <span className="kpi-icon kpi-icon-green" aria-hidden="true">
                    <Wallet size={22} weight="bold" />
                  </span>
                </div>
              </div>

              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Need ID</th>
                      <th>Declared Date</th>
                      <th>Position</th>
                      <th>Level</th>
                      <th>Headcount</th>
                      <th>Budget</th>
                      <th>Budget Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {budgetData.needs.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-4 text-secondary">
                          No recruitment needs declared by this employer in the selected date range.
                        </td>
                      </tr>
                    ) : (
                      budgetData.needs.map((n) => (
                        <tr key={n.need_id}>
                          <td className="numeric-cell">{n.need_id}</td>
                          <td>{displayDate(n.declared_date)}</td>
                          <td className="fw-semibold">{n.professional_position}</td>
                          <td>{n.job_level}</td>
                          <td className="numeric-cell">{n.number_employee_required}</td>
                          <td className="numeric-cell">
                            {n.budget === null ? 'Not specified' : formatMoney(n.budget)}
                          </td>
                          <td>{n.budget_source || '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'acceptance' && !isEmployer && (
        <div>
          <form
            className="filter-bar"
            onSubmit={(e) => {
              e.preventDefault();
              runAcceptance();
            }}
          >
            <div className="row g-3 align-items-end">
              {isAdmin && (
                <div className="col-md-4">
                  <label htmlFor="acc-cand" className="form-label">Candidate</label>
                  <select
                    id="acc-cand"
                    className="form-select"
                    value={acceptFilters.candidate_id}
                    onChange={(e) => setAcceptFilters((f) => ({ ...f, candidate_id: e.target.value }))}
                  >
                    {options.candidates.map((c) => (
                      <option key={c.candidate_id} value={c.candidate_id}>
                        {c.full_name} ({c.email_address})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="col-sm-6 col-md-3">
                <label htmlFor="acc-from" className="form-label">Submitted from</label>
                <input
                  id="acc-from"
                  type="date"
                  className="form-control"
                  value={acceptFilters.from_date}
                  onChange={(e) => setAcceptFilters((f) => ({ ...f, from_date: e.target.value }))}
                />
              </div>
              <div className="col-sm-6 col-md-3">
                <label htmlFor="acc-to" className="form-label">Submitted to</label>
                <input
                  id="acc-to"
                  type="date"
                  className="form-control"
                  value={acceptFilters.to_date}
                  onChange={(e) => setAcceptFilters((f) => ({ ...f, to_date: e.target.value }))}
                />
              </div>
              <div className="col-auto">
                <button type="submit" className="btn-brand" disabled={acceptLoading}>
                  {acceptLoading ? 'Calculating…' : 'Calculate Rate'}
                </button>
              </div>
            </div>
          </form>

          {acceptData && (
            <>
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="w-100">
                    <div className="kpi-label">Acceptance Rate (fn_candidate_acceptance_rate)</div>
                    <div className="kpi-value">
                      {acceptData.acceptance_rate === null
                        ? 'No applications in period'
                        : `${acceptData.acceptance_rate}%`}
                    </div>
                    {acceptData.acceptance_rate !== null && (
                      <div className="progress-track" aria-hidden="true">
                        <div
                          className="progress-fill"
                          style={{ width: `${Math.min(100, Number(acceptData.acceptance_rate))}%` }}
                        />
                      </div>
                    )}
                    <div className="kpi-hint">
                      Computed via MySQL CURSOR + LOOP over {acceptData.applications.length} application(s).
                    </div>
                  </div>
                  <span className="kpi-icon kpi-icon-blue" aria-hidden="true">
                    <TrendUp size={22} weight="bold" />
                  </span>
                </div>
              </div>

              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>App ID</th>
                      <th>Job Posting</th>
                      <th>Company</th>
                      <th>Location</th>
                      <th>Submitted</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {acceptData.applications.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-4 text-secondary">
                          No applications found for this period.
                        </td>
                      </tr>
                    ) : (
                      acceptData.applications.map((app) => (
                        <tr key={app.application_id}>
                          <td className="numeric-cell">{app.application_id}</td>
                          <td className="fw-semibold">
                            #{app.job_posting_id} · {app.job_title}
                          </td>
                          <td>{app.company_name}</td>
                          <td>{app.work_location}</td>
                          <td>{displayDate(app.submission_time)}</td>
                          <td>
                            <span
                              className={`status-chip ${
                                app.application_status === 'accepted'
                                  ? 'status-chip-accepted'
                                  : app.application_status === 'interviewing'
                                    ? 'status-chip-interviewing'
                                    : app.application_status === 'rejected'
                                      ? 'status-chip-rejected'
                                      : ''
                              }`}
                            >
                              {app.application_status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
