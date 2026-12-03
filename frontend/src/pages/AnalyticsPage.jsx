import { useEffect, useState } from 'react';
import {
  ArrowCounterClockwise,
  Briefcase,
  Calculator,
  ChartBar,
  CheckCircle,
  Funnel,
  ListChecks,
  TrendUp,
  Users,
  Wallet,
  WarningCircle,
} from '@phosphor-icons/react';
import { AnalyticsApi } from '../api/analytics.js';
import { useAuth } from '../context/AuthContext.jsx';

const STAGES = [
  { key: 'submitted_count', label: 'Submitted', chip: '' },
  { key: 'viewed_count', label: 'Viewed', chip: '' },
  { key: 'interviewing_count', label: 'Interviewing', chip: 'status-chip-interviewing' },
  { key: 'accepted_count', label: 'Accepted', chip: 'status-chip-accepted' },
  { key: 'rejected_count', label: 'Rejected', chip: 'status-chip-rejected' },
];

const STATUS_CHIP = {
  accepted: 'status-chip-accepted',
  interviewing: 'status-chip-interviewing',
  rejected: 'status-chip-rejected',
};

const EMPTY_REPORT_FILTERS = { from_date: '', to_date: '', company_id: '', min_applications: '0' };
const EMPTY_RANGE = { from_date: '', to_date: '' };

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

