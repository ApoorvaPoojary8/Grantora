import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, RefreshCw, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import api from "../services/api";
import {
  assignApplicationOfficer,
  downloadApplicationDocument,
  escalateApplication,
  getVerificationHistory,
  getVerificationQueue,
  submitVerificationDecision,
} from "../services/grantApplicationService";
import {
  formatINR,
  formatLocalizedDateTime,
  translateEnum,
} from "../i18n/helpers";
import "../styles/VerificationWorkflow.css";

const emptyOfficer = {
  fullName: "",
  email: "",
  password: "",
  phone: "",
  officerLevel: "FIELD",
  jurisdictionState: "",
  jurisdictionDistrict: "",
};

const emptyRule = {
  minimumScore: "0",
  maximumScore: "100",
  minimumAmount: "0",
  maximumAmount: "",
  priority: "NORMAL",
  stateApprovalRequired: true,
};

function messageFrom(error, fallback) {
  return error.response?.data?.message || error.response?.data?.error || fallback;
}

function VerificationWorkflow({ historyOnly = false }) {
  const { t, i18n } = useTranslation();
  const role = localStorage.getItem("role");
  const isAdmin = role === "ADMIN";
  const [applications, setApplications] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [rules, setRules] = useState([]);
  const [selected, setSelected] = useState(null);
  const [decision, setDecision] = useState("");
  const [remarks, setRemarks] = useState("");
  const [checklist, setChecklist] = useState({
    identityVerified: false,
    addressVerified: false,
    documentsVerified: false,
    applicationDetailsVerified: false,
  });
  const [officerForm, setOfficerForm] = useState(emptyOfficer);
  const [ruleForm, setRuleForm] = useState(emptyRule);
  const [editingOfficer, setEditingOfficer] = useState(null);
  const [editingRule, setEditingRule] = useState(null);
  const [assignmentOfficerId, setAssignmentOfficerId] = useState("");
  const [documentPreview, setDocumentPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const applicationRequest = historyOnly
        ? getVerificationHistory()
        : getVerificationQueue();
      const tasks = [applicationRequest];
      if (isAdmin) {
        tasks.push(api.get("/users"), api.get("/verification/routing-rules"));
      }
      const [applicationsResponse, usersResponse, rulesResponse] =
        await Promise.all(tasks);
      setApplications(applicationsResponse.data);
      if (isAdmin) {
        setOfficers(
          usersResponse.data.filter(
            (user) => user.role === "OFFICER"
          )
        );
        setRules(rulesResponse.data);
      }
    } catch (requestError) {
      setError(messageFrom(requestError, t("verification.loadError")));
    } finally {
      setLoading(false);
    }
  }, [historyOnly, isAdmin, t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(
    () => () => {
      if (documentPreview?.url) URL.revokeObjectURL(documentPreview.url);
    },
    [documentPreview?.url]
  );

  const selectedStage = selected?.workflowStage;
  const canDecide =
    selected &&
    !historyOnly &&
    (isAdmin
      ? selectedStage === "STATE"
      : selected.assignedOfficerId === Number(localStorage.getItem("userId")));
  const assignableOfficers = selected
    ? officers.filter((officer) =>
        officer.active !== false &&
        officer.officerLevel === selected.workflowStage &&
        (officer.jurisdictionState || "").trim().toLowerCase() ===
          (selected.beneficiaryDetails?.state || "").trim().toLowerCase() &&
        (selected.workflowStage === "STATE" ||
          (officer.jurisdictionDistrict || "").trim().toLowerCase() ===
            (selected.beneficiaryDetails?.district || "").trim().toLowerCase())
      )
    : [];
  const decisions = useMemo(() => {
    if (selectedStage === "FIELD") return ["VERIFIED", "NEEDS_CORRECTION", "REJECTED"];
    if (selectedStage === "DISTRICT") return ["APPROVED", "NEEDS_CORRECTION", "REJECTED"];
    if (selectedStage === "STATE") return ["APPROVED", "REJECTED"];
    return [];
  }, [selectedStage]);

  const handleDecision = async (event) => {
    event.preventDefault();
    if (!selected || !decision) return;
    const decisionLabel = translateEnum(t, "decision", decision);
    if (
      !window.confirm(
        t("verification.confirmDecision", {
          decision: decisionLabel,
          id: selected.id,
        })
      )
    ) {
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await submitVerificationDecision(selected.id, {
        decision,
        remarks,
        ...(selectedStage === "FIELD" ? checklist : {}),
      });
      setNotice(
        t("verification.decisionUpdated", {
          id: selected.id,
          decision: decisionLabel,
        })
      );
      setSelected(null);
      setDecision("");
      setRemarks("");
      setChecklist({
        identityVerified: false,
        addressVerified: false,
        documentsVerified: false,
        applicationDetailsVerified: false,
      });
      await loadData();
    } catch (requestError) {
      setError(messageFrom(requestError, t("verification.decisionError")));
    } finally {
      setSaving(false);
    }
  };

  const handleEscalation = async (application) => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await escalateApplication(application.id);
      setNotice(t("verification.escalatedNotice", { id: application.id }));
      setSelected(null);
      await loadData();
    } catch (requestError) {
      setError(messageFrom(requestError, t("verification.escalateError")));
    } finally {
      setSaving(false);
    }
  };

  const handleAssignment = async (event) => {
    event.preventDefault();
    if (!selected || !assignmentOfficerId) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await assignApplicationOfficer(selected.id, Number(assignmentOfficerId));
      setNotice(t("verification.assignedNotice", { id: selected.id }));
      setSelected(null);
      await loadData();
    } catch (requestError) {
      setError(messageFrom(requestError, t("verification.assignError")));
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async (application, document) => {
    setError("");
    try {
      const response = await downloadApplicationDocument(application.id, document.id);
      const url = URL.createObjectURL(response.data);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = document.fileName;
      link.click();
      URL.revokeObjectURL(url);
    } catch (requestError) {
      setError(messageFrom(requestError, t("verification.downloadError")));
    }
  };

  const handlePreview = async (application, document) => {
    setError("");
    try {
      const response = await downloadApplicationDocument(application.id, document.id);
      setDocumentPreview({
        url: URL.createObjectURL(response.data),
        contentType: document.contentType,
        fileName: document.fileName,
      });
    } catch (requestError) {
      setError(messageFrom(requestError, t("verification.viewError")));
    }
  };

  const handleOfficerCreate = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await api.post("/users", {
        ...officerForm,
        role: "OFFICER",
        active: true,
        jurisdictionDistrict:
          officerForm.officerLevel === "STATE"
            ? null
            : officerForm.jurisdictionDistrict,
      });
      setOfficerForm(emptyOfficer);
      setNotice(t("verification.officerCreated"));
      await loadData();
    } catch (requestError) {
      setError(messageFrom(requestError, t("verification.officerCreateError")));
    } finally {
      setSaving(false);
    }
  };

  const handleOfficerUpdate = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await api.put(`/users/${editingOfficer.id}`, {
        ...editingOfficer,
        role: "OFFICER",
        password: undefined,
        jurisdictionDistrict:
          editingOfficer.officerLevel === "STATE"
            ? null
            : editingOfficer.jurisdictionDistrict,
      });
      setEditingOfficer(null);
      setNotice(t("verification.officerUpdated"));
      await loadData();
    } catch (requestError) {
      setError(messageFrom(requestError, t("verification.officerUpdateError")));
    } finally {
      setSaving(false);
    }
  };

  const handleRuleCreate = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        ...ruleForm,
        minimumScore: Number(ruleForm.minimumScore),
        maximumScore: Number(ruleForm.maximumScore),
        minimumAmount: Number(ruleForm.minimumAmount),
        maximumAmount:
          ruleForm.maximumAmount === "" ? null : Number(ruleForm.maximumAmount),
        stateApprovalRequired: Boolean(ruleForm.stateApprovalRequired),
      };
      if (editingRule) {
        await api.put(`/verification/routing-rules/${editingRule.id}`, payload);
      } else {
        await api.post("/verification/routing-rules", payload);
      }
      setRuleForm(emptyRule);
      setEditingRule(null);
      setNotice(editingRule ? t("verification.ruleUpdated") : t("verification.ruleSaved"));
      await loadData();
    } catch (requestError) {
      setError(messageFrom(requestError, t("verification.ruleSaveError")));
    } finally {
      setSaving(false);
    }
  };

  const handleRuleDelete = async (ruleId) => {
    setSaving(true);
    setError("");
    try {
      await api.delete(`/verification/routing-rules/${ruleId}`);
      setNotice(t("verification.ruleDeleted"));
      await loadData();
    } catch (requestError) {
      setError(messageFrom(requestError, t("verification.ruleDeleteError")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="verification-workflow">
      <header className="verification-workflow__header">
        <div>
          <span className="verification-workflow__eyebrow">
            {isAdmin ? t("verification.adminReviewEyebrow") : t("verification.officerReviewEyebrow")}
          </span>
          <h2>
            {historyOnly ? t("verification.historyTitle") : t("verification.workflowTitle")}
          </h2>
          <p>{t("verification.subtitle")}</p>
        </div>
        <button type="button" className="verification-button" onClick={loadData} disabled={loading}>
          <RefreshCw size={16} aria-hidden="true" />
          {loading ? t("common.refreshing") : t("common.refresh")}
        </button>
      </header>

      {error && <p className="verification-alert verification-alert--error" role="alert">{error}</p>}
      {notice && <p className="verification-alert verification-alert--success" role="status">{notice}</p>}

      <div className="verification-list">
        {loading ? (
          <p className="verification-empty">{t("verification.loadingApps")}</p>
        ) : applications.length === 0 ? (
          <p className="verification-empty">
            {historyOnly ? t("verification.emptyHistory") : t("verification.emptyQueue")}
          </p>
        ) : applications.map((application) => (
          <article className="verification-card" key={application.id}>
            <div className="verification-card__main">
              <div className="verification-card__title">
                <h3>{application.schemeName}</h3>
                <span className={`verification-tag verification-tag--${(application.routingPriority || "NORMAL").toLowerCase()}`}>
                  {translateEnum(t, "priority", application.routingPriority || "NORMAL")}
                </span>
                {application.escalated && (
                  <span className="verification-tag verification-tag--escalated">
                    {t("verification.escalatedTag")}
                  </span>
                )}
              </div>
              <p>
                {t("verification.applicationMeta", {
                  id: application.id,
                  beneficiary: application.beneficiaryName,
                  amount: formatINR(application.requestedAmount, i18n.language, { maximumFractionDigits: 2 }),
                })}
              </p>
              <p>
                {translateEnum(t, "officerLevel", application.workflowStage, application.workflowStage)} ·{" "}
                {translateEnum(t, "applicationStatus", application.status)}
                {application.assignedOfficerName
                  ? ` · ${t("verification.assignedTo", { name: application.assignedOfficerName })}`
                  : ""}
              </p>
            </div>
            <button type="button" className="verification-button verification-button--primary" onClick={() => {
              setSelected(application);
              setAssignmentOfficerId(String(application.assignedOfficerId || ""));
              setDecision("");
              setRemarks("");
            }}>
              {t("verification.reviewDetails")}
            </button>
          </article>
        ))}
      </div>

      {selected && (
        <section className="verification-detail" aria-labelledby="verification-detail-title">
          <div className="verification-detail__heading">
            <div>
              <span className="verification-workflow__eyebrow">
                {t("verification.detailEyebrow", {
                  stage: translateEnum(t, "officerLevel", selected.workflowStage, selected.workflowStage),
                  id: selected.id,
                })}
              </span>
              <h3 id="verification-detail-title">{selected.schemeName}</h3>
            </div>
            <button type="button" className="verification-button" onClick={() => setSelected(null)}>
              {t("common.close")}
            </button>
          </div>

          <div className="verification-detail__grid">
            <section>
              <h4>{t("verification.identityAddressTitle")}</h4>
              <dl>
                <dt>{t("verification.name")}</dt><dd>{selected.beneficiaryName}</dd>
                <dt>{t("verification.email")}</dt><dd>{selected.beneficiaryDetails?.email || "—"}</dd>
                <dt>{t("verification.phone")}</dt><dd>{selected.beneficiaryDetails?.phone || "—"}</dd>
                <dt>{t("verification.dateOfBirth")}</dt><dd>{selected.beneficiaryDetails?.dateOfBirth || "—"}</dd>
                <dt>{t("verification.address")}</dt><dd>{selected.beneficiaryDetails?.address || "—"}</dd>
                <dt>{t("verification.districtState")}</dt><dd>{[selected.beneficiaryDetails?.district, selected.beneficiaryDetails?.state].filter(Boolean).join(", ") || "—"}</dd>
                <dt>{t("verification.categoryIncome")}</dt>
                <dd>
                  {selected.beneficiaryDetails?.category
                    ? translateEnum(t, "beneficiaryCategory", selected.beneficiaryDetails.category, selected.beneficiaryDetails.category)
                    : "—"}{" "}
                  · {formatINR(selected.beneficiaryDetails?.annualIncome, i18n.language, { maximumFractionDigits: 2 })}
                </dd>
              </dl>
            </section>
            <section>
              <h4>{t("verification.appDetailsTitle")}</h4>
              <p>{selected.applicationDetails}</p>
              <p>
                <strong>{t("verification.requestedAmount")}</strong>{" "}
                {formatINR(selected.requestedAmount, i18n.language, { maximumFractionDigits: 2 })}
              </p>
              <p>
                <strong>{t("verification.eligibility")}</strong>{" "}
                {selected.eligibilityEvaluation?.eligibilityStatus
                  ? translateEnum(t, "eligibilityStatus", selected.eligibilityEvaluation.eligibilityStatus)
                  : t("application.notEvaluated")}{" "}
                · {selected.eligibilityEvaluation?.scoreOutOf100 ?? "—"} / 100
              </p>
              <p><strong>{t("verification.eligibilityThreshold")}</strong> {selected.eligibilityThreshold ?? "—"}%</p>
              <p>{selected.eligibilityEvaluation?.explanation || t("verification.noEligibilityExplanation")}</p>
              <p>
                <strong>{t("verification.routing")}</strong>{" "}
                {translateEnum(t, "priority", selected.routingPriority || "NORMAL")}
                {selected.escalated ? ` · ${t("verification.escalatedTag")}` : ""}
              </p>
              <p>
                <strong>{t("verification.stateApproval")}</strong>{" "}
                {selected.stateApprovalRequired
                  ? t("verification.stateRequired")
                  : t("verification.stateNotRequired")}
              </p>
            </section>
            <section className="verification-detail__wide">
              <h4>{t("verification.submittedDocsTitle")}</h4>
              {selected.documents?.length ? (
                <ul className="verification-documents">
                  {selected.documents.map((document) => (
                    <li key={document.id}>
                      <span>
                        {document.fileName} · {(document.fileSize / 1024).toFixed(1)} {t("common.kb")} · {document.uploadedBy}
                      </span>
                      <button type="button" className="verification-button" onClick={() => handleDownload(selected, document)}>
                        <Download size={15} aria-hidden="true" /> {t("common.download")}
                      </button>
                      <button type="button" className="verification-button" onClick={() => handlePreview(selected, document)}>
                        {t("common.view")}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p>{t("verification.noDocsUploaded")}</p>}
              {documentPreview && (
                <section
                  className="verification-document-preview"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="verification-document-preview-title"
                >
                  <div className="verification-detail__heading">
                    <h4 id="verification-document-preview-title">{documentPreview.fileName}</h4>
                    <button
                      type="button"
                      className="verification-button"
                      onClick={() => setDocumentPreview(null)}
                    >
                      {t("common.close")}
                    </button>
                  </div>
                  {documentPreview.contentType?.startsWith("image/") ? (
                    <img src={documentPreview.url} alt={documentPreview.fileName} />
                  ) : (
                    <iframe src={documentPreview.url} title={documentPreview.fileName} />
                  )}
                </section>
              )}
            </section>
            <section className="verification-detail__wide">
              <h4>{t("verification.reviewHistoryTitle")}</h4>
              {selected.verificationHistory?.length || selected.statusHistory?.length ? (
                <ol className="verification-timeline">
                  {[
                    ...(selected.statusHistory || []).map((item) => ({
                      ...item,
                      timelineType: "status",
                    })),
                    ...(selected.verificationHistory || []).map((item) => ({
                      ...item,
                      timelineType: "verification",
                    })),
                  ]
                    .sort((left, right) =>
                      new Date(left.createdAt) - new Date(right.createdAt)
                    )
                    .map((item) => (
                      <li key={`${item.timelineType}-${item.id}`}>
                        <strong>
                          {item.timelineType === "verification"
                            ? `${translateEnum(t, "officerLevelShort", item.stage, item.stage)} · ${translateEnum(t, "decision", item.action, item.action.replaceAll("_", " "))}`
                            : item.action.replaceAll("_", " ")}
                        </strong>
                        <span>
                          {item.actorName || t("common.system")} · {formatLocalizedDateTime(item.createdAt, i18n.language)}
                          {item.previousStatus || item.newStatus
                            ? ` · ${item.previousStatus ? translateEnum(t, "applicationStatus", item.previousStatus) : "—"} → ${item.newStatus ? translateEnum(t, "applicationStatus", item.newStatus) : "—"}`
                            : ""}
                          {item.nextStage
                            ? ` · ${t("verification.nextLabel", { stage: translateEnum(t, "officerLevelShort", item.nextStage, item.nextStage) })}`
                            : ""}
                          {item.assignedOfficerName
                            ? ` · ${t("verification.assignedTo", { name: item.assignedOfficerName })}`
                            : ""}
                        </span>
                        {(item.identityVerified || item.addressVerified || item.documentsVerified || item.applicationDetailsVerified) && (
                          <span>
                            {t("verification.fieldChecksSummary", {
                              identity: item.identityVerified ? t("verification.verifiedWord") : t("verification.notVerifiedWord"),
                              address: item.addressVerified ? t("verification.verifiedWord") : t("verification.notVerifiedWord"),
                              documents: item.documentsVerified ? t("verification.reviewedWord") : t("verification.notReviewedWord"),
                              application: item.applicationDetailsVerified ? t("verification.checkedWord") : t("verification.notCheckedWord"),
                            })}
                          </span>
                        )}
                        {item.remarks && <p>{item.remarks}</p>}
                      </li>
                    ))}
                </ol>
              ) : <p>{t("verification.noReviewActions")}</p>}
            </section>
          </div>

          {canDecide && (
            <form className="verification-decision" onSubmit={handleDecision}>
              <h4>{t("verification.recordDecisionTitle")}</h4>
              {selected.workflowStage === "FIELD" && (
                <fieldset>
                  <legend>{t("verification.fieldChecklistLegend")}</legend>
                  {[
                    ["identityVerified", t("verification.checkIdentity")],
                    ["addressVerified", t("verification.checkAddress")],
                    ["documentsVerified", t("verification.checkDocuments")],
                    ["applicationDetailsVerified", t("verification.checkDetails")],
                  ].map(([key, label]) => (
                    <label key={key}>
                      <input type="checkbox" checked={checklist[key]} onChange={(event) => setChecklist((current) => ({ ...current, [key]: event.target.checked }))} />
                      {label}
                    </label>
                  ))}
                </fieldset>
              )}
              <label>
                {t("verification.decisionLabel")}
                <select required value={decision} onChange={(event) => setDecision(event.target.value)}>
                  <option value="">{t("verification.selectDecision")}</option>
                  {decisions.map((value) => (
                    <option value={value} key={value}>
                      {translateEnum(t, "decision", value)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("verification.remarksLabel")}{" "}
                {["REJECTED", "NEEDS_CORRECTION"].includes(decision) && (
                  <span>{t("verification.requiredTag")}</span>
                )}
                <textarea required={["REJECTED", "NEEDS_CORRECTION"].includes(decision)} value={remarks} onChange={(event) => setRemarks(event.target.value)} maxLength={2000} rows={3} />
              </label>
              <button type="submit" className="verification-button verification-button--primary" disabled={saving}>
                <ShieldCheck size={16} aria-hidden="true" />
                {saving ? t("common.saving") : t("verification.recordDecisionBtn")}
              </button>
              <button type="button" className="verification-button" disabled={saving} onClick={() => handleEscalation(selected)}>
                {t("verification.escalateLevelBtn")}
              </button>
            </form>
          )}
          {isAdmin && !historyOnly && selected.workflowStage !== "STATE" && (
            <p className="verification-hint">
              {t("verification.adminCannotBypass")}
              <button type="button" className="verification-button" disabled={saving} onClick={() => handleEscalation(selected)}>
                {t("verification.escalateAnotherBtn")}
              </button>
            </p>
          )}
          {isAdmin && !historyOnly && (
            <form className="verification-form" onSubmit={handleAssignment}>
              <h4>{t("verification.assignTitle")}</h4>
              <label>
                {translateEnum(t, "officerLevel", selected.workflowStage, selected.workflowStage)}
                <select
                  required
                  value={assignmentOfficerId}
                  onChange={(event) => setAssignmentOfficerId(event.target.value)}
                >
                  <option value="">{t("verification.selectActiveOfficer")}</option>
                  {assignableOfficers.map((officer) => (
                    <option key={officer.id} value={officer.id}>
                      {officer.fullName} · {officer.email}
                    </option>
                  ))}
                </select>
              </label>
              {assignableOfficers.length === 0 && (
                <p>{t("verification.noActiveOfficer")}</p>
              )}
              <button
                type="submit"
                className="verification-button"
                disabled={saving || !assignmentOfficerId}
              >
                {t("verification.saveAssignment")}
              </button>
            </form>
          )}
        </section>
      )}

      {isAdmin && !historyOnly && (
        <section className="verification-admin">
          <h3>{t("verification.officerAssignmentsTitle")}</h3>
          <p>{t("verification.officerAssignmentsDesc")}</p>
          <form className="verification-form" onSubmit={handleOfficerCreate}>
            <label>{t("verification.fullName")}<input required value={officerForm.fullName} onChange={(event) => setOfficerForm({ ...officerForm, fullName: event.target.value })} /></label>
            <label>{t("verification.email")}<input type="email" required value={officerForm.email} onChange={(event) => setOfficerForm({ ...officerForm, email: event.target.value })} /></label>
            <label>{t("verification.temporaryPassword")}<input type="password" required minLength={8} value={officerForm.password} onChange={(event) => setOfficerForm({ ...officerForm, password: event.target.value })} /></label>
            <label>{t("verification.phone")}<input value={officerForm.phone} onChange={(event) => setOfficerForm({ ...officerForm, phone: event.target.value })} /></label>
            <label>
              {t("verification.reviewLevel")}
              <select value={officerForm.officerLevel} onChange={(event) => setOfficerForm({ ...officerForm, officerLevel: event.target.value })}>
                <option value="FIELD">{translateEnum(t, "officerLevelShort", "FIELD")}</option>
                <option value="DISTRICT">{translateEnum(t, "officerLevelShort", "DISTRICT")}</option>
                <option value="STATE">{translateEnum(t, "officerLevelShort", "STATE")}</option>
              </select>
            </label>
            <label>{t("verification.state")}<input required value={officerForm.jurisdictionState} onChange={(event) => setOfficerForm({ ...officerForm, jurisdictionState: event.target.value })} /></label>
            {officerForm.officerLevel !== "STATE" && (
              <label>{t("verification.district")}<input required value={officerForm.jurisdictionDistrict} onChange={(event) => setOfficerForm({ ...officerForm, jurisdictionDistrict: event.target.value })} /></label>
            )}
            <button className="verification-button verification-button--primary" type="submit" disabled={saving}>
              {t("verification.addOfficer")}
            </button>
          </form>
          <div className="verification-admin__table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t("verification.colName")}</th>
                  <th>{t("verification.colEmail")}</th>
                  <th>{t("verification.colLevel")}</th>
                  <th>{t("verification.colJurisdiction")}</th>
                  <th>{t("verification.colAction")}</th>
                </tr>
              </thead>
              <tbody>
                {officers.map((officer) => (
                  <tr key={officer.id}>
                    <td>{officer.fullName}</td>
                    <td>{officer.email}</td>
                    <td>
                      {officer.officerLevel
                        ? translateEnum(t, "officerLevelShort", officer.officerLevel, officer.officerLevel)
                        : t("common.unassigned")}
                    </td>
                    <td>{[officer.jurisdictionDistrict, officer.jurisdictionState].filter(Boolean).join(", ")}</td>
                    <td>
                      <button className="verification-button" type="button" onClick={() => setEditingOfficer({ ...officer, officerLevel: officer.officerLevel || "FIELD" })}>
                        {t("verification.editScope")}
                      </button>
                    </td>
                  </tr>
                ))}
                {officers.length === 0 && (
                  <tr><td colSpan="5">{t("verification.noOfficers")}</td></tr>
                )}
              </tbody>
            </table>
          </div>
          {editingOfficer && (
            <form className="verification-form verification-form--edit" onSubmit={handleOfficerUpdate}>
              <h4>{t("verification.editOfficerTitle", { name: editingOfficer.fullName })}</h4>
              <label>
                {t("verification.reviewLevel")}
                <select value={editingOfficer.officerLevel} onChange={(event) => setEditingOfficer({ ...editingOfficer, officerLevel: event.target.value })}>
                  <option value="FIELD">{translateEnum(t, "officerLevelShort", "FIELD")}</option>
                  <option value="DISTRICT">{translateEnum(t, "officerLevelShort", "DISTRICT")}</option>
                  <option value="STATE">{translateEnum(t, "officerLevelShort", "STATE")}</option>
                </select>
              </label>
              <label>{t("verification.state")}<input required value={editingOfficer.jurisdictionState || ""} onChange={(event) => setEditingOfficer({ ...editingOfficer, jurisdictionState: event.target.value })} /></label>
              {editingOfficer.officerLevel !== "STATE" && (
                <label>{t("verification.district")}<input required value={editingOfficer.jurisdictionDistrict || ""} onChange={(event) => setEditingOfficer({ ...editingOfficer, jurisdictionDistrict: event.target.value })} /></label>
              )}
              <button className="verification-button verification-button--primary" type="submit" disabled={saving}>
                {t("verification.saveAssignment")}
              </button>
              <button className="verification-button" type="button" onClick={() => setEditingOfficer(null)}>
                {t("common.cancel")}
              </button>
            </form>
          )}

          <h3>{t("verification.routingRulesTitle")}</h3>
          <p>{t("verification.routingRulesDesc")}</p>
          <form className="verification-form" onSubmit={handleRuleCreate}>
            <label>{t("verification.minScore")}<input type="number" min="0" max="100" step="0.01" required value={ruleForm.minimumScore} onChange={(event) => setRuleForm({ ...ruleForm, minimumScore: event.target.value })} /></label>
            <label>{t("verification.maxScore")}<input type="number" min="0" max="100" step="0.01" required value={ruleForm.maximumScore} onChange={(event) => setRuleForm({ ...ruleForm, maximumScore: event.target.value })} /></label>
            <label>{t("verification.minGrantAmount")}<input type="number" min="0" step="0.01" required value={ruleForm.minimumAmount} onChange={(event) => setRuleForm({ ...ruleForm, minimumAmount: event.target.value })} /></label>
            <label>{t("verification.maxGrantAmountOpt")}<input type="number" min="0" step="0.01" value={ruleForm.maximumAmount} onChange={(event) => setRuleForm({ ...ruleForm, maximumAmount: event.target.value })} /></label>
            <label>
              {t("verification.queuePriority")}
              <select value={ruleForm.priority} onChange={(event) => setRuleForm({ ...ruleForm, priority: event.target.value })}>
                <option value="NORMAL">{translateEnum(t, "priority", "NORMAL")}</option>
                <option value="PRIORITY">{translateEnum(t, "priority", "PRIORITY")}</option>
                <option value="URGENT">{translateEnum(t, "priority", "URGENT")}</option>
              </select>
            </label>
            <label>
              {t("verification.finalStateApproval")}
              <select value={String(ruleForm.stateApprovalRequired)} onChange={(event) => setRuleForm({ ...ruleForm, stateApprovalRequired: event.target.value === "true" })}>
                <option value="true">{t("verification.requiredOption")}</option>
                <option value="false">{t("verification.notRequiredAfterDistrict")}</option>
              </select>
            </label>
            <button className="verification-button verification-button--primary" type="submit" disabled={saving}>
              {editingRule ? t("verification.saveRoutingRule") : t("verification.addRoutingRule")}
            </button>
            {editingRule && (
              <button className="verification-button" type="button" onClick={() => { setEditingRule(null); setRuleForm(emptyRule); }}>
                {t("common.cancel")}
              </button>
            )}
          </form>
          <div className="verification-admin__table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t("verification.colScoreRange")}</th>
                  <th>{t("verification.colAmountRange")}</th>
                  <th>{t("verification.colPriority")}</th>
                  <th>{t("verification.colStateApproval")}</th>
                  <th>{t("verification.colAction")}</th>
                </tr>
              </thead>
              <tbody>
                {rules.map((rule) => (
                  <tr key={rule.id}>
                    <td>{rule.minimumScore}–{rule.maximumScore}</td>
                    <td>
                      {formatINR(rule.minimumAmount, i18n.language, { maximumFractionDigits: 2 })}–
                      {rule.maximumAmount == null
                        ? t("common.noLimit")
                        : formatINR(rule.maximumAmount, i18n.language, { maximumFractionDigits: 2 })}
                    </td>
                    <td>{translateEnum(t, "priority", rule.priority)}</td>
                    <td>
                      {rule.stateApprovalRequired === false
                        ? t("verification.notRequiredShort")
                        : t("verification.requiredOption")}
                    </td>
                    <td>
                      <button className="verification-button" type="button" onClick={() => {
                        setEditingRule(rule);
                        setRuleForm({
                          minimumScore: String(rule.minimumScore),
                          maximumScore: String(rule.maximumScore),
                          minimumAmount: String(rule.minimumAmount),
                          maximumAmount: rule.maximumAmount == null ? "" : String(rule.maximumAmount),
                          priority: rule.priority,
                          stateApprovalRequired: rule.stateApprovalRequired !== false,
                        });
                      }}>{t("common.edit")}</button>{" "}
                      <button className="verification-button" type="button" disabled={saving} onClick={() => handleRuleDelete(rule.id)}>
                        {t("common.delete")}
                      </button>
                    </td>
                  </tr>
                ))}
                {rules.length === 0 && (
                  <tr><td colSpan="5">{t("verification.noCustomRules")}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </section>
  );
}

export default VerificationWorkflow;
