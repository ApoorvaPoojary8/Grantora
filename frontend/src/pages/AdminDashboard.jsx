import { useEffect, useMemo, useState } from "react";
import { ArrowUpDown, RefreshCw, ShieldCheck, UserCheck, UsersRound, UserX } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  deleteBeneficiary,
  getBeneficiaries,
  getBeneficiaryById,
  updateBeneficiaryStatus,
  getBeneficiaryApplications,
} from "../services/beneficiaryService";
import {
  ConfirmModal,
  KpiCard,
  PaginationBar,
  StatusBadge,
} from "../components/ui/DataWidgets";
import api from "../services/api";
import {
  formatLocalizedDate,
  formatLocalizedDateTime,
  translateEnum,
} from "../i18n/helpers";
import "../styles/AdminDashboard.css";

const BEN_PAGE_SIZE = 10;

function AdminDashboard() {
  const { t, i18n } = useTranslation();
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedBeneficiary, setSelectedBeneficiary] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [applications, setApplications] = useState([]);
  const [appsLoading, setAppsLoading] = useState(false);
  const [appsError, setAppsError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [statusUpdatingId, setStatusUpdatingId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [expandedAppId, setExpandedAppId] = useState(null);
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(0);
  const [confirmState, setConfirmState] = useState(null);

  const [filters, setFilters] = useState({
    search: "",
    status: "",
    category: "",
    state: "",
    district: "",
  });

  const loadBeneficiaries = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await getBeneficiaries();
      setBeneficiaries(response.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          t("admin.loadError")
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBeneficiaries();
  }, []);

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleResetFilters = () => {
    setFilters({
      search: "",
      status: "",
      category: "",
      state: "",
      district: "",
    });
  };

  const filteredBeneficiaries = beneficiaries.filter((item) => {
    if (filters.status) {
      const wantActive = filters.status === "ACTIVE";
      const isActive = item.active !== false;
      if (wantActive && !isActive) return false;
      if (!wantActive && isActive) return false;
    }
    if (filters.category && (!item.category || !item.category.toLowerCase().includes(filters.category.toLowerCase()))) {
      return false;
    }
    if (filters.state && (!item.state || !item.state.toLowerCase().includes(filters.state.toLowerCase()))) {
      return false;
    }
    if (filters.district && (!item.district || !item.district.toLowerCase().includes(filters.district.toLowerCase()))) {
      return false;
    }
    if (filters.search) {
      const q = filters.search.trim().toLowerCase();
      const matchName = item.fullName && item.fullName.toLowerCase().includes(q);
      const matchEmail = item.email && item.email.toLowerCase().includes(q);
      const matchPhone = item.phone && item.phone.toLowerCase().includes(q);
      const matchDist = item.district && item.district.toLowerCase().includes(q);
      const matchState = item.state && item.state.toLowerCase().includes(q);
      const matchCat = item.category && item.category.toLowerCase().includes(q);
      if (!matchName && !matchEmail && !matchPhone && !matchDist && !matchState && !matchCat) {
        return false;
      }
    }
    return true;
  });

  const sortedBeneficiaries = useMemo(() => {
    return [...filteredBeneficiaries].sort((a, b) =>
      sortDir === "desc" ? (b.id || 0) - (a.id || 0) : (a.id || 0) - (b.id || 0)
    );
  }, [filteredBeneficiaries, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedBeneficiaries.length / BEN_PAGE_SIZE));
  const pagedBeneficiaries = sortedBeneficiaries.slice(
    page * BEN_PAGE_SIZE,
    (page + 1) * BEN_PAGE_SIZE
  );

  useEffect(() => {
    setPage(0);
  }, [filters, sortDir]);

  const activeCount = beneficiaries.filter((b) => b.active !== false).length;
  const inactiveCount = beneficiaries.length - activeCount;
  const statesCount = new Set(
    beneficiaries.map((b) => b.state?.trim()).filter(Boolean)
  ).size;

  const handleViewDetails = async (id) => {
    setSelectedBeneficiary(null);
    setDetailsError("");
    setDetailsLoading(true);
    setApplications([]);
    setAppsLoading(true);
    setAppsError("");
    setExpandedAppId(null);

    try {
      const response = await getBeneficiaryById(id);
      setSelectedBeneficiary(response.data);
    } catch (err) {
      setDetailsError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          t("admin.detailsLoadError")
      );
    } finally {
      setDetailsLoading(false);
    }

    try {
      const appsRes = await getBeneficiaryApplications(id);
      setApplications(appsRes.data || []);
    } catch (err) {
      setAppsError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          t("admin.appsLoadError")
      );
    } finally {
      setAppsLoading(false);
    }
  };

  const handleToggleStatus = (beneficiary) => {
    const nextActive = beneficiary.active === false ? true : false;
    const actionLabel = nextActive ? t("common.activate").toLowerCase() : t("common.deactivate").toLowerCase();
    const name = beneficiary.fullName || t("admin.thisBeneficiary");

    setConfirmState({
      title: nextActive ? "Activate Beneficiary" : "Deactivate Beneficiary",
      message: t("admin.confirmToggleStatus", { action: actionLabel, name }),
      confirmLabel: nextActive ? t("common.activate") : t("common.deactivate"),
      variant: nextActive ? "primary" : "danger",
      onConfirm: async () => {
        setStatusUpdatingId(beneficiary.id);
        setActionError("");
        setSuccessMessage("");
        try {
          const response = await updateBeneficiaryStatus(beneficiary.id, nextActive);
          const updated = response.data;
          setBeneficiaries((current) =>
            current.map((item) => (item.id === beneficiary.id ? updated : item))
          );
          if (selectedBeneficiary?.id === beneficiary.id) {
            setSelectedBeneficiary(updated);
          }
          setSuccessMessage(
            t("admin.statusUpdated", {
              name,
              status: nextActive ? t("common.active") : t("common.inactive"),
            })
          );
        } catch (err) {
          setActionError(
            err.response?.data?.message ||
              err.response?.data?.error ||
              t("admin.statusUpdateError", { name })
          );
        } finally {
          setStatusUpdatingId(null);
          setConfirmState(null);
        }
      },
    });
  };

  const handleDelete = (beneficiary) => {
    const name = beneficiary.fullName || t("admin.thisBeneficiary");
    setConfirmState({
      title: "Delete Beneficiary Profile",
      message: t("admin.confirmDelete", { name }),
      confirmLabel: t("common.delete"),
      variant: "danger",
      onConfirm: async () => {
        setDeletingId(beneficiary.id);
        setActionError("");
        setSuccessMessage("");
        try {
          await deleteBeneficiary(beneficiary.id);
          setBeneficiaries((current) =>
            current.filter((item) => item.id !== beneficiary.id)
          );
          if (selectedBeneficiary?.id === beneficiary.id) {
            setSelectedBeneficiary(null);
            setApplications([]);
          }
          setSuccessMessage(t("admin.deletedSuccess"));
        } catch (err) {
          setActionError(
            err.response?.data?.message ||
              err.response?.data?.error ||
              t("admin.deleteError")
          );
        } finally {
          setDeletingId(null);
          setConfirmState(null);
        }
      },
    });
  };

  const handleDownloadDocument = async (appId, docId, fileName) => {
    try {
      const response = await api.get(`/applications/${appId}/documents/${docId}`, {
        responseType: "blob",
      });
      const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = blobUrl;
      link.setAttribute("download", fileName || `application-${appId}-doc-${docId}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      alert(
        t("admin.downloadError", {
          reason: err.response?.data?.message || err.message,
        })
      );
    }
  };

  return (
    <div className="admin-dashboard">
      <div className="admin-dashboard__main">
        <section aria-labelledby="beneficiaries-heading">
          <div className="admin-dashboard__section-heading">
            <div>
              <h2 id="beneficiaries-heading">{t("admin.beneficiariesTitle")}</h2>
              <p>{t("admin.beneficiariesSubtitle")}</p>
            </div>
            <button
              className="ui-btn"
              type="button"
              onClick={loadBeneficiaries}
              disabled={loading}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {loading ? t("common.loading") : t("common.refresh")}
            </button>
          </div>

          <div className="ui-kpi-grid" style={{ marginBottom: "20px" }}>
            <KpiCard label="Total Beneficiaries" value={beneficiaries.length} icon={UsersRound} />
            <KpiCard label="Active Accounts" value={activeCount} icon={UserCheck} tone="success" />
            <KpiCard label="Inactive Accounts" value={inactiveCount} icon={UserX} tone="error" />
            <KpiCard label="States Represented" value={statesCount} icon={ShieldCheck} />
          </div>

          {error && (
            <div className="admin-dashboard__notice admin-dashboard__notice--error" role="alert">
              <span>{error}</span>
              <button
                className="admin-dashboard__secondary-button"
                type="button"
                onClick={loadBeneficiaries}
                disabled={loading}
              >
                {t("common.tryAgain")}
              </button>
            </div>
          )}
          {actionError && (
            <p className="admin-dashboard__notice admin-dashboard__notice--error" role="alert">
              {actionError}
            </p>
          )}
          {successMessage && (
            <p className="admin-dashboard__notice admin-dashboard__notice--success" role="status">
              {successMessage}
            </p>
          )}

          <div className="admin-dashboard__filters">
            <input
              type="text"
              className="admin-dashboard__filter-input"
              placeholder={t("admin.searchPlaceholder")}
              value={filters.search}
              onChange={(e) => handleFilterChange("search", e.target.value)}
            />
            <select
              className="admin-dashboard__filter-select"
              value={filters.status}
              onChange={(e) => handleFilterChange("status", e.target.value)}
            >
              <option value="">{t("admin.allStatuses")}</option>
              <option value="ACTIVE">{t("common.active")}</option>
              <option value="INACTIVE">{t("common.inactive")}</option>
            </select>
            <input
              type="text"
              className="admin-dashboard__filter-input"
              placeholder={t("admin.filterCategoryPlaceholder")}
              value={filters.category}
              onChange={(e) => handleFilterChange("category", e.target.value)}
            />
            <input
              type="text"
              className="admin-dashboard__filter-input"
              placeholder={t("admin.filterStatePlaceholder")}
              value={filters.state}
              onChange={(e) => handleFilterChange("state", e.target.value)}
            />
            <input
              type="text"
              className="admin-dashboard__filter-input"
              placeholder={t("admin.filterDistrictPlaceholder")}
              value={filters.district}
              onChange={(e) => handleFilterChange("district", e.target.value)}
            />
            {(filters.search || filters.status || filters.category || filters.state || filters.district) && (
              <button
                className="admin-dashboard__secondary-button"
                type="button"
                onClick={handleResetFilters}
              >
                {t("common.clearFilters")}
              </button>
            )}
          </div>

          <div className="admin-dashboard__table-wrap">
            <table className="admin-dashboard__table">
              <thead>
                <tr>
                  <th scope="col">
                    <button
                      type="button"
                      style={{ display: "inline-flex", alignItems: "center", gap: "4px", border: 0, background: "transparent", font: "inherit", color: "inherit", cursor: "pointer", padding: 0 }}
                      onClick={() => setSortDir((d) => (d === "desc" ? "asc" : "desc"))}
                    >
                      {t("admin.colId")}
                      <ArrowUpDown size={13} aria-hidden="true" />
                    </button>
                  </th>
                  <th scope="col">{t("admin.colName")}</th>
                  <th scope="col">{t("admin.colEmail")}</th>
                  <th scope="col">{t("admin.colPhone")}</th>
                  <th scope="col">{t("admin.colLocation")}</th>
                  <th scope="col">{t("admin.colCategory")}</th>
                  <th scope="col">{t("admin.colStatus")}</th>
                  <th scope="col">{t("admin.colRegistered")}</th>
                  <th scope="col">{t("admin.colActions")}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td className="admin-dashboard__table-message" colSpan="9">
                      {t("admin.loadingBeneficiaries")}
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td className="admin-dashboard__table-message" colSpan="9">
                      {t("admin.couldNotLoad")}
                    </td>
                  </tr>
                ) : filteredBeneficiaries.length === 0 ? (
                  <tr>
                    <td className="admin-dashboard__table-message" colSpan="9">
                      {t("admin.emptyBeneficiaries")}
                    </td>
                  </tr>
                ) : (
                  pagedBeneficiaries.map((beneficiary) => (
                    <tr key={beneficiary.id}>
                      <td>#{beneficiary.id}</td>
                      <td><strong>{beneficiary.fullName || "—"}</strong></td>
                      <td>{beneficiary.email || "—"}</td>
                      <td>{beneficiary.phone || "—"}</td>
                      <td>
                        {beneficiary.district ? `${beneficiary.district}, ` : ""}
                        {beneficiary.state || "—"}
                      </td>
                      <td>
                        {beneficiary.category
                          ? translateEnum(t, "beneficiaryCategory", beneficiary.category, beneficiary.category)
                          : "—"}
                      </td>
                      <td>
                        <StatusBadge status={beneficiary.active !== false ? "ACTIVE" : "INACTIVE"}>
                          {beneficiary.active !== false ? t("common.active") : t("common.inactive")}
                        </StatusBadge>
                      </td>
                      <td>
                        {formatLocalizedDate(beneficiary.registrationDate, i18n.language)}
                      </td>
                      <td>
                        <div className="admin-dashboard__actions">
                          <button
                            className="admin-dashboard__secondary-button"
                            type="button"
                            onClick={() => handleViewDetails(beneficiary.id)}
                          >
                            {t("common.viewDetails")}
                          </button>
                          <button
                            className={`admin-dashboard__secondary-button ${
                              beneficiary.active !== false
                                ? "admin-dashboard__status-btn--deactivate"
                                : "admin-dashboard__status-btn--activate"
                            }`}
                            type="button"
                            onClick={() => handleToggleStatus(beneficiary)}
                            disabled={statusUpdatingId === beneficiary.id}
                          >
                            {statusUpdatingId === beneficiary.id
                              ? t("common.updating")
                              : beneficiary.active !== false
                                ? t("common.deactivate")
                                : t("common.activate")}
                          </button>
                          <button
                            className="admin-dashboard__delete-button"
                            type="button"
                            onClick={() => handleDelete(beneficiary)}
                            disabled={deletingId === beneficiary.id}
                          >
                            {deletingId === beneficiary.id
                              ? t("common.deleting")
                              : t("common.delete")}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {!loading && !error && (
            <PaginationBar
              page={page}
              totalPages={totalPages}
              totalItems={sortedBeneficiaries.length}
              pageSize={BEN_PAGE_SIZE}
              onPageChange={setPage}
            />
          )}
        </section>

        {(detailsLoading || detailsError || selectedBeneficiary) && (
          <section
            className="admin-dashboard__details"
            aria-labelledby="beneficiary-details-heading"
            aria-live="polite"
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              <h2 id="beneficiary-details-heading" style={{ margin: 0 }}>
                {t("admin.profileHeading", {
                  name: selectedBeneficiary?.fullName || t("admin.detailsFallback"),
                })}
              </h2>
              {selectedBeneficiary && (
                <button
                  className={`admin-dashboard__secondary-button ${
                    selectedBeneficiary.active !== false
                      ? "admin-dashboard__status-btn--deactivate"
                      : "admin-dashboard__status-btn--activate"
                  }`}
                  type="button"
                  onClick={() => handleToggleStatus(selectedBeneficiary)}
                  disabled={statusUpdatingId === selectedBeneficiary.id}
                >
                  {statusUpdatingId === selectedBeneficiary.id
                    ? t("common.updating")
                    : selectedBeneficiary.active !== false
                      ? t("admin.deactivateAccount")
                      : t("admin.activateAccount")}
                </button>
              )}
            </div>
            {detailsLoading && <p>{t("admin.loadingDetails")}</p>}
            {detailsError && (
              <p className="admin-dashboard__notice admin-dashboard__notice--error" role="alert">
                {detailsError}
              </p>
            )}
            {selectedBeneficiary && (
              <>
                <dl className="admin-dashboard__details-grid">
                  <div>
                    <dt>{t("admin.beneficiaryId")}</dt>
                    <dd>#{selectedBeneficiary.id}</dd>
                  </div>
                  <div>
                    <dt>{t("admin.fullName")}</dt>
                    <dd><strong>{selectedBeneficiary.fullName || "—"}</strong></dd>
                  </div>
                  <div>
                    <dt>{t("admin.accountStatus")}</dt>
                    <dd>
                      <span
                        className={`admin-dashboard__status-badge ${
                          selectedBeneficiary.active !== false
                            ? "admin-dashboard__status-badge--active"
                            : "admin-dashboard__status-badge--inactive"
                        }`}
                      >
                        {selectedBeneficiary.active !== false ? t("common.active") : t("common.inactive")}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>{t("admin.email")}</dt>
                    <dd>{selectedBeneficiary.email || "—"}</dd>
                  </div>
                  <div>
                    <dt>{t("admin.phone")}</dt>
                    <dd>{selectedBeneficiary.phone || "—"}</dd>
                  </div>
                  <div>
                    <dt>{t("admin.dateOfBirth")}</dt>
                    <dd>{selectedBeneficiary.dateOfBirth || "—"}</dd>
                  </div>
                  <div>
                    <dt>{t("admin.annualIncome")}</dt>
                    <dd>
                      {selectedBeneficiary.annualIncome == null
                        ? "—"
                        : `₹${selectedBeneficiary.annualIncome}`}
                    </dd>
                  </div>
                  <div>
                    <dt>{t("admin.category")}</dt>
                    <dd>
                      {selectedBeneficiary.category
                        ? translateEnum(t, "beneficiaryCategory", selectedBeneficiary.category, selectedBeneficiary.category)
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt>{t("admin.registrationDate")}</dt>
                    <dd>
                      {formatLocalizedDateTime(selectedBeneficiary.registrationDate, i18n.language)}
                    </dd>
                  </div>
                  <div>
                    <dt>{t("admin.district")}</dt>
                    <dd>{selectedBeneficiary.district || "—"}</dd>
                  </div>
                  <div>
                    <dt>{t("admin.state")}</dt>
                    <dd>{selectedBeneficiary.state || "—"}</dd>
                  </div>
                  <div>
                    <dt>{t("admin.address")}</dt>
                    <dd>{selectedBeneficiary.address || "—"}</dd>
                  </div>
                </dl>

                <div className="admin-dashboard__apps-section">
                  <h3>{t("admin.appHistoryHeading", { count: applications.length })}</h3>
                  {appsLoading && <p>{t("admin.loadingAppHistory")}</p>}
                  {appsError && (
                    <p className="admin-dashboard__notice admin-dashboard__notice--error" role="alert">
                      {appsError}
                    </p>
                  )}
                  {!appsLoading && !appsError && applications.length === 0 && (
                    <p style={{ color: "var(--color-text-muted)" }}>
                      {t("admin.noApplications")}
                    </p>
                  )}
                  {!appsLoading && applications.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                      {applications.map((app) => (
                        <div key={app.id} className="admin-dashboard__app-card">
                          <div className="admin-dashboard__app-header">
                            <div>
                              <strong style={{ fontSize: "1.05rem" }}>
                                {t("admin.applicationTitle", {
                                  id: app.id,
                                  scheme: app.schemeName || t("admin.schemeFallback", { id: app.schemeId }),
                                })}
                              </strong>
                              <div style={{ fontSize: "0.85rem", color: "var(--color-text-muted)", marginTop: "4px" }}>
                                {t("admin.requestedLabel")} <strong>₹{app.requestedAmount}</strong> | {t("admin.submittedLabel")}{" "}
                                {app.submittedAt
                                  ? formatLocalizedDate(app.submittedAt, i18n.language)
                                  : t("common.draft")}{" "}
                                | {t("admin.stageLabel")}{" "}
                                <strong>
                                  {app.workflowStage
                                    ? translateEnum(t, "officerLevel", app.workflowStage, app.workflowStage)
                                    : "—"}
                                </strong>
                                {app.assignedOfficerName && ` | ${t("admin.assignedLabel")} ${app.assignedOfficerName}`}
                              </div>
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                              <span
                                style={{
                                  padding: "4px 10px",
                                  borderRadius: "999px",
                                  fontSize: "0.8rem",
                                  fontWeight: 600,
                                  background: app.status === "APPROVED" ? "#d1fae5" : app.status === "REJECTED" ? "#fee2e2" : "#fef3c7",
                                  color: app.status === "APPROVED" ? "#065f46" : app.status === "REJECTED" ? "#991b1b" : "#92400e",
                                }}
                              >
                                {translateEnum(t, "applicationStatus", app.status)}
                              </span>
                              <button
                                className="admin-dashboard__secondary-button"
                                type="button"
                                onClick={() => setExpandedAppId(expandedAppId === app.id ? null : app.id)}
                              >
                                {expandedAppId === app.id ? t("common.hideDetails") : t("admin.viewDetailsDocs")}
                              </button>
                            </div>
                          </div>

                          {expandedAppId === app.id && (
                            <div style={{ marginTop: "14px", paddingTop: "12px", borderTop: "1px dashed var(--color-outline-variant)" }}>
                              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "14px", marginBottom: "14px" }}>
                                <div>
                                  <span style={{ fontSize: "0.8rem", color: "var(--color-text-muted)", display: "block" }}>
                                    {t("admin.eligibilityEvalLabel")}
                                  </span>
                                  {app.eligibilityEvaluation ? (
                                    <span>
                                      {t("admin.scoreSummary")}{" "}
                                      <strong>{app.eligibilityEvaluation.pointsEarned ?? 0} / {app.eligibilityEvaluation.maximumAvailablePoints ?? 0}</strong> ({app.eligibilityEvaluation.scoreOutOf100 ?? 0}% · {t("admin.minLabel")}{" "}
                                      {app.eligibilityEvaluation.minimumEligibilityScore ?? `${app.eligibilityThreshold ?? "—"}%`}) –{" "}
                                      <strong style={{ color: app.eligibilityEvaluation.eligibilityStatus === "READY_FOR_VERIFICATION" ? "#059669" : "#dc2626" }}>
                                        {translateEnum(t, "eligibilityStatus", app.eligibilityEvaluation.eligibilityStatus)}
                                      </strong>
                                    </span>
                                  ) : (
                                    <span>{t("admin.evalPending")}</span>
                                  )}
                                </div>
                                <div>
                                  <span style={{ fontSize: "0.8rem", color: "var(--color-text-muted)", display: "block" }}>
                                    {t("admin.routingEscalationLabel")}
                                  </span>
                                  <span>
                                    {t("admin.priorityLabel")}{" "}
                                    <strong>{translateEnum(t, "priority", app.routingPriority || "NORMAL")}</strong> | {t("admin.escalatedLabel")}{" "}
                                    <strong>{app.escalated ? t("common.yes") : t("common.no")}</strong>
                                  </span>
                                </div>
                              </div>

                              {app.documents && app.documents.length > 0 && (
                                <div style={{ marginBottom: "12px" }}>
                                  <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--color-text-muted)", display: "block", marginBottom: "6px" }}>
                                    {t("admin.uploadedDocsCount", { count: app.documents.length })}
                                  </span>
                                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                                    {app.documents.map((doc) => (
                                      <button
                                        key={doc.id}
                                        type="button"
                                        className="admin-dashboard__doc-badge"
                                        onClick={() => handleDownloadDocument(app.id, doc.id, doc.fileName)}
                                        title={t("admin.clickToDownload")}
                                      >
                                        📥 {doc.fileName} ({(doc.fileSize / 1024).toFixed(1)} {t("common.kb")})
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {app.verificationHistory && app.verificationHistory.length > 0 && (
                                <div>
                                  <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--color-text-muted)", display: "block", marginBottom: "6px" }}>
                                    {t("admin.decisionHistoryTitle")}
                                  </span>
                                  <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "0.85rem" }}>
                                    {app.verificationHistory.map((item, idx) => (
                                      <li key={idx} style={{ marginBottom: "4px" }}>
                                        {t("admin.decisionHistoryItem", {
                                          stage: translateEnum(t, "officerLevelShort", item.stage, item.stage),
                                          action: translateEnum(t, "decision", item.action, item.action),
                                          actor: item.actorName || t("common.system"),
                                          date: formatLocalizedDateTime(item.createdAt, i18n.language),
                                        })}
                                        {item.remarks && ` — "${item.remarks}"`}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        )}
      </div>

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title || ""}
        message={confirmState?.message || ""}
        confirmLabel={confirmState?.confirmLabel || "Confirm"}
        variant={confirmState?.variant || "primary"}
        busy={Boolean(deletingId || statusUpdatingId)}
        onConfirm={() => confirmState?.onConfirm?.()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}

export default AdminDashboard;