function share(part, total) {
  if (!total) return 'No applications yet';
  return `${Math.round((part * 100) / total)}% of applications`;
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function periodLabel({ from_date: from, to_date: to }) {
  if (from && to) return `${displayDate(from)} – ${displayDate(to)}`;
  if (from) return `From ${displayDate(from)}`;
  if (to) return `Up to ${displayDate(to)}`;
  return 'All time';
}

function KpiCard({ label, value, hint, icon: Icon, tone, children }) {
  return (
    <div className="kpi-card">
      <div className="w-100">
        <div className="kpi-label">{label}</div>
        <div className="kpi-value">{value}</div>
        {children}
        {hint && <div className="kpi-hint">{hint}</div>}
      </div>
      <span className={`kpi-icon kpi-icon-${tone}`} aria-hidden="true">
        <Icon size={20} weight="bold" />
      </span>
    </div>
  );
}

function FilterActions({ loading, ready = true, loadingLabel, submitLabel, submitIcon: SubmitIcon, onReset, resultText, routine }) {
  return (
    <div className="filter-actions">
      <div className="d-flex flex-wrap align-items-center gap-2">
        <button type="submit" className="btn-brand" disabled={loading || !ready}>
          <SubmitIcon size={16} weight="bold" aria-hidden="true" />
          <span>{loading ? loadingLabel : submitLabel}</span>
        </button>
        <button type="button" className="btn-ghost" disabled={loading} onClick={onReset}>
          <ArrowCounterClockwise size={16} weight="bold" aria-hidden="true" />
          <span>Reset filters</span>
        </button>
        <span className="text-secondary small ms-2 fw-semibold" aria-live="polite">
          {loading ? 'Loading…' : resultText}
        </span>
      </div>
      <span className="text-secondary small">
        Powered by <code>{routine}</code>
      </span>
    </div>
  );
}

function LoadingCard({ text }) {
  return <div className="surface-card text-center py-5 text-secondary">{text}</div>;
}

export default function AnalyticsPage() {
  const { user } = useAuth();
  const isCandidate = user.role === 'candidate';
  const isEmployer = user.role === 'employer';
  const isAdmin = user.role === 'administrator';

  const availableTabs = [
    ...(!isCandidate ? [{ id: 'report', label: 'Application Report', section: '2.3', icon: ChartBar }] : []),
    ...(!isCandidate ? [{ id: 'budget', label: 'Recruitment Budget', section: '2.4', icon: Wallet }] : []),
    ...(!isEmployer ? [{ id: 'acceptance', label: 'Acceptance Rate', section: '2.4', icon: TrendUp }] : []),
  ];

  const [activeTab, setActiveTab] = useState(() => availableTabs[0]?.id || 'acceptance');
  const [options, setOptions] = useState({ companies: [], employers: [], candidates: [] });
  const [error, setError] = useState('');

  // Tab 1: Application Report (sp_report_job_applications)
  const [reportFilters, setReportFilters] = useState(EMPTY_REPORT_FILTERS);
  const [reportData, setReportData] = useState(null);
  const [reportPeriod, setReportPeriod] = useState(EMPTY_RANGE);
  const [reportLoading, setReportLoading] = useState(false);

  // Tab 2: Recruitment Budget (fn_employer_recruitment_budget)
  const [budgetFilters, setBudgetFilters] = useState({ employer_id: '', ...EMPTY_RANGE });
  const [budgetData, setBudgetData] = useState(null);
  const [budgetPeriod, setBudgetPeriod] = useState(EMPTY_RANGE);
  const [budgetLoading, setBudgetLoading] = useState(false);

  // Tab 3: Candidate Acceptance Rate (fn_candidate_acceptance_rate)
  const [acceptFilters, setAcceptFilters] = useState({ candidate_id: '', ...EMPTY_RANGE });
  const [acceptData, setAcceptData] = useState(null);
  const [acceptPeriod, setAcceptPeriod] = useState(EMPTY_RANGE);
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
      setReportPeriod({ from_date: next.from_date, to_date: next.to_date, min_applications: next.min_applications });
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
      setBudgetPeriod({ from_date: next.from_date, to_date: next.to_date });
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
      setAcceptPeriod({ from_date: next.from_date, to_date: next.to_date });
    } catch (err) {
      setError(err.message);
    } finally {
      setAcceptLoading(false);
    }
  }

  // An administrator picks the employer/candidate from a list that loads asynchronously.
  // Wait for that selection before the first query; otherwise the request goes out without
  // an id, the API falls back to a different record and the result does not match the
  // option shown in the dropdown.
  const budgetReady = !isAdmin || Boolean(budgetFilters.employer_id);
  const acceptReady = !isAdmin || Boolean(acceptFilters.candidate_id);

  useEffect(() => {
    if (activeTab === 'report' && !reportData) runReport();
    if (activeTab === 'budget' && !budgetData && budgetReady) runBudget();
    if (activeTab === 'acceptance' && !acceptData && acceptReady) runAcceptance();
  }, [activeTab, budgetReady, acceptReady]);

  const reportSummary = reportData?.summary;
  const needs = budgetData?.needs || [];
  const needsWithoutBudget = needs.filter((n) => n.budget === null).length;
  const applications = acceptData?.applications || [];
  const acceptedCount = applications.filter((a) => a.application_status === 'accepted').length;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">
            <ChartBar size={14} weight="bold" aria-hidden="true" />
            <span>Section 3.3 · Recruitment Analytics</span>
          </div>
          <h1 className="page-heading">
            {isCandidate
              ? 'My Application Insights'
              : isEmployer
                ? 'Hiring Analytics'
                : 'Platform Analytics'}
          </h1>
          <p className="page-subtitle">
            {isCandidate && (
              <>Track how many of your applications were accepted, computed by function <code>fn_candidate_acceptance_rate</code>.</>
            )}
            {isEmployer && (
              <>
                Application funnel and declared recruitment budget for <strong>{user.company_name}</strong>, using{' '}
                <code>sp_report_job_applications</code> and <code>fn_employer_recruitment_budget</code>.
              </>
            )}
            {isAdmin && (
              <>
                Platform-wide view across <code>sp_report_job_applications</code>,{' '}
                <code>fn_employer_recruitment_budget</code> and <code>fn_candidate_acceptance_rate</code>.
              </>
            )}
          </p>
        </div>
      </div>

      <div className="tab-bar" role="tablist" aria-label="Analytics sections">
        {availableTabs.map(({ id, label, section, icon: Icon }) => (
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
            <span className="tab-section">{section}</span>
          </button>
        ))}
      </div>

      {error && (
        <div className="alert alert-danger d-flex align-items-center justify-content-between gap-2 py-2 px-3" role="alert">
          <span className="d-inline-flex align-items-center gap-2">
            <WarningCircle size={18} weight="bold" aria-hidden="true" />
            <span>{error}</span>
          </span>
          <button type="button" className="btn-close" aria-label="Dismiss message" onClick={() => setError('')} />
        </div>
      )}

      {activeTab === 'report' && !isCandidate && (
        <div role="tabpanel">
          <form
            className="filter-bar"
            onSubmit={(e) => {
              e.preventDefault();
              runReport();
            }}
          >
            <div className="row g-3">
              <div className={isAdmin ? 'col-sm-6 col-lg-3' : 'col-sm-6 col-lg-4'}>
                <label htmlFor="rep-from" className="form-label">Submitted from</label>
                <input
                  id="rep-from"
                  type="date"
                  className="form-control"
                  value={reportFilters.from_date}
                  onChange={(e) => setReportFilters((f) => ({ ...f, from_date: e.target.value }))}
                />
              </div>
              <div className={isAdmin ? 'col-sm-6 col-lg-3' : 'col-sm-6 col-lg-4'}>
                <label htmlFor="rep-to" className="form-label">Submitted to</label>
                <input
                  id="rep-to"
                  type="date"
                  className="form-control"
                  value={reportFilters.to_date}
                  onChange={(e) => setReportFilters((f) => ({ ...f, to_date: e.target.value }))}
                />
              </div>
              {isAdmin && (
                <div className="col-sm-6 col-lg-3">
                  <label htmlFor="rep-company" className="form-label">Company</label>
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
              <div className={isAdmin ? 'col-sm-6 col-lg-3' : 'col-sm-6 col-lg-4'}>
                <label htmlFor="rep-min" className="form-label">Minimum applications</label>
                <input
                  id="rep-min"
                  type="number"
                  min="0"
                  step="1"
                  required
                  className="form-control"
                  value={reportFilters.min_applications}
                  onChange={(e) => setReportFilters((f) => ({ ...f, min_applications: e.target.value }))}
                />
              </div>
            </div>
            <FilterActions
              loading={reportLoading}
              loadingLabel="Running…"
              submitLabel="Run report"
              submitIcon={Funnel}
              onReset={() => {
                setReportFilters(EMPTY_REPORT_FILTERS);
                runReport(EMPTY_REPORT_FILTERS);
              }}
              resultText={reportData ? `${plural(reportSummary.total_postings, 'posting')} found` : ''}
              routine="sp_report_job_applications"
            />
          </form>

          {!reportData && reportLoading && <LoadingCard text="Running application report…" />}

          {reportData && (
            <>
              <div className="kpi-grid">
                <KpiCard
                  label="Postings Matched"
                  value={reportSummary.total_postings}
                  hint={`With at least ${plural(Number(reportPeriod.min_applications) || 0, 'application')}`}
                  icon={Briefcase}
                  tone="blue"
                />
                <KpiCard
                  label="Total Applications"
                  value={reportSummary.total_applications}
                  hint={periodLabel(reportPeriod)}
                  icon={Users}
                  tone="purple"
                />
                <KpiCard
                  label="Interviewing"
                  value={reportSummary.interviewing}
                  hint={share(reportSummary.interviewing, reportSummary.total_applications)}
                  icon={TrendUp}
                  tone="amber"
                />
                <KpiCard
                  label="Accepted"
                  value={reportSummary.accepted}
                  hint={share(reportSummary.accepted, reportSummary.total_applications)}
                  icon={CheckCircle}
                  tone="green"
                />
              </div>

              {reportData.rows.length === 0 ? (
                <div className="surface-card text-center py-5">
                  <p className="fw-semibold mb-1">No job postings match these filters</p>
                  <p className="text-secondary small mb-3">Try a wider date range or a lower minimum number of applications.</p>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      setReportFilters(EMPTY_REPORT_FILTERS);
                      runReport(EMPTY_REPORT_FILTERS);
                    }}
                  >
                    Reset all filters
                  </button>
                </div>
              ) : (
                <div className="data-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Title</th>
                        {!isEmployer && <th>Company</th>}
                        <th>Status</th>
                        <th>Apps</th>
                        <th>Stage Breakdown</th>
                        <th>Submission Window</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.rows.map((row) => {
                        const stages = STAGES.filter((s) => Number(row[s.key]) > 0);
                        return (
                          <tr key={row.job_posting_id}>
                            <td className="numeric-cell">{row.job_posting_id}</td>
                            <td>
                              <div className="fw-semibold">{row.title}</div>
                              <div className="text-secondary small">Posted {displayDate(row.posted_date)}</div>
                            </td>
                            {!isEmployer && <td>{row.company_name}</td>}
                            <td>
                              <span className={`badge-pill ${row.job_status === 'open' ? 'badge-open' : 'badge-closed'}`}>
                                {row.job_status}
                              </span>
                            </td>
                            <td className="numeric-cell">{row.total_applications}</td>
                            <td>
                              {stages.length === 0 ? (
                                <span className="text-secondary small">No applications in period</span>
                              ) : (
                                <div className="status-chip-group">
                                  {stages.map((s) => (
                                    <span key={s.key} className={`status-chip ${s.chip}`}>
                                      {s.label} {row[s.key]}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="text-nowrap">
                              {row.first_submission
                                ? row.first_submission === row.last_submission
                                  ? displayDate(row.first_submission)
                                  : `${displayDate(row.first_submission)} – ${displayDate(row.last_submission)}`
                                : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'budget' && !isCandidate && (
        <div role="tabpanel">
          <form
            className="filter-bar"
            onSubmit={(e) => {
              e.preventDefault();
              runBudget();
            }}
          >
            <div className="row g-3">
              {isAdmin && (
                <div className="col-lg-4">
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
              <div className={isAdmin ? 'col-sm-6 col-lg-4' : 'col-sm-6'}>
                <label htmlFor="bud-from" className="form-label">Declared from</label>
                <input
                  id="bud-from"
                  type="date"
                  className="form-control"
                  value={budgetFilters.from_date}
                  onChange={(e) => setBudgetFilters((f) => ({ ...f, from_date: e.target.value }))}
                />
              </div>
              <div className={isAdmin ? 'col-sm-6 col-lg-4' : 'col-sm-6'}>
                <label htmlFor="bud-to" className="form-label">Declared to</label>
                <input
                  id="bud-to"
                  type="date"
                  className="form-control"
                  value={budgetFilters.to_date}
                  onChange={(e) => setBudgetFilters((f) => ({ ...f, to_date: e.target.value }))}
                />
              </div>
            </div>
            <FilterActions
              loading={budgetLoading}
              ready={budgetReady}
              loadingLabel="Calculating…"
              submitLabel="Calculate budget"
              submitIcon={Calculator}
              onReset={() => {
                const reset = { ...budgetFilters, ...EMPTY_RANGE };
                setBudgetFilters(reset);
                runBudget(reset);
              }}
              resultText={budgetData ? `${plural(needs.length, 'recruitment need')} found` : ''}
              routine="fn_employer_recruitment_budget"
            />
          </form>

          {!budgetData && (budgetLoading || !budgetReady) && <LoadingCard text="Calculating recruitment budget…" />}

          {budgetData && (
            <>
              <div className="kpi-grid">
                <KpiCard
                  label="Total Declared Budget"
                  value={budgetData.total_budget === null ? 'Not determined' : formatMoney(budgetData.total_budget)}
                  hint={
                    budgetData.total_budget === null
                      ? 'Every need in this period has no budget yet'
                      : `Sum of ${plural(needs.length - needsWithoutBudget, 'need')} with a set budget`
                  }
                  icon={Wallet}
                  tone="green"
                />
                <KpiCard
                  label="Recruitment Needs"
                  value={needs.length}
                  hint={`Declared · ${periodLabel(budgetPeriod)}`}
                  icon={ListChecks}
                  tone="blue"
                />
                <KpiCard
                  label="Needs Without Budget"
                  value={needsWithoutBudget}
                  hint="Budget not set (NULL), excluded from the total"
                  icon={WarningCircle}
                  tone="amber"
                />
              </div>

              {needs.length === 0 ? (
                <div className="surface-card text-center py-5">
                  <p className="fw-semibold mb-1">No recruitment needs declared in this period</p>
                  <p className="text-secondary small mb-0">The total budget is 0 VND. Try a wider date range.</p>
                </div>
              ) : (
                <div className="data-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Need ID</th>
                        <th>Position</th>
                        <th>Level</th>
                        <th>Headcount</th>
                        <th>Declared</th>
                        <th>Budget</th>
                        <th>Budget Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {needs.map((n) => (
                        <tr key={n.need_id}>
                          <td className="numeric-cell">{n.need_id}</td>
                          <td className="fw-semibold">{n.professional_position}</td>
                          <td>{n.job_level}</td>
                          <td className="numeric-cell">{n.number_employee_required}</td>
                          <td>{displayDate(n.declared_date)}</td>
                          <td className="text-nowrap">
                            {n.budget === null ? (
                              <span className="badge-pill badge-closed">Not set</span>
                            ) : (
                              <span className="fw-semibold">{formatMoney(n.budget)}</span>
                            )}
                          </td>
                          <td>{n.budget_source || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'acceptance' && !isEmployer && (
        <div role="tabpanel">
          <form
            className="filter-bar"
            onSubmit={(e) => {
              e.preventDefault();
              runAcceptance();
            }}
          >
            <div className="row g-3">
              {isAdmin && (
                <div className="col-lg-4">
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
              <div className={isAdmin ? 'col-sm-6 col-lg-4' : 'col-sm-6'}>
                <label htmlFor="acc-from" className="form-label">Submitted from</label>
                <input
                  id="acc-from"
                  type="date"
                  className="form-control"
                  value={acceptFilters.from_date}
                  onChange={(e) => setAcceptFilters((f) => ({ ...f, from_date: e.target.value }))}
                />
              </div>
              <div className={isAdmin ? 'col-sm-6 col-lg-4' : 'col-sm-6'}>
                <label htmlFor="acc-to" className="form-label">Submitted to</label>
                <input
                  id="acc-to"
                  type="date"
                  className="form-control"
                  value={acceptFilters.to_date}
                  onChange={(e) => setAcceptFilters((f) => ({ ...f, to_date: e.target.value }))}
                />
              </div>
            </div>
            <FilterActions
              loading={acceptLoading}
              ready={acceptReady}
              loadingLabel="Calculating…"
              submitLabel="Calculate rate"
              submitIcon={Calculator}
              onReset={() => {
                const reset = { ...acceptFilters, ...EMPTY_RANGE };
                setAcceptFilters(reset);
                runAcceptance(reset);
              }}
              resultText={acceptData ? `${plural(applications.length, 'application')} found` : ''}
              routine="fn_candidate_acceptance_rate"
            />
          </form>

          {!acceptData && (acceptLoading || !acceptReady) && <LoadingCard text="Calculating acceptance rate…" />}

          {acceptData && (
            <>
              <div className="kpi-grid">
                <KpiCard
                  label="Acceptance Rate"
                  value={acceptData.acceptance_rate === null ? 'No data' : `${acceptData.acceptance_rate}%`}
                  hint={acceptData.acceptance_rate === null ? 'No applications in this period' : 'Accepted ÷ all applications'}
                  icon={TrendUp}
                  tone="blue"
                >
                  {acceptData.acceptance_rate !== null && (
                    <div className="progress-track" aria-hidden="true">
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.min(100, Number(acceptData.acceptance_rate))}%` }}
                      />
                    </div>
                  )}
                </KpiCard>
                <KpiCard
                  label="Applications"
                  value={applications.length}
                  hint={periodLabel(acceptPeriod)}
                  icon={Users}
                  tone="purple"
                />
                <KpiCard
                  label="Accepted"
                  value={acceptedCount}
                  hint={share(acceptedCount, applications.length)}
                  icon={CheckCircle}
                  tone="green"
                />
              </div>

              {applications.length === 0 ? (
                <div className="surface-card text-center py-5">
                  <p className="fw-semibold mb-1">No applications in this period</p>
                  <p className="text-secondary small mb-0">Try a wider date range.</p>
                </div>
              ) : (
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
                      {applications.map((app) => (
                        <tr key={app.application_id}>
                          <td className="numeric-cell">{app.application_id}</td>
                          <td className="fw-semibold">
                            #{app.job_posting_id} · {app.job_title}
                          </td>
                          <td>{app.company_name}</td>
                          <td>{app.work_location}</td>
                          <td>{displayDate(app.submission_time)}</td>
                          <td>
                            <span className={`status-chip ${STATUS_CHIP[app.application_status] || ''}`}>
                              {app.application_status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
