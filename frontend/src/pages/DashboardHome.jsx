import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpDown,
  CheckCircle2,
  CircleDollarSign,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  FolderKanban,
  RefreshCw,
  Search,
  UsersRound,
  XCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  BarChartList,
  KpiCard,
  KpiSkeletonGrid,
  PaginationBar,
  StateNotice,
  StatusBadge,
} from "../components/ui/DataWidgets";
import {
  dashboardNavigation,
  roleLabels,
} from "../components/dashboardNavigation";
import { getBeneficiaries } from "../services/beneficiaryService";
import {
  getApplications,
  getDisbursementEligibleApplications,
  getMyApplications,
  getVerificationHistory,
  getVerificationQueue,
} from "../services/grantApplicationService";
import { getSchemes } from "../services/schemeService";
import {
  formatINR,
  formatLocalizedDate,
  translateEnum,
  translateRole,
} from "../i18n/helpers";
import "../styles/DashboardHome.css";

const PAGE_SIZE = 6;

function DashboardHome({ role }) {
  const { t, i18n } = useTranslation();
  const fullName = localStorage.getItem("fullName")?.trim() || "";
  const firstName = fullName.split(/\s+/)[0];
  const translatedRole = translateRole(t, role) || roleLabels[role];

  const items = (dashboardNavigation[role] || []).filter(
    (item) => item.key !== "dashboard"
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [metrics, setMetrics] = useState({
    applications: [],
    schemes: [],
    beneficiaries: [],
    history: [],
    disbursementCount: 0,
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(0);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (role === "ADMIN") {
        const [appsRes, schemesRes, benRes, disbRes] = await Promise.all([
          getApplications(),
          getSchemes(),
          getBeneficiaries(),
          getDisbursementEligibleApplications({ page: 0, size: 1 }).catch(() => ({
            data: { totalElements: 0 },
          })),
        ]);
        setMetrics({
          applications: Array.isArray(appsRes.data) ? appsRes.data : [],
          schemes: Array.isArray(schemesRes.data) ? schemesRes.data : [],
          beneficiaries: Array.isArray(benRes.data) ? benRes.data : [],
          history: [],
          disbursementCount: disbRes.data?.totalElements ?? 0,
        });
      } else if (role === "BENEFICIARY") {
        const [appsRes, schemesRes] = await Promise.all([
          getMyApplications(),
          getSchemes(),
        ]);
        setMetrics({
          applications: Array.isArray(appsRes.data) ? appsRes.data : [],
          schemes: (Array.isArray(schemesRes.data) ? schemesRes.data : []).filter(
            (s) => s.status === "ACTIVE"
          ),
          beneficiaries: [],
          history: [],
          disbursementCount: 0,
        });
      } else {
        const [queueRes, historyRes] = await Promise.all([
          getVerificationQueue(),
          getVerificationHistory(),
        ]);
        setMetrics({
          applications: Array.isArray(queueRes.data) ? queueRes.data : [],
          schemes: [],
          beneficiaries: [],
          history: Array.isArray(historyRes.data) ? historyRes.data : [],
          disbursementCount: 0,
        });
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Unable to load dashboard metrics right now."
      );
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const statusCounts = useMemo(() => {
    const source =
      role === "OFFICER"
        ? [...metrics.applications, ...metrics.history]
        : metrics.applications;
    const map = {};
    source.forEach((app) => {
      const key = app.status || "UNKNOWN";
      map[key] = (map[key] || 0) + 1;
    });
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([status, value]) => ({
        label: translateEnum(t, "applicationStatus", status, status),
        value,
        tone:
          status === "APPROVED"
            ? "success"
            : status === "REJECTED"
              ? "error"
              : status === "NEEDS_CORRECTION" || status === "DOCUMENTS_PENDING"
                ? "warning"
                : "navy",
      }));
  }, [metrics.applications, metrics.history, role, t]);

  const availableStatuses = useMemo(() => {
    return Array.from(new Set(metrics.applications.map((a) => a.status).filter(Boolean)));
  }, [metrics.applications]);

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return metrics.applications
      .filter((app) => {
        if (statusFilter && app.status !== statusFilter) return false;
        if (!q) return true;
        return (
          String(app.id || "").includes(q) ||
          (app.referenceNumber || "").toLowerCase().includes(q) ||
          (app.schemeName || "").toLowerCase().includes(q) ||
          (app.beneficiaryName || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (sortDir === "desc" ? (b.id || 0) - (a.id || 0) : (a.id || 0) - (b.id || 0)));
  }, [metrics.applications, search, statusFilter, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredApps.length / PAGE_SIZE));
  const pagedApps = filteredApps.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  useEffect(() => {
    setPage(0);
  }, [search, statusFilter, sortDir]);

  const approvedCount = metrics.applications.filter((a) => a.status === "APPROVED").length;
  const rejectedCount = metrics.applications.filter((a) => a.status === "REJECTED").length;
  const pendingCount = metrics.applications.filter((a) =>
    ["SUBMITTED", "UNDER_VERIFICATION", "FIELD_VERIFICATION", "DISTRICT_REVIEW", "STATE_REVIEW", "UNDER_REVIEW", "READY_FOR_VERIFICATION", "NEEDS_CORRECTION"].includes(a.status)
  ).length;
  const activeSchemesCount = metrics.schemes.filter((s) => s.status === "ACTIVE").length;

  const kpis = useMemo(() => {
    if (role === "ADMIN") {
      return [
        {
          label: "Total Applications",
          value: metrics.applications.length,
          hint: `${pendingCount} awaiting action or review`,
          icon: ClipboardList,
          tone: "primary",
        },
        {
          label: "Active Schemes",
          value: activeSchemesCount,
          hint: `${metrics.schemes.length} total configured`,
          icon: FolderKanban,
          tone: "primary",
        },
        {
          label: "Registered Beneficiaries",
          value: metrics.beneficiaries.length,
          hint: `${metrics.beneficiaries.filter((b) => b.active !== false).length} active accounts`,
          icon: UsersRound,
          tone: "success",
        },
        {
          label: "Ready for Disbursement",
          value: metrics.disbursementCount,
          hint: `${approvedCount} approved applications`,
          icon: CircleDollarSign,
          tone: "success",
        },
      ];
    }
    if (role === "BENEFICIARY") {
      return [
        {
          label: "My Applications",
          value: metrics.applications.length,
          hint: `${pendingCount} currently in review`,
          icon: ClipboardList,
          tone: "primary",
        },
        {
          label: "Approved Grants",
          value: approvedCount,
          hint: approvedCount === 0 ? "Updates appear after review" : "Approved by officers",
          icon: CheckCircle2,
          tone: "success",
        },
        {
          label: "Needs Attention",
          value: metrics.applications.filter((a) =>
            ["DRAFT", "DOCUMENTS_PENDING", "NEEDS_CORRECTION"].includes(a.status)
          ).length,
          hint: "Drafts or correction requests",
          icon: Clock3,
          tone: "warning",
        },
        {
          label: "Active Schemes",
          value: metrics.schemes.length,
          hint: "Open to browse and apply",
          icon: FolderKanban,
          tone: "primary",
        },
      ];
    }
    return [
      {
        label: "Assigned Queue",
        value: metrics.applications.length,
        hint: "Applications awaiting review",
        icon: ClipboardCheck,
        tone: "primary",
      },
      {
        label: "Reviewed History",
        value: metrics.history.length,
        hint: "Decisions recorded by you",
        icon: CheckCircle2,
        tone: "success",
      },
      {
        label: "Priority / Urgent",
        value: metrics.applications.filter((a) =>
          ["PRIORITY", "URGENT"].includes(a.routingPriority) || a.escalated
        ).length,
        hint: "Flagged for faster turnaround",
        icon: Clock3,
        tone: "warning",
      },
      {
        label: "Returned / Rejected",
        value: metrics.history.filter((a) =>
          ["NEEDS_CORRECTION", "REJECTED"].includes(a.status)
        ).length + rejectedCount,
        hint: "Completed with remarks",
        icon: XCircle,
        tone: "error",
      },
    ];
  }, [role, metrics, pendingCount, activeSchemesCount, approvedCount, rejectedCount]);

  const primaryAction =
    role === "ADMIN"
      ? { label: "Manage Applications", to: "/admin/applications" }
      : role === "BENEFICIARY"
        ? { label: "Apply for Grant", to: "/beneficiary/apply" }
        : { label: "Open Review Queue", to: "/officer/assigned" };

  return (
    <section className="dashboard-home">
      <div className="dashboard-home__welcome">
        <div>
          <span className="dashboard-home__eyebrow">
            {t("dashboardHome.eyebrow", { role: translatedRole })}
          </span>
          <h2>
            {firstName
              ? t("dashboardHome.welcomeBackName", { name: firstName })
              : t("dashboardHome.welcomeBack")}
          </h2>
          <p>{t("dashboardHome.subtitle")}</p>
        </div>
        <div className="dashboard-home__welcome-actions">
          <button
            type="button"
            className="ui-btn ui-btn--hero-ghost"
            onClick={loadDashboard}
            disabled={loading}
          >
            <RefreshCw size={15} aria-hidden="true" />
            {loading ? t("common.refreshing") : t("common.refresh")}
          </button>
          <Link className="ui-btn ui-btn--hero" to={primaryAction.to}>
            {primaryAction.label}
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {error && (
        <StateNotice
          variant="error"
          title="Could not load overview metrics"
          message={error}
          onRetry={loadDashboard}
          retryLabel={t("common.tryAgain")}
        />
      )}

      {loading ? (
        <KpiSkeletonGrid count={4} />
      ) : (
        <div className="ui-kpi-grid">
          {kpis.map((kpi) => (
            <KpiCard key={kpi.label} {...kpi} />
          ))}
        </div>
      )}

      <div className="dashboard-home__split">
        <div className="ui-panel">
          <div className="ui-panel__header">
            <div>
              <h3>
                {role === "OFFICER" ? "Assigned Review Queue" : "Recent Applications"}
              </h3>
              <p>Live records retrieved from Grantora backend services.</p>
            </div>
            <Link
              className="ui-btn ui-btn--sm"
              to={
                role === "ADMIN"
                  ? "/admin/applications"
                  : role === "BENEFICIARY"
                    ? "/beneficiary/applications"
                    : "/officer/assigned"
              }
            >
              View all
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
          <div className="ui-panel__body">
            <div className="ui-table-toolbar">
              <div className="ui-search-wrap">
                <Search size={15} aria-hidden="true" />
                <input
                  type="search"
                  className="ui-input"
                  placeholder="Search by ID, scheme, or applicant..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search applications"
                />
              </div>
              <select
                className="ui-select"
                style={{ width: "auto", minWidth: "160px" }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
              >
                <option value="">All statuses</option>
                {availableStatuses.map((s) => (
                  <option key={s} value={s}>
                    {translateEnum(t, "applicationStatus", s, s)}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <StateNotice variant="loading" title="Loading applications..." />
            ) : pagedApps.length === 0 ? (
              <StateNotice
                variant="empty"
                title="No matching applications"
                message={
                  metrics.applications.length === 0
                    ? "Applications will appear here as soon as they are created or assigned."
                    : "Try clearing your search or status filter."
                }
              />
            ) : (
              <>
                <div className="ui-table-wrap">
                  <table className="ui-table">
                    <thead>
                      <tr>
                        <th>
                          <button
                            type="button"
                            onClick={() => setSortDir((d) => (d === "desc" ? "asc" : "desc"))}
                          >
                            ID
                            <ArrowUpDown size={13} aria-hidden="true" />
                          </button>
                        </th>
                        <th>Scheme</th>
                        {role !== "BENEFICIARY" && <th>Applicant</th>}
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedApps.map((app) => (
                        <tr key={app.id}>
                          <td className="ui-table__num">
                            <strong>#{app.id}</strong>
                          </td>
                          <td>{app.schemeName || `Scheme #${app.schemeId}`}</td>
                          {role !== "BENEFICIARY" && (
                            <td>{app.beneficiaryName || "—"}</td>
                          )}
                          <td className="ui-table__num">
                            {formatINR(app.requestedAmount, i18n.language)}
                          </td>
                          <td>
                            <StatusBadge status={app.status}>
                              {translateEnum(t, "applicationStatus", app.status, app.status)}
                            </StatusBadge>
                          </td>
                          <td className="ui-table__num">
                            {formatLocalizedDate(app.submittedAt || app.createdAt, i18n.language)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <PaginationBar
                  page={page}
                  totalPages={totalPages}
                  totalItems={filteredApps.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setPage}
                />
              </>
            )}
          </div>
        </div>

        <div className="ui-panel">
          <div className="ui-panel__header">
            <div>
              <h3>Status Breakdown</h3>
              <p>Distribution across current records</p>
            </div>
          </div>
          <div className="ui-panel__body">
            {loading ? (
              <StateNotice variant="loading" title="Calculating summary..." />
            ) : (
              <BarChartList
                items={statusCounts}
                emptyMessage="No applications recorded yet to visualize."
              />
            )}
          </div>
        </div>
      </div>

      <div>
        <div className="ui-page-header" style={{ marginBottom: "12px" }}>
          <div>
            <h2 style={{ fontSize: "1.08rem" }}>Workspace Modules</h2>
          </div>
        </div>
        <div className="dashboard-home__grid">
          {items.map(({ key, labelKey, label, path, icon: Icon }) => {
            const translatedLabel = t(labelKey, { defaultValue: label });
            return (
              <Link className="dashboard-home__card" key={key || path} to={path}>
                <span className="dashboard-home__icon" aria-hidden="true">
                  <Icon size={19} strokeWidth={1.85} />
                </span>
                <span className="dashboard-home__card-copy">
                  <strong>{translatedLabel}</strong>
                  <span>{t("dashboardHome.openSection", { section: translatedLabel })}</span>
                </span>
                <ArrowRight
                  className="dashboard-home__arrow"
                  size={16}
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default DashboardHome;
