import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpDown,
  BarChart3,
  Bell,
  CheckCircle2,
  CircleDollarSign,
  FolderKanban,
  RefreshCw,
  Search,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import api from "../services/api";
import { getBeneficiaries } from "../services/beneficiaryService";
import {
  getApplications,
  getDisbursementEligibleApplications,
} from "../services/grantApplicationService";
import { getSchemes } from "../services/schemeService";
import {
  BarChartList,
  KpiCard,
  KpiSkeletonGrid,
  PageHeader,
  PaginationBar,
  StateNotice,
  StatusBadge,
} from "../components/ui/DataWidgets";
import {
  formatINR,
  formatLocalizedDateTime,
  translateEnum,
  translateRole,
} from "../i18n/helpers";
import "../styles/DashboardHome.css";

function DisbursementView() {
  const { t, i18n } = useTranslation();
  const [applications, setApplications] = useState([]);
  const [page, setPage] = useState(0);
  const [pageInfo, setPageInfo] = useState({ totalPages: 0, totalElements: 0 });
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState("desc");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadEligibleApplications = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getDisbursementEligibleApplications({
        page,
        size: 20,
      });
      setApplications(response.data?.content || []);
      setPageInfo({
        totalPages: response.data?.totalPages || 0,
        totalElements: response.data?.totalElements || 0,
      });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.response?.data?.error ||
          t("disbursement.loadError")
      );
    } finally {
      setLoading(false);
    }
  }, [page, t]);

  useEffect(() => {
    loadEligibleApplications();
  }, [loadEligibleApplications]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications
      .filter((app) => {
        if (!q) return true;
        return (
          String(app.id || "").includes(q) ||
          (app.beneficiaryName || "").toLowerCase().includes(q) ||
          (app.schemeName || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        sortDir === "desc"
          ? (Number(b.requestedAmount) || 0) - (Number(a.requestedAmount) || 0)
          : (Number(a.requestedAmount) || 0) - (Number(b.requestedAmount) || 0)
      );
  }, [applications, search, sortDir]);

  const pageAmountTotal = applications.reduce(
    (sum, item) => sum + (Number(item.requestedAmount) || 0),
    0
  );

  return (
    <section className="workspace-stack" aria-labelledby="disbursement-heading">
      <PageHeader
        eyebrow="Administration"
        title={t("disbursement.title")}
        subtitle={t("disbursement.subtitle")}
        actions={
          <button
            type="button"
            className="ui-btn"
            onClick={loadEligibleApplications}
            disabled={loading}
          >
            <RefreshCw size={15} aria-hidden="true" />
            {loading ? t("common.refreshing") : t("common.refresh")}
          </button>
        }
      />

      <div className="ui-kpi-grid">
        <KpiCard
          label="Approved Applications"
          value={pageInfo.totalElements}
          hint="Total eligible for release"
          icon={CheckCircle2}
          tone="success"
        />
        <KpiCard
          label="Amount on Current Page"
          value={formatINR(pageAmountTotal, i18n.language)}
          hint={`${applications.length} listed applications`}
          icon={CircleDollarSign}
          tone="primary"
        />
      </div>

      {error && (
        <StateNotice
          variant="error"
          title="Unable to load disbursement list"
          message={error}
          onRetry={loadEligibleApplications}
          retryLabel={t("common.tryAgain")}
        />
      )}

      <div className="ui-panel">
        <div className="ui-panel__body">
          <div className="ui-table-toolbar">
            <div className="ui-search-wrap">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                className="ui-input"
                placeholder="Search application, beneficiary, or scheme..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <StateNotice variant="loading" title={t("disbursement.loading")} />
          ) : filtered.length === 0 ? (
            <StateNotice
              variant="empty"
              title={t("disbursement.empty")}
              message="Applications appear here once final verification approval is recorded."
            />
          ) : (
            <>
              <div className="ui-table-wrap">
                <table className="ui-table">
                  <thead>
                    <tr>
                      <th>{t("disbursement.colApplication")}</th>
                      <th>{t("disbursement.colBeneficiary")}</th>
                      <th>{t("disbursement.colScheme")}</th>
                      <th>
                        <button
                          type="button"
                          onClick={() => setSortDir((d) => (d === "desc" ? "asc" : "desc"))}
                        >
                          {t("disbursement.colApprovedAmount")}
                          <ArrowUpDown size={13} aria-hidden="true" />
                        </button>
                      </th>
                      <th>{t("disbursement.colEligibility")}</th>
                      <th>{t("disbursement.colFinalRemarks")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((application) => {
                      const approval = [...(application.statusHistory || [])]
                        .reverse()
                        .find((item) => item.toStatus === "APPROVED");
                      const evalStatus = application.eligibilityEvaluation?.eligibilityStatus;
                      return (
                        <tr key={application.id}>
                          <td className="ui-table__num">
                            <strong>#{application.id}</strong>
                          </td>
                          <td>{application.beneficiaryName || "—"}</td>
                          <td>{application.schemeName || "—"}</td>
                          <td className="ui-table__num">
                            {formatINR(application.requestedAmount, i18n.language)}
                          </td>
                          <td>
                            <StatusBadge status={evalStatus || "NEUTRAL"}>
                              {evalStatus
                                ? translateEnum(t, "eligibilityStatus", evalStatus)
                                : "—"}{" "}
                              · {application.eligibilityEvaluation?.scoreOutOf100 ?? "—"}%
                            </StatusBadge>
                          </td>
                          <td>{approval?.remarks || "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                page={page}
                totalPages={pageInfo.totalPages}
                totalItems={pageInfo.totalElements}
                pageSize={20}
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function ReportsAnalyticsView() {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState({ applications: [], schemes: [], beneficiaries: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [appsRes, schemesRes, benRes] = await Promise.all([
        getApplications(),
        getSchemes(),
        getBeneficiaries(),
      ]);
      setData({
        applications: Array.isArray(appsRes.data) ? appsRes.data : [],
        schemes: Array.isArray(schemesRes.data) ? schemesRes.data : [],
        beneficiaries: Array.isArray(benRes.data) ? benRes.data : [],
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Unable to load analytics data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const approvedTotal = data.applications
    .filter((a) => a.status === "APPROVED")
    .reduce((sum, a) => sum + (Number(a.requestedAmount) || 0), 0);

  const byStatus = useMemo(() => {
    const counts = {};
    data.applications.forEach((a) => {
      counts[a.status || "UNKNOWN"] = (counts[a.status || "UNKNOWN"] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([status, value]) => ({
        label: translateEnum(t, "applicationStatus", status, status),
        value,
        tone:
          status === "APPROVED"
            ? "success"
            : status === "REJECTED"
              ? "error"
              : status === "NEEDS_CORRECTION"
                ? "warning"
                : "primary",
      }));
  }, [data.applications, t]);

  const byScheme = useMemo(() => {
    const counts = {};
    data.applications.forEach((a) => {
      const key = a.schemeName || `Scheme #${a.schemeId}`;
      counts[key] = (counts[key] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([label, value]) => ({ label, value, tone: "navy" }));
  }, [data.applications]);

  const byCategory = useMemo(() => {
    const counts = {};
    data.beneficiaries.forEach((b) => {
      const key = b.category || "Unspecified";
      counts[key] = (counts[key] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, value]) => ({
        label: translateEnum(t, "beneficiaryCategory", cat, cat),
        value,
        tone: "primary",
      }));
  }, [data.beneficiaries, t]);

  return (
    <section className="workspace-stack">
      <PageHeader
        eyebrow="Administration"
        title={t("nav.reportsAnalytics")}
        subtitle="Live reporting computed directly from registered beneficiaries, schemes, and grant applications."
        actions={
          <button type="button" className="ui-btn" onClick={loadAnalytics} disabled={loading}>
            <RefreshCw size={15} aria-hidden="true" />
            {loading ? t("common.refreshing") : t("common.refresh")}
          </button>
        }
      />

      {error && (
        <StateNotice
          variant="error"
          title="Analytics unavailable"
          message={error}
          onRetry={loadAnalytics}
        />
      )}

      {loading ? (
        <KpiSkeletonGrid count={4} />
      ) : (
        <div className="ui-kpi-grid">
          <KpiCard
            label="Total Applications"
            value={data.applications.length}
            icon={BarChart3}
          />
          <KpiCard
            label="Approved Grant Value"
            value={formatINR(approvedTotal, i18n.language)}
            icon={CircleDollarSign}
            tone="success"
          />
          <KpiCard
            label="Active Schemes"
            value={data.schemes.filter((s) => s.status === "ACTIVE").length}
            hint={`${data.schemes.length} total schemes`}
            icon={FolderKanban}
          />
          <KpiCard
            label="Beneficiaries"
            value={data.beneficiaries.length}
            icon={UsersRound}
          />
        </div>
      )}

      <div className="analytics-grid">
        <div className="ui-panel">
          <div className="ui-panel__header">
            <div>
              <h3>Applications by Status</h3>
              <p>Current distribution across workflow states</p>
            </div>
          </div>
          <div className="ui-panel__body">
            <BarChartList items={byStatus} />
          </div>
        </div>

        <div className="ui-panel">
          <div className="ui-panel__header">
            <div>
              <h3>Applications by Scheme</h3>
              <p>Top schemes by application volume</p>
            </div>
          </div>
          <div className="ui-panel__body">
            <BarChartList items={byScheme} />
          </div>
        </div>

        <div className="ui-panel">
          <div className="ui-panel__header">
            <div>
              <h3>Beneficiaries by Category</h3>
              <p>Breakdown across registered profiles</p>
            </div>
          </div>
          <div className="ui-panel__body">
            <BarChartList items={byCategory} />
          </div>
        </div>
      </div>
    </section>
  );
}

function NotificationsView() {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState({ unreadCount: 0, items: [] });
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/workflow/notifications");
      setData(res.data || { unreadCount: 0, items: [] });
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load notifications right now."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id) => {
    try {
      await api.post(`/workflow/notifications/${id}/read`);
      loadNotifications();
    } catch {
      // ignore transient error
    }
  };

  const items = (data.items || []).filter((item) =>
    filter === "UNREAD" ? !item.readAt : true
  );

  return (
    <section className="workspace-stack">
      <PageHeader
        eyebrow="Updates"
        title={t("nav.notifications")}
        subtitle={`${data.unreadCount || 0} unread notification(s) across your applications and workflow events.`}
        actions={
          <>
            <select
              className="ui-select"
              style={{ width: "auto" }}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="ALL">All updates</option>
              <option value="UNREAD">Unread only</option>
            </select>
            <button type="button" className="ui-btn" onClick={loadNotifications} disabled={loading}>
              <RefreshCw size={15} aria-hidden="true" />
              {t("common.refresh")}
            </button>
          </>
        }
      />

      {error && (
        <StateNotice variant="error" title="Could not load notifications" message={error} onRetry={loadNotifications} />
      )}

      <div className="ui-panel">
        {loading ? (
          <div className="ui-panel__body">
            <StateNotice variant="loading" title="Loading notifications..." />
          </div>
        ) : items.length === 0 ? (
          <div className="ui-panel__body">
            <StateNotice
              variant="empty"
              title={t("nav.allCaughtUp")}
              message={t("nav.noNotifications")}
            />
          </div>
        ) : (
          <div className="notification-feed">
            {items.map((item) => (
              <div
                key={item.id}
                className={`notification-feed__item${!item.readAt ? " notification-feed__item--unread" : ""}`}
              >
                <div className="notification-feed__copy">
                  <p>{item.message}</p>
                  <span>
                    {item.createdAt
                      ? formatLocalizedDateTime(item.createdAt, i18n.language)
                      : "Workflow update"}
                  </span>
                </div>
                {!item.readAt ? (
                  <button
                    type="button"
                    className="ui-btn ui-btn--sm"
                    onClick={() => markRead(item.id)}
                  >
                    Mark read
                  </button>
                ) : (
                  <StatusBadge tone="neutral" dot={false}>
                    Read
                  </StatusBadge>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function AccountProfileView() {
  const { t } = useTranslation();
  const fullName = localStorage.getItem("fullName") || "—";
  const email = localStorage.getItem("email") || "—";
  const role = localStorage.getItem("role") || "";
  const userId = localStorage.getItem("userId") || "—";
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

  return (
    <section className="workspace-stack">
      <PageHeader
        eyebrow="Account"
        title={t("nav.profile")}
        subtitle="Your authenticated session and role assignment details."
      />
      <div className="ui-panel profile-summary">
        <div className="ui-panel__body" style={{ display: "grid", gap: "22px" }}>
          <div className="profile-summary__top">
            <span className="profile-summary__avatar" aria-hidden="true">
              {initials || "G"}
            </span>
            <div>
              <h3 style={{ margin: 0, color: "var(--color-navy)", fontSize: "1.2rem" }}>
                {fullName}
              </h3>
              <div style={{ marginTop: "6px" }}>
                <StatusBadge tone="primary">
                  <ShieldCheck size={12} aria-hidden="true" />
                  {translateRole(t, role) || role}
                </StatusBadge>
              </div>
            </div>
          </div>

          <dl className="profile-summary__grid">
            <div className="profile-summary__field">
              <dt>Full Name</dt>
              <dd>{fullName}</dd>
            </div>
            <div className="profile-summary__field">
              <dt>Email Address</dt>
              <dd>{email}</dd>
            </div>
            <div className="profile-summary__field">
              <dt>Assigned Role</dt>
              <dd>{translateRole(t, role) || role}</dd>
            </div>
            <div className="profile-summary__field">
              <dt>Account ID</dt>
              <dd>#{userId}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}

function DashboardPlaceholder({ section, titleKey, title }) {
  const { t } = useTranslation();

  if (section === "disbursement" || title === "Grant Disbursement") {
    return <DisbursementView />;
  }
  if (section === "reports" || title === "Reports and Analytics") {
    return <ReportsAnalyticsView />;
  }
  if (section === "notifications" || title === "Notifications") {
    return <NotificationsView />;
  }
  if (section === "profile" || title === "Profile") {
    return <AccountProfileView />;
  }

  const resolvedTitle = titleKey ? t(titleKey, { defaultValue: title }) : title;

  return (
    <section className="dashboard-placeholder">
      <span className="ui-kpi-card__icon" aria-hidden="true">
        <Bell size={20} />
      </span>
      <div>
        <h2>{resolvedTitle}</h2>
        <p>{t("placeholder.unavailable")}</p>
      </div>
    </section>
  );
}

export default DashboardPlaceholder;
