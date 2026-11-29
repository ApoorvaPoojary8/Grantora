import { useEffect, useState } from "react";
import {
  deleteBeneficiary,
  getBeneficiaries,
  getBeneficiaryById,
  updateBeneficiaryStatus,
  getBeneficiaryApplications,
} from "../services/beneficiaryService";
import api from "../services/api";
import "../styles/AdminDashboard.css";

function AdminDashboard() {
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
          "Unable to load beneficiaries."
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
          "Unable to load beneficiary details."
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
          "Unable to load application history for this beneficiary."
      );
    } finally {
      setAppsLoading(false);
    }
  };

  const handleToggleStatus = async (beneficiary) => {
    const nextActive = beneficiary.active === false ? true : false;
    const actionLabel = nextActive ? "activate" : "deactivate";
    const name = beneficiary.fullName || "this beneficiary";

    if (!window.confirm(`Are you sure you want to ${actionLabel} ${name}?`)) {
      return;
    }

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
        `Beneficiary ${name} is now ${nextActive ? "Active" : "Inactive"}.`
      );
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          `Unable to update status for ${name}.`
      );
    } finally {
      setStatusUpdatingId(null);
    }
  };

  const handleDelete = async (beneficiary) => {
    const name = beneficiary.fullName || "this beneficiary";
    if (
      !window.confirm(
        `Delete the profile for ${name}? This action cannot be undone.`
      )
    ) {
      return;
    }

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
      setSuccessMessage("Beneficiary profile deleted successfully.");
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Unable to delete beneficiary profile."
      );
    } finally {
      setDeletingId(null);
    }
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
      alert("Unable to download document: " + (err.response?.data?.message || err.message));
    }
  };

  return (
    <div className="admin-dashboard">
      <div className="admin-dashboard__main">
        <section aria-labelledby="beneficiaries-heading">
          <div className="admin-dashboard__section-heading">
            <div>
              <h2 id="beneficiaries-heading">Beneficiaries</h2>
              <p>View, search, filter, and manage registered beneficiary profiles and verification status.</p>
            </div>
            <button
              className="admin-dashboard__secondary-button"
              type="button"
              onClick={loadBeneficiaries}
              disabled={loading}
            >
              {loading ? "Loading..." : "Refresh"}
            </button>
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
                Try again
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
              placeholder="Search by name, email, phone, district, state..."
              value={filters.search}
              onChange={(e) => handleFilterChange("search", e.target.value)}
            />
            <select
              className="admin-dashboard__filter-select"
              value={filters.status}
              onChange={(e) => handleFilterChange("status", e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
            <input
              type="text"
              className="admin-dashboard__filter-input"
              placeholder="Filter by category..."
              value={filters.category}
              onChange={(e) => handleFilterChange("category", e.target.value)}
            />
            <input
              type="text"
              className="admin-dashboard__filter-input"
              placeholder="Filter by state..."
              value={filters.state}
              onChange={(e) => handleFilterChange("state", e.target.value)}
            />
            <input
              type="text"
              className="admin-dashboard__filter-input"
              placeholder="Filter by district..."
              value={filters.district}
              onChange={(e) => handleFilterChange("district", e.target.value)}
            />
            {(filters.search || filters.status || filters.category || filters.state || filters.district) && (
              <button
                className="admin-dashboard__secondary-button"
                type="button"
                onClick={handleResetFilters}
              >
                Clear Filters
              </button>
            )}
          </div>

          <div className="admin-dashboard__table-wrap">
            <table className="admin-dashboard__table">
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">Phone</th>
                  <th scope="col">Location</th>
                  <th scope="col">Category</th>
                  <th scope="col">Status</th>
                  <th scope="col">Registered</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td className="admin-dashboard__table-message" colSpan="9">
                      Loading beneficiaries...
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td className="admin-dashboard__table-message" colSpan="9">
                      Beneficiaries could not be loaded.
                    </td>
                  </tr>
                ) : filteredBeneficiaries.length === 0 ? (
                  <tr>
                    <td className="admin-dashboard__table-message" colSpan="9">
                      No registered beneficiaries found matching criteria.
                    </td>
                  </tr>
                ) : (
                  filteredBeneficiaries.map((beneficiary) => (
                    <tr key={beneficiary.id}>
                      <td>#{beneficiary.id}</td>
                      <td><strong>{beneficiary.fullName || "—"}</strong></td>
                      <td>{beneficiary.email || "—"}</td>
                      <td>{beneficiary.phone || "—"}</td>
                      <td>
                        {beneficiary.district ? `${beneficiary.district}, ` : ""}
                        {beneficiary.state || "—"}
                      </td>
                      <td>{beneficiary.category || "—"}</td>
                      <td>
                        <span
                          className={`admin-dashboard__status-badge ${
                            beneficiary.active !== false
                              ? "admin-dashboard__status-badge--active"
                              : "admin-dashboard__status-badge--inactive"
                          }`}
                        >
                          {beneficiary.active !== false ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        {beneficiary.registrationDate
                          ? new Date(beneficiary.registrationDate).toLocaleDateString()
                          : "—"}
                      </td>
                      <td>
                        <div className="admin-dashboard__actions">
                          <button
                            className="admin-dashboard__secondary-button"
                            type="button"
                            onClick={() => handleViewDetails(beneficiary.id)}
                          >
                            View details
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
                              ? "Updating..."
                              : beneficiary.active !== false
                                ? "Deactivate"
                                : "Activate"}
                          </button>
                          <button
                            className="admin-dashboard__delete-button"
                            type="button"
                            onClick={() => handleDelete(beneficiary)}
                            disabled={deletingId === beneficiary.id}
                          >
                            {deletingId === beneficiary.id
                              ? "Deleting..."
                              : "Delete"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {(detailsLoading || detailsError || selectedBeneficiary) && (
          <section
            className="admin-dashboard__details"
            aria-labelledby="beneficiary-details-heading"
            aria-live="polite"
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 id="beneficiary-details-heading" style={{ margin: 0 }}>
                Beneficiary Profile: {selectedBeneficiary?.fullName || "Details"}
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
                    ? "Updating..."
                    : selectedBeneficiary.active !== false
                      ? "Deactivate Account"
                      : "Activate Account"}
                </button>
              )}
            </div>
            {detailsLoading && <p>Loading beneficiary details...</p>}
            {detailsError && (
              <p className="admin-dashboard__notice admin-dashboard__notice--error" role="alert">
                {detailsError}
              </p>
            )}
            {selectedBeneficiary && (
              <>
                <dl className="admin-dashboard__details-grid">
                  <div>
                    <dt>Beneficiary ID</dt>
                    <dd>#{selectedBeneficiary.id}</dd>
                  </div>
                  <div>
                    <dt>Full Name</dt>
                    <dd><strong>{selectedBeneficiary.fullName || "—"}</strong></dd>
                  </div>
                  <div>
                    <dt>Account Status</dt>
                    <dd>
                      <span
                        className={`admin-dashboard__status-badge ${
                          selectedBeneficiary.active !== false
                            ? "admin-dashboard__status-badge--active"
                            : "admin-dashboard__status-badge--inactive"
                        }`}
                      >
                        {selectedBeneficiary.active !== false ? "Active" : "Inactive"}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>Email</dt>
                    <dd>{selectedBeneficiary.email || "—"}</dd>
                  </div>
                  <div>
                    <dt>Phone</dt>
                    <dd>{selectedBeneficiary.phone || "—"}</dd>
                  </div>
                  <div>
                    <dt>Date of birth</dt>
                    <dd>{selectedBeneficiary.dateOfBirth || "—"}</dd>
                  </div>
                  <div>
                    <dt>Annual income</dt>
                    <dd>
                      {selectedBeneficiary.annualIncome == null
                        ? "—"
                        : `₹${selectedBeneficiary.annualIncome}`}
                    </dd>
                  </div>
                  <div>
                    <dt>Category</dt>
                    <dd>{selectedBeneficiary.category || "—"}</dd>
                  </div>
                  <div>
                    <dt>Registration Date</dt>
                    <dd>
                      {selectedBeneficiary.registrationDate
                        ? new Date(selectedBeneficiary.registrationDate).toLocaleString()
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt>District</dt>
                    <dd>{selectedBeneficiary.district || "—"}</dd>
                  </div>
                  <div>
                    <dt>State</dt>
                    <dd>{selectedBeneficiary.state || "—"}</dd>
                  </div>
                  <div>
                    <dt>Address</dt>
                    <dd>{selectedBeneficiary.address || "—"}</dd>
                  </div>
                </dl>

                <div className="admin-dashboard__apps-section">
                  <h3>Application History & Verification Status ({applications.length})</h3>
                  {appsLoading && <p>Loading application history...</p>}
                  {appsError && (
                    <p className="admin-dashboard__notice admin-dashboard__notice--error" role="alert">
                      {appsError}
                    </p>
                  )}
                  {!appsLoading && !appsError && applications.length === 0 && (
                    <p style={{ color: "var(--color-text-muted)" }}>
                      This beneficiary has not submitted any grant applications yet.
                    </p>
                  )}
                  {!appsLoading && applications.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                      {applications.map((app) => (
                        <div key={app.id} className="admin-dashboard__app-card">
                          <div className="admin-dashboard__app-header">
                            <div>
                              <strong style={{ fontSize: "1.05rem" }}>
                                Application #{app.id} – {app.schemeName || `Scheme #${app.schemeId}`}
                              </strong>
                              <div style={{ fontSize: "0.85rem", color: "var(--color-text-muted)", marginTop: "4px" }}>
                                Requested: <strong>₹{app.requestedAmount}</strong> | Submitted:{" "}
                                {app.submittedAt ? new Date(app.submittedAt).toLocaleDateString() : "Draft"} | Stage:{" "}
                                <strong>{app.workflowStage || "—"}</strong>
                                {app.assignedOfficerName && ` | Assigned: ${app.assignedOfficerName}`}
                              </div>
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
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
                                {app.status}
                              </span>
                              <button
                                className="admin-dashboard__secondary-button"
                                type="button"
                                onClick={() => setExpandedAppId(expandedAppId === app.id ? null : app.id)}
                              >
                                {expandedAppId === app.id ? "Hide Details" : "View Details & Docs"}
                              </button>
                            </div>
                          </div>

                          {expandedAppId === app.id && (
                            <div style={{ marginTop: "14px", paddingTop: "12px", borderTop: "1px dashed var(--color-outline-variant)" }}>
                              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "14px", marginBottom: "14px" }}>
                                <div>
                                  <span style={{ fontSize: "0.8rem", color: "var(--color-text-muted)", display: "block" }}>
                                    Eligibility Evaluation:
                                  </span>
                                  {app.eligibilityEvaluation ? (
                                    <span>
                                      Score: <strong>{app.eligibilityEvaluation.pointsEarned ?? 0} / {app.eligibilityEvaluation.maximumAvailablePoints ?? 0}</strong> ({app.eligibilityEvaluation.scoreOutOf100 ?? 0}% · Min:{" "}
                                      {app.eligibilityEvaluation.minimumEligibilityScore ?? `${app.eligibilityThreshold ?? "—"}%`}) –{" "}
                                      <strong style={{ color: app.eligibilityEvaluation.eligibilityStatus === "READY_FOR_VERIFICATION" ? "#059669" : "#dc2626" }}>
                                        {app.eligibilityEvaluation.eligibilityStatus}
                                      </strong>
                                    </span>
                                  ) : (
                                    <span>Evaluation pending</span>
                                  )}
                                </div>
                                <div>
                                  <span style={{ fontSize: "0.8rem", color: "var(--color-text-muted)", display: "block" }}>
                                    Routing Priority & Escalation:
                                  </span>
                                  <span>
                                    Priority: <strong>{app.routingPriority || "NORMAL"}</strong> | Escalated:{" "}
                                    <strong>{app.escalated ? "YES" : "NO"}</strong>
                                  </span>
                                </div>
                              </div>

                              {app.documents && app.documents.length > 0 && (
                                <div style={{ marginBottom: "12px" }}>
                                  <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--color-text-muted)", display: "block", marginBottom: "6px" }}>
                                    Uploaded Documents ({app.documents.length}):
                                  </span>
                                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                                    {app.documents.map((doc) => (
                                      <button
                                        key={doc.id}
                                        type="button"
                                        className="admin-dashboard__doc-badge"
                                        onClick={() => handleDownloadDocument(app.id, doc.id, doc.fileName)}
                                        title="Click to download document"
                                      >
                                        📥 {doc.fileName} ({(doc.fileSize / 1024).toFixed(1)} KB)
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {app.verificationHistory && app.verificationHistory.length > 0 && (
                                <div>
                                  <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--color-text-muted)", display: "block", marginBottom: "6px" }}>
                                    Verification Decision History:
                                  </span>
                                  <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "0.85rem" }}>
                                    {app.verificationHistory.map((item, idx) => (
                                      <li key={idx} style={{ marginBottom: "4px" }}>
                                        <strong>{item.stage}</strong>: Action <strong>{item.action}</strong> by{" "}
                                        {item.actorName || "System"} on {new Date(item.createdAt).toLocaleString()}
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
    </div>
  );
}

export default AdminDashboard;
