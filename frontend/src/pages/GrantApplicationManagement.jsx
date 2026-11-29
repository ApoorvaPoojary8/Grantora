import { useEffect, useState } from "react";
import {
  createApplication,
  getApplicationById,
  getApplicationByReference,
  getApplications,
  getAdminApplications,
  getMyApplications,
  submitApplication,
  withdrawApplication,
  deleteDraftApplication,
  updateApplication,
  uploadApplicationDocument,
  deleteApplicationDocument,
  downloadApplicationDocument,
  checkEligibility,
} from "../services/grantApplicationService";
import { getSchemes } from "../services/schemeService";
import "../styles/GrantApplicationManagement.css";

const APPLICATION_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_VERIFICATION",
  "FIELD_VERIFICATION",
  "DISTRICT_REVIEW",
  "STATE_REVIEW",
  "NEEDS_CORRECTION",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "WITHDRAWN",
];
const ADMIN_PAGE_SIZE = 20;

const emptyForm = {
  schemeId: "",
  applicationDetails: "",
  requestedAmount: "",
  eligibilityAnswers: {},
};

function getEditableEligibilityAnswers(application, scheme) {
  const results =
    application.eligibilityEvaluation?.customQuestionResults || [];
  const usedResults = new Set();
  return Object.fromEntries(
    (scheme?.eligibilityQuestions || []).flatMap((question) => {
      const resultIndex = results.findIndex(
        (result, index) =>
          !usedResults.has(index) &&
          (result.questionId === question.id ||
            result.questionText === question.questionText) &&
          (question.answerOptions || []).some(
            (option) => option.value === result.answerValue
          )
      );
      if (resultIndex === -1) {
        return [];
      }
      usedResults.add(resultIndex);
      return [[question.id, results[resultIndex].answerValue]];
    })
  );
}

function GrantApplicationManagement() {
  const role = localStorage.getItem("role");
  const isBeneficiary = role === "BENEFICIARY";
  const isAdmin = role === "ADMIN";

  const [applications, setApplications] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(0);
  const [pageInfo, setPageInfo] = useState({
    totalPages: 0,
    totalElements: 0,
  });
  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [editingStatus, setEditingStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [selectedApplicationId, setSelectedApplicationId] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [documentsToUpload, setDocumentsToUpload] = useState([]);
  const [selectedDocType, setSelectedDocType] = useState("");
  const [documentPreview, setDocumentPreview] = useState(null);

  // Real-time eligibility evaluation check
  const [liveEligibility, setLiveEligibility] = useState(null);
  const [checkingEligibility, setCheckingEligibility] = useState(false);

  // Application Review & Confirmation modal
  const [reviewModalOpen, setReviewModalOpen] = useState(false);

  // Tracking by Reference Number
  const [trackRef, setTrackRef] = useState("");
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState("");

  const loadApplications = async () => {
    setLoading(true);
    setError("");

    try {
      const [applicationsResponse, schemesResponse] = await Promise.all([
        isBeneficiary
          ? getMyApplications()
          : isAdmin
            ? getAdminApplications({
                page,
                size: ADMIN_PAGE_SIZE,
                ...(statusFilter ? { status: statusFilter } : {}),
              })
            : getApplications(),
        isBeneficiary ? getSchemes() : Promise.resolve({ data: [] }),
      ]);
      if (isAdmin) {
        setApplications(applicationsResponse.data.content);
        setPageInfo({
          totalPages: applicationsResponse.data.totalPages,
          totalElements: applicationsResponse.data.totalElements,
        });
      } else {
        setApplications(applicationsResponse.data);
      }
      setSchemes(schemesResponse.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Unable to load grant applications."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApplications();
    const refreshOnFocus = () => loadApplications();
    window.addEventListener("focus", refreshOnFocus);
    return () => window.removeEventListener("focus", refreshOnFocus);
  }, [isAdmin, isBeneficiary, page, statusFilter]);

  useEffect(
    () => () => {
      if (documentPreview?.url) URL.revokeObjectURL(documentPreview.url);
    },
    [documentPreview?.url]
  );

  const availableSchemes = schemes.filter(
    (scheme) => scheme.status === "ACTIVE"
  );
  const selectedScheme = schemes.find(
    (scheme) => String(scheme.id) === form.schemeId
  );

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: value,
      ...(name === "schemeId" ? { eligibilityAnswers: {} } : {}),
    }));
    setLiveEligibility(null);
  };

  const handleAddFile = (event) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;
    const newItems = files.map((file) => ({
      file,
      documentType: selectedDocType || "Supporting Document",
    }));
    setDocumentsToUpload((prev) => [...prev, ...newItems]);
    event.target.value = "";
  };

  const handleRemoveFileToUpload = (index) => {
    setDocumentsToUpload((prev) => prev.filter((_, i) => i !== index));
  };

  const resetForm = () => {
    setForm({ ...emptyForm, eligibilityAnswers: {} });
    setEditingId(null);
    setEditingStatus(null);
    setDocumentsToUpload([]);
    setSelectedDocType("");
    setLiveEligibility(null);
    setReviewModalOpen(false);
  };

  const handleRunEligibilityCheck = async () => {
    if (!form.schemeId) {
      setActionError("Please select a scheme first to check eligibility.");
      return;
    }
    setCheckingEligibility(true);
    setActionError("");
    try {
      const payload = {
        schemeId: Number(form.schemeId),
        eligibilityAnswers: Object.entries(form.eligibilityAnswers)
          .filter(([, answer]) => answer !== "")
          .map(([questionId, answer]) => ({
            questionId: Number(questionId),
            answer,
          })),
      };
      const response = await checkEligibility(payload);
      setLiveEligibility(response.data);
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Unable to check eligibility."
      );
    } finally {
      setCheckingEligibility(false);
    }
  };

  const handleOpenReview = async (event) => {
    event.preventDefault();
    setActionError("");
    setSuccessMessage("");
    // Check eligibility before review modal
    await handleRunEligibilityCheck();
    setReviewModalOpen(true);
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    setActionError("");
    setSuccessMessage("");

    try {
      const payload = {
        applicationDetails: form.applicationDetails.trim(),
        requestedAmount: Number(form.requestedAmount),
        eligibilityAnswers: Object.entries(form.eligibilityAnswers)
          .filter(([, answer]) => answer !== "")
          .map(([questionId, answer]) => ({
            questionId: Number(questionId),
            answer,
          })),
      };
      let savedApplication;

      if (editingId) {
        savedApplication = (
          await updateApplication(editingId, payload)
        ).data;
      } else {
        savedApplication = (
          await createApplication({
            ...payload,
            schemeId: Number(form.schemeId),
          })
        ).data;
      }

      for (const item of documentsToUpload) {
        await uploadApplicationDocument(savedApplication.id, item.file, item.documentType);
      }

      setSuccessMessage(
        editingId
          ? editingStatus === "NEEDS_CORRECTION"
            ? "Corrections saved successfully."
            : "Draft updated successfully."
          : `Application draft saved successfully. Reference Number: ${savedApplication.referenceNumber || "Generated"}`
      );
      resetForm();
      await loadApplications();
      if (savedApplication?.id) {
        await handleViewDetails(savedApplication.id);
      }
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Unable to save application draft."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmSubmit = async () => {
    setSaving(true);
    setActionError("");
    setSuccessMessage("");

    try {
      const payload = {
        applicationDetails: form.applicationDetails.trim(),
        requestedAmount: Number(form.requestedAmount),
        eligibilityAnswers: Object.entries(form.eligibilityAnswers)
          .filter(([, answer]) => answer !== "")
          .map(([questionId, answer]) => ({
            questionId: Number(questionId),
            answer,
          })),
      };
      let savedApplication;

      if (editingId) {
        savedApplication = (
          await updateApplication(editingId, payload)
        ).data;
      } else {
        savedApplication = (
          await createApplication({
            ...payload,
            schemeId: Number(form.schemeId),
          })
        ).data;
      }

      for (const item of documentsToUpload) {
        await uploadApplicationDocument(savedApplication.id, item.file, item.documentType);
      }

      // Submit
      savedApplication = (await submitApplication(savedApplication.id)).data;

      setSuccessMessage(
        `Application submitted successfully! Reference Number: ${savedApplication.referenceNumber || savedApplication.id}. It is now in the verification pipeline.`
      );
      resetForm();
      await loadApplications();
      if (savedApplication?.id) {
        await handleViewDetails(savedApplication.id);
      }
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Submission failed. Check eligibility requirements and missing documents."
      );
    } finally {
      setSaving(false);
      setReviewModalOpen(false);
    }
  };

  const handleViewDetails = async (id) => {
    setSelectedApplicationId(id);
    setSelectedApplication(null);
    setDetailsError("");
    setDetailsLoading(true);

    try {
      const response = await getApplicationById(id);
      setSelectedApplication(response.data);
    } catch (err) {
      setDetailsError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Unable to load application details."
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleTrackByReference = async (event) => {
    event?.preventDefault();
    if (!trackRef.trim()) return;
    setTrackingLoading(true);
    setTrackingError("");
    setSelectedApplication(null);
    setSelectedApplicationId(null);

    try {
      const response = await getApplicationByReference(trackRef.trim());
      setSelectedApplication(response.data);
      setSelectedApplicationId(response.data.id);
    } catch (err) {
      setTrackingError(
        err.response?.data?.message ||
          "No application found with reference number: " + trackRef
      );
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleEdit = (application) => {
    const scheme = schemes.find((item) => item.id === application.schemeId);
    setEditingId(application.id);
    setEditingStatus(application.status);
    setDocumentsToUpload([]);
    setForm({
      schemeId: String(application.schemeId),
      applicationDetails: application.applicationDetails,
      requestedAmount: String(application.requestedAmount),
      eligibilityAnswers: getEditableEligibilityAnswers(application, scheme),
    });
    setActionError("");
    setSuccessMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmitDraft = async (application) => {
    const isCorrection = application.status === "NEEDS_CORRECTION";
    if (
      !window.confirm(
        isCorrection
          ? "Resubmit this application with its saved corrected information?"
          : `Submit application ${application.referenceNumber || application.id} for verification?`
      )
    ) {
      return;
    }
    setActionError("");
    setSuccessMessage("");

    try {
      const res = await submitApplication(application.id);
      setSuccessMessage(
        isCorrection
          ? `Corrected application resubmitted successfully. Reference: ${res.data.referenceNumber || res.data.id}`
          : `Grant application submitted successfully. Reference: ${res.data.referenceNumber || res.data.id}`
      );
      await loadApplications();
      await handleViewDetails(application.id);
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Unable to submit grant application."
      );
    }
  };

  const handleDeleteDraft = async (application) => {
    if (
      !window.confirm(
        `Permanently delete draft application ${application.referenceNumber || application.id}?`
      )
    )
      return;
    setActionError("");
    setSuccessMessage("");
    try {
      await deleteDraftApplication(application.id);
      setSuccessMessage("Draft application deleted successfully.");
      if (selectedApplication?.id === application.id) {
        setSelectedApplication(null);
      }
      await loadApplications();
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Unable to delete draft application."
      );
    }
  };

  const handleDeleteExistingDocument = async (docId) => {
    if (!window.confirm("Remove this uploaded document?")) return;
    try {
      await deleteApplicationDocument(selectedApplication.id, docId);
      await handleViewDetails(selectedApplication.id);
      await loadApplications();
    } catch (err) {
      setActionError(
        err.response?.data?.message || "Unable to delete document."
      );
    }
  };

  const handleWithdraw = async (application) => {
    if (
      !window.confirm(
        `Withdraw application ${application.referenceNumber || application.id}? This action cannot be undone.`
      )
    ) {
      return;
    }
    setActionError("");
    setSuccessMessage("");
    try {
      await withdrawApplication(application.id);
      setSuccessMessage("Application withdrawn successfully.");
      await loadApplications();
      await handleViewDetails(application.id);
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Unable to withdraw this application."
      );
    }
  };

  const handleDocumentDownload = async (applicationId, document) => {
    try {
      const response = await downloadApplicationDocument(applicationId, document.id);
      const url = URL.createObjectURL(response.data);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = document.fileName;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setDetailsError(
        err.response?.data?.message ||
          "Unable to download the application document."
      );
    }
  };

  const handleDocumentPreview = async (applicationId, document) => {
    setDetailsError("");
    try {
      const response = await downloadApplicationDocument(applicationId, document.id);
      const url = URL.createObjectURL(response.data);
      setDocumentPreview({
        url,
        contentType: document.contentType,
        fileName: document.fileName,
      });
    } catch (err) {
      setDetailsError(
        err.response?.data?.message ||
          "Unable to open the application document."
      );
    }
  };

  const closeDocumentPreview = () => {
    if (documentPreview?.url) URL.revokeObjectURL(documentPreview.url);
    setDocumentPreview(null);
  };

  const handleRefresh = async () => {
    await loadApplications();
    if (selectedApplication?.id) {
      await handleViewDetails(selectedApplication.id);
    }
  };

  const filteredApplications = applications.filter((app) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    const ref = (app.referenceNumber || `APP-${app.id}`).toLowerCase();
    const scheme = (app.schemeName || "").toLowerCase();
    const ben = (app.beneficiaryName || "").toLowerCase();
    return ref.includes(q) || scheme.includes(q) || ben.includes(q);
  });

  // Verification stage progression mapping
  const getStageSteps = (app) => {
    const isApproved = app.status === "APPROVED";
    const isRejected = app.status === "REJECTED";
    const isNeedsCorrection = app.status === "NEEDS_CORRECTION";
    const isWithdrawn = app.status === "WITHDRAWN";

    const stages = [
      { id: "SUBMITTED", label: "Submitted", done: app.status !== "DRAFT" },
      {
        id: "FIELD_VERIFICATION",
        label: "Field Verification",
        done: ["DISTRICT_REVIEW", "STATE_REVIEW", "APPROVED"].includes(app.status),
        active: app.status === "FIELD_VERIFICATION" || (app.status === "UNDER_VERIFICATION" && app.workflowStage === "FIELD"),
      },
      {
        id: "DISTRICT_REVIEW",
        label: "District Review",
        done: ["STATE_REVIEW", "APPROVED"].includes(app.status),
        active: app.status === "DISTRICT_REVIEW" || (app.status === "UNDER_VERIFICATION" && app.workflowStage === "DISTRICT"),
      },
      {
        id: "STATE_REVIEW",
        label: "State Approval",
        done: isApproved,
        active: app.status === "STATE_REVIEW" || (app.status === "UNDER_VERIFICATION" && app.workflowStage === "STATE"),
      },
      {
        id: "FINAL",
        label: isRejected ? "Rejected" : isWithdrawn ? "Withdrawn" : isNeedsCorrection ? "Needs Correction" : "Approved",
        done: isApproved || isRejected || isWithdrawn,
        active: isNeedsCorrection || isApproved || isRejected,
        special: isRejected ? "rejected" : isNeedsCorrection ? "warning" : isApproved ? "approved" : null,
      },
    ];
    return stages;
  };

  return (
    <section className="grant-applications" aria-labelledby="grant-applications-heading">
      <div className="grant-applications__heading">
        <div>
          <h2 id="grant-applications-heading">Grant Applications & Eligibility Engine</h2>
          <p>
            {isBeneficiary
              ? "Apply for government grant schemes, check automated eligibility scoring, and track real-time verification progression."
              : "Review submitted grant applications, inspect eligibility scoring evaluations, and manage verification stages."}
          </p>
        </div>
        <button
          className="grant-applications__button grant-applications__button--secondary"
          type="button"
          onClick={handleRefresh}
          disabled={loading}
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {/* Quick Tracking Bar */}
      <div className="grant-applications__tracking-card">
        <form onSubmit={handleTrackByReference} className="grant-applications__tracking-form">
          <label htmlFor="track-ref-input">Track Application by Reference Number:</label>
          <div className="grant-applications__tracking-input-group">
            <input
              id="track-ref-input"
              type="text"
              placeholder="e.g. APP-2026-000001"
              value={trackRef}
              onChange={(e) => setTrackRef(e.target.value)}
            />
            <button
              className="grant-applications__button grant-applications__button--primary"
              type="submit"
              disabled={trackingLoading || !trackRef.trim()}
            >
              {trackingLoading ? "Tracking..." : "Track Status"}
            </button>
          </div>
        </form>
        {trackingError && (
          <p className="grant-applications__notice grant-applications__notice--error" role="alert">
            {trackingError}
          </p>
        )}
      </div>

      {error && (
        <div className="grant-applications__notice grant-applications__notice--error" role="alert">
          <span>{error}</span>
          <button
            className="grant-applications__button grant-applications__button--secondary"
            type="button"
            onClick={loadApplications}
            disabled={loading}
          >
            Try again
          </button>
        </div>
      )}
      {actionError && (
        <p className="grant-applications__notice grant-applications__notice--error" role="alert">
          {actionError}
        </p>
      )}
      {successMessage && (
        <p className="grant-applications__notice grant-applications__notice--success" role="status">
          {successMessage}
        </p>
      )}

      {/* Application Form for Beneficiary */}
      {isBeneficiary && (
        <form className="grant-applications__form" onSubmit={handleOpenReview}>
          <div className="grant-applications__form-header">
            <h3>
              {editingId
                ? editingStatus === "NEEDS_CORRECTION"
                  ? "Update Requested Corrections"
                  : "Edit Application Draft"
                : "Submit New Grant Application"}
            </h3>
            {editingId && (
              <span className="grant-applications__status grant-applications__status--secondary">
                Editing #{editingId}
              </span>
            )}
          </div>

          <label>
            Grant Scheme <span className="grant-applications__required">*</span>
            <select
              name="schemeId"
              value={form.schemeId}
              onChange={handleChange}
              required
              disabled={Boolean(editingId)}
            >
              <option value="">Select an available scheme</option>
              {availableSchemes.map((scheme) => (
                <option key={scheme.id} value={scheme.id}>
                  {scheme.schemeName} ({scheme.schemeCategory || "General"})
                </option>
              ))}
            </select>
          </label>

          {/* Scheme Summary Card */}
          {selectedScheme && (
            <div className="grant-applications__scheme-meta-box">
              <div className="grant-applications__scheme-meta-header">
                <strong>{selectedScheme.schemeName}</strong>
                {selectedScheme.schemeCategory && (
                  <span className="grant-applications__category-chip">
                    {selectedScheme.schemeCategory}
                  </span>
                )}
              </div>
              <p className="grant-applications__scheme-desc">{selectedScheme.description}</p>
              <div className="grant-applications__scheme-meta-grid">
                <div>
                  <span className="grant-applications__meta-label">Department:</span>
                  <span>{selectedScheme.department || "General"}</span>
                </div>
                <div>
                  <span className="grant-applications__meta-label">Grant Range:</span>
                  <span>
                    ₹{selectedScheme.minimumGrantAmount ?? 0} – ₹{selectedScheme.maximumGrantAmount ?? "N/A"}
                  </span>
                </div>
                <div>
                  <span className="grant-applications__meta-label">Eligibility Threshold:</span>
                  <span>{selectedScheme.eligibilityThreshold ?? 0}%</span>
                </div>
                <div>
                  <span className="grant-applications__meta-label">Age & Income:</span>
                  <span>
                    {selectedScheme.minimumAge ?? 0}–{selectedScheme.maximumAge ?? 100} yrs | Max ₹{selectedScheme.maximumAnnualIncome ?? "N/A"}
                  </span>
                </div>
              </div>

              {selectedScheme.requiredDocuments?.length > 0 && (
                <div className="grant-applications__req-docs-section">
                  <span className="grant-applications__meta-label">Required Documents:</span>
                  <div className="grant-applications__doc-chips">
                    {selectedScheme.requiredDocuments.map((doc) => (
                      <span key={doc} className="grant-applications__doc-chip">
                        📄 {doc}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <label>
            Application Proposal Details <span className="grant-applications__required">*</span>
            <textarea
              name="applicationDetails"
              placeholder="Describe the purpose of your grant application, proposed utilization of funds, and project/need description..."
              value={form.applicationDetails}
              onChange={handleChange}
              maxLength="10000"
              rows="4"
              required
            />
          </label>

          <label>
            Requested Grant Amount (₹) <span className="grant-applications__required">*</span>
            <input
              name="requestedAmount"
              type="number"
              min="0.01"
              step="0.01"
              placeholder="Enter requested grant amount in ₹"
              value={form.requestedAmount}
              onChange={handleChange}
              required
            />
            {selectedScheme && (selectedScheme.minimumGrantAmount || selectedScheme.maximumGrantAmount) && (
              <span className="grant-applications__field-hint">
                Allowed scheme range: ₹{selectedScheme.minimumGrantAmount ?? 0} to ₹{selectedScheme.maximumGrantAmount ?? "Uncapped"}
              </span>
            )}
          </label>

          {/* Scheme-Specific Questions */}
          {selectedScheme && (selectedScheme.eligibilityQuestions || []).length > 0 && (
            <section className="grant-applications__eligibility">
              <h4 id="application-eligibility-heading">Scheme-Specific Eligibility Questions</h4>
              <p className="grant-applications__help">
                Please answer all required questions accurately. Each response contributes to your automated eligibility scoring.
              </p>
              {selectedScheme.eligibilityQuestions.map((question) => (
                <label key={question.id}>
                  {question.questionText}
                  {question.required ? (
                    <span className="grant-applications__required"> *</span>
                  ) : (
                    " (optional)"
                  )}
                  <select
                    value={form.eligibilityAnswers[question.id] || ""}
                    required={question.required}
                    onChange={(event) => {
                      setForm((current) => ({
                        ...current,
                        eligibilityAnswers: {
                          ...current.eligibilityAnswers,
                          [question.id]: event.target.value,
                        },
                      }));
                      setLiveEligibility(null);
                    }}
                  >
                    <option value="">Select an answer option</option>
                    {(question.answerOptions || []).map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                        {option.points ? ` (+${option.points} pts)` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </section>
          )}

          {/* Document Upload Section */}
          <section className="grant-applications__documents-upload-card">
            <h4>Supporting Document Upload</h4>
            <p className="grant-applications__help">
              Upload clear PDF, PNG, or JPEG copies (max 10 MB each). Select the document category to match scheme requirements.
            </p>
            <div className="grant-applications__upload-inputs">
              <label className="grant-applications__upload-doc-type">
                Document Category:
                <select
                  value={selectedDocType}
                  onChange={(e) => setSelectedDocType(e.target.value)}
                >
                  <option value="">Select Document Category</option>
                  {(selectedScheme?.requiredDocuments || []).map((doc) => (
                    <option key={doc} value={doc}>
                      {doc} (Required)
                    </option>
                  ))}
                  <option value="Aadhaar Card">Aadhaar Card</option>
                  <option value="Income Certificate">Income Certificate</option>
                  <option value="Bank Passbook">Bank Passbook</option>
                  <option value="Land Record / Ration Card">Land Record / Ration Card</option>
                  <option value="Other Supporting Document">Other Supporting Document</option>
                </select>
              </label>

              <label className="grant-applications__upload-file-btn">
                Select File:
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                  onChange={handleAddFile}
                />
              </label>
            </div>

            {documentsToUpload.length > 0 && (
              <div className="grant-applications__staged-docs">
                <h5>Staged Documents for Upload ({documentsToUpload.length}):</h5>
                <ul>
                  {documentsToUpload.map((item, idx) => (
                    <li key={idx}>
                      <span className="grant-applications__doc-type-badge">
                        {item.documentType}
                      </span>{" "}
                      <strong>{item.file.name}</strong> ({(item.file.size / 1024).toFixed(1)} KB)
                      <button
                        type="button"
                        className="grant-applications__doc-remove-btn"
                        onClick={() => handleRemoveFileToUpload(idx)}
                      >
                        ✕ Remove
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Real-time Eligibility Check Preview */}
          {selectedScheme && (
            <div className="grant-applications__eligibility-check-action">
              <button
                type="button"
                className="grant-applications__button grant-applications__button--secondary"
                onClick={handleRunEligibilityCheck}
                disabled={checkingEligibility || !form.schemeId}
              >
                {checkingEligibility ? "Checking Engine..." : "⚡ Preview Eligibility Score"}
              </button>

              {liveEligibility && (
                <div className={`grant-applications__live-badge grant-applications__live-badge--${liveEligibility.eligibilityStatus?.toLowerCase()}`}>
                  <span>
                    Outcome: <strong>{liveEligibility.eligibilityStatus}</strong> | Score:{" "}
                    <strong>{liveEligibility.scoreOutOf100}%</strong> (Req: {liveEligibility.eligibilityThreshold}%)
                  </span>
                  <p className="grant-applications__live-explanation">{liveEligibility.explanation}</p>
                </div>
              )}
            </div>
          )}

          {/* Form Actions */}
          <div className="grant-applications__form-actions">
            <button
              className="grant-applications__button grant-applications__button--secondary"
              type="button"
              onClick={handleSaveDraft}
              disabled={saving}
            >
              {saving ? "Saving..." : editingId ? "Update Draft" : "Save as Draft"}
            </button>
            <button
              className="grant-applications__button grant-applications__button--primary"
              type="submit"
              disabled={saving || availableSchemes.length === 0}
            >
              Review & Submit Application →
            </button>
            {editingId && (
              <button
                className="grant-applications__button grant-applications__button--secondary"
                type="button"
                onClick={resetForm}
                disabled={saving}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {/* Application Review & Submit Confirmation Modal */}
      {reviewModalOpen && (
        <div className="grant-applications__modal-overlay" role="dialog" aria-modal="true">
          <div className="grant-applications__review-modal">
            <div className="grant-applications__review-header">
              <h3>Confirm Application Submission</h3>
              <button
                type="button"
                className="grant-applications__modal-close"
                onClick={() => setReviewModalOpen(false)}
              >
                ✕
              </button>
            </div>
            <div className="grant-applications__review-body">
              <p>
                Please verify your application summary and automated eligibility evaluation before confirming submission:
              </p>

              <div className="grant-applications__review-summary-grid">
                <div>
                  <strong>Scheme:</strong> {selectedScheme?.schemeName}
                </div>
                <div>
                  <strong>Requested Amount:</strong> ₹{form.requestedAmount}
                </div>
                <div className="grant-applications__detail-wide">
                  <strong>Proposal Details:</strong> {form.applicationDetails}
                </div>
              </div>

              {/* Eligibility Outcome Summary */}
              {liveEligibility && (
                <div className={`grant-applications__review-eligibility grant-applications__review-eligibility--${liveEligibility.eligibilityStatus?.toLowerCase()}`}>
                  <h4>Eligibility Engine Result: {liveEligibility.eligibilityStatus}</h4>
                  <p>{liveEligibility.explanation}</p>
                  <div className="grant-applications__score-bar-wrap">
                    <div
                      className="grant-applications__score-bar"
                      style={{ width: `${Math.min(100, liveEligibility.scoreOutOf100 || 0)}%` }}
                    />
                  </div>
                  <small>
                    Score: {liveEligibility.scoreOutOf100}% | Required Threshold: {liveEligibility.eligibilityThreshold}%
                  </small>
                  {liveEligibility.missingDocuments?.length > 0 && (
                    <div className="grant-applications__missing-alert">
                      ⚠️ Missing Required Documents: {liveEligibility.missingDocuments.join(", ")}
                    </div>
                  )}
                  {liveEligibility.failedCriteria?.length > 0 && (
                    <div className="grant-applications__failed-alert">
                      ❌ Failed Criteria: {liveEligibility.failedCriteria.join("; ")}
                    </div>
                  )}
                </div>
              )}

              <div className="grant-applications__review-docs-list">
                <strong>Staged Documents for Submission ({documentsToUpload.length}):</strong>
                {documentsToUpload.length === 0 ? (
                  <span className="grant-applications__warning-text"> No documents selected.</span>
                ) : (
                  <ul>
                    {documentsToUpload.map((doc, idx) => (
                      <li key={idx}>
                        📄 [{doc.documentType}] {doc.file.name} ({(doc.file.size / 1024).toFixed(1)} KB)
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="grant-applications__review-actions">
              <button
                type="button"
                className="grant-applications__button grant-applications__button--secondary"
                onClick={() => setReviewModalOpen(false)}
              >
                ← Back to Edit
              </button>
              <button
                type="button"
                className="grant-applications__button grant-applications__button--primary"
                onClick={handleConfirmSubmit}
                disabled={saving}
              >
                {saving ? "Submitting..." : "Yes, Confirm & Submit"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Applications Table & Search Filter */}
      <div className="grant-applications__toolbar">
        <div className="grant-applications__search-bar">
          <input
            type="text"
            placeholder="Search by reference #, scheme, beneficiary..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {isAdmin && (
          <div className="grant-applications__filters">
            <label htmlFor="application-status-filter">Status Filter:</label>
            <select
              id="application-status-filter"
              value={statusFilter}
              onChange={(event) => {
                setPage(0);
                setStatusFilter(event.target.value);
              }}
            >
              <option value="">All statuses</option>
              {APPLICATION_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status.replaceAll("_", " ")}
                </option>
              ))}
            </select>
            <span>
              {pageInfo.totalElements} record{pageInfo.totalElements === 1 ? "" : "s"}
            </span>
          </div>
        )}
      </div>

      <div className="grant-applications__table-wrap">
        <table className="grant-applications__table">
          <thead>
            <tr>
              <th scope="col">Reference #</th>
              {!isBeneficiary && <th scope="col">Beneficiary</th>}
              <th scope="col">Scheme</th>
              <th scope="col">Eligibility Score</th>
              <th scope="col">Requested Amount</th>
              <th scope="col">Submitted Date</th>
              <th scope="col">Current Status</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="grant-applications__table-message" colSpan={isAdmin ? 8 : 7}>
                  Loading grant applications...
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td className="grant-applications__table-message" colSpan={isAdmin ? 8 : 7}>
                  Applications could not be loaded.
                </td>
              </tr>
            ) : filteredApplications.length === 0 ? (
              <tr>
                <td className="grant-applications__table-message" colSpan={isAdmin ? 8 : 7}>
                  {statusFilter || searchQuery
                    ? "No grant applications found matching your criteria."
                    : "No grant applications recorded yet."}
                </td>
              </tr>
            ) : (
              filteredApplications.map((application) => (
                <tr key={application.id}>
                  <td>
                    <span className="grant-applications__ref-badge">
                      {application.referenceNumber || `APP-${application.id}`}
                    </span>
                  </td>
                  {!isBeneficiary && <td>{application.beneficiaryName || "—"}</td>}
                  <td>{application.schemeName || "—"}</td>
                  <td>
                    {application.eligibilityEvaluation ? (
                      <span className={`grant-applications__eligibility-pill grant-applications__eligibility-pill--${application.eligibilityEvaluation.eligibilityStatus?.toLowerCase()}`}>
                        {application.eligibilityEvaluation.eligibilityStatus} · {application.eligibilityEvaluation.scoreOutOf100 ?? "—"}%
                      </span>
                    ) : (
                      <span className="grant-applications__eligibility-pill">Not evaluated</span>
                    )}
                  </td>
                  <td>₹{application.requestedAmount}</td>
                  <td>
                    {application.submittedAt
                      ? new Date(application.submittedAt).toLocaleDateString()
                      : "Draft (Unsubmitted)"}
                  </td>
                  <td>
                    <span className={`grant-applications__status grant-applications__status--${application.status.toLowerCase()}`}>
                      {application.status.replaceAll("_", " ")}
                    </span>
                  </td>
                  <td>
                    <div className="grant-applications__actions">
                      <button
                        className="grant-applications__button grant-applications__button--secondary"
                        type="button"
                        onClick={() => handleViewDetails(application.id)}
                      >
                        Track & Details
                      </button>
                      {isBeneficiary &&
                        ["DRAFT", "NEEDS_CORRECTION"].includes(application.status) && (
                          <>
                            <button
                              className="grant-applications__button grant-applications__button--secondary"
                              type="button"
                              onClick={() => handleEdit(application)}
                            >
                              {application.status === "NEEDS_CORRECTION" ? "Correct" : "Edit"}
                            </button>
                            <button
                              className="grant-applications__button grant-applications__button--primary"
                              type="button"
                              onClick={() => handleSubmitDraft(application)}
                              disabled={editingId === application.id}
                            >
                              Submit
                            </button>
                            {application.status === "DRAFT" && (
                              <button
                                className="grant-applications__button grant-applications__button--danger"
                                type="button"
                                onClick={() => handleDeleteDraft(application)}
                              >
                                Delete
                              </button>
                            )}
                          </>
                        )}
                      {isBeneficiary &&
                        application.status === "SUBMITTED" &&
                        application.withdrawalAllowed && (
                          <button
                            className="grant-applications__button grant-applications__button--secondary"
                            type="button"
                            onClick={() => handleWithdraw(application)}
                          >
                            Withdraw
                          </button>
                        )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {isAdmin && pageInfo.totalPages > 1 && (
        <nav className="grant-applications__pagination" aria-label="Application pages">
          <button
            className="grant-applications__button grant-applications__button--secondary"
            type="button"
            onClick={() => setPage((current) => Math.max(0, current - 1))}
            disabled={page === 0 || loading}
          >
            Previous
          </button>
          <span>
            Page {page + 1} of {pageInfo.totalPages}
          </span>
          <button
            className="grant-applications__button grant-applications__button--secondary"
            type="button"
            onClick={() => setPage((current) => Math.min(pageInfo.totalPages - 1, current + 1))}
            disabled={page + 1 >= pageInfo.totalPages || loading}
          >
            Next
          </button>
        </nav>
      )}

      {/* Selected Application Detailed View & Tracking Timeline */}
      {(detailsLoading || detailsError || selectedApplication) && (
        <section
          className="grant-applications__details"
          aria-labelledby="application-details-heading"
          aria-live="polite"
        >
          <div className="grant-applications__details-header">
            <div>
              <h3 id="application-details-heading">
                Application Tracking & Evaluation Details
              </h3>
              {selectedApplication && (
                <span className="grant-applications__ref-badge-lg">
                  Ref: {selectedApplication.referenceNumber || `APP-${selectedApplication.id}`}
                </span>
              )}
            </div>
            {selectedApplication && (
              <span className={`grant-applications__status grant-applications__status--${selectedApplication.status.toLowerCase()}`}>
                {selectedApplication.status.replaceAll("_", " ")}
              </span>
            )}
          </div>

          {detailsLoading && <p>Loading application details...</p>}
          {detailsError && (
            <div className="grant-applications__notice grant-applications__notice--error" role="alert">
              <span>{detailsError}</span>
              {selectedApplicationId != null && (
                <button
                  className="grant-applications__button grant-applications__button--secondary"
                  type="button"
                  onClick={() => handleViewDetails(selectedApplicationId)}
                  disabled={detailsLoading}
                >
                  Try again
                </button>
              )}
            </div>
          )}

          {selectedApplication && (
            <>
              {/* Visual Stage Progression Stepper */}
              <div className="grant-applications__stepper-card">
                <h4>Verification Workflow Progression</h4>
                <div className="grant-applications__stepper">
                  {getStageSteps(selectedApplication).map((step, idx) => (
                    <div
                      key={step.id}
                      className={`grant-applications__step ${step.done ? "is-done" : ""} ${step.active ? "is-active" : ""} ${step.special ? `is-${step.special}` : ""}`}
                    >
                      <div className="grant-applications__step-marker">
                        {step.done ? "✓" : idx + 1}
                      </div>
                      <span className="grant-applications__step-label">{step.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Application Core Details Grid */}
              <dl className="grant-applications__details-grid">
                <div>
                  <dt>Reference Number</dt>
                  <dd>
                    <strong>{selectedApplication.referenceNumber || `APP-${selectedApplication.id}`}</strong>
                  </dd>
                </div>
                {!isBeneficiary && (
                  <div>
                    <dt>Beneficiary</dt>
                    <dd>{selectedApplication.beneficiaryName || "—"}</dd>
                  </div>
                )}
                <div>
                  <dt>Scheme Name</dt>
                  <dd>{selectedApplication.schemeName || "—"}</dd>
                </div>
                <div>
                  <dt>Requested Grant</dt>
                  <dd>₹{selectedApplication.requestedAmount}</dd>
                </div>
                <div>
                  <dt>Current Review Stage</dt>
                  <dd>{selectedApplication.workflowStage || "Awaiting Verification"}</dd>
                </div>
                <div>
                  <dt>Assigned Officer</dt>
                  <dd>{selectedApplication.assignedOfficerName || "Awaiting Assignment"}</dd>
                </div>
                <div>
                  <dt>Routing Priority</dt>
                  <dd>{selectedApplication.routingPriority || "NORMAL"}</dd>
                </div>
                <div>
                  <dt>Submitted Date</dt>
                  <dd>
                    {selectedApplication.submittedAt
                      ? new Date(selectedApplication.submittedAt).toLocaleString()
                      : "Draft (Not Submitted)"}
                  </dd>
                </div>
                <div className="grant-applications__detail-wide">
                  <dt>Application Details & Proposal</dt>
                  <dd>{selectedApplication.applicationDetails}</dd>
                </div>
              </dl>

              {/* Eligibility Scoring Engine Evaluation Breakdown */}
              {selectedApplication.eligibilityEvaluation ? (
                <section className="grant-applications__eligibility-result">
                  <div className="grant-applications__eligibility-header-bar">
                    <h4>Automated Eligibility Scoring Evaluation</h4>
                    <span className={`grant-applications__eligibility-pill grant-applications__eligibility-pill--${selectedApplication.eligibilityEvaluation.eligibilityStatus?.toLowerCase()}`}>
                      Status: {selectedApplication.eligibilityEvaluation.eligibilityStatus}
                    </span>
                  </div>

                  {/* Visual Score Meter */}
                  <div className="grant-applications__meter-box">
                    <div className="grant-applications__meter-info">
                      <span>
                        Calculated Score:{" "}
                        <strong>{selectedApplication.eligibilityEvaluation.scoreOutOf100}%</strong> (
                        {selectedApplication.eligibilityEvaluation.pointsEarned} / {selectedApplication.eligibilityEvaluation.maximumAvailablePoints} pts)
                      </span>
                      <span>
                        Scheme Threshold: <strong>{selectedApplication.eligibilityThreshold ?? selectedApplication.eligibilityEvaluation.eligibilityThreshold}%</strong>
                      </span>
                    </div>
                    <div className="grant-applications__meter-track">
                      <div
                        className="grant-applications__meter-fill"
                        style={{ width: `${Math.min(100, selectedApplication.eligibilityEvaluation.scoreOutOf100 || 0)}%` }}
                      />
                    </div>
                    <p className="grant-applications__meter-exp">
                      {selectedApplication.eligibilityEvaluation.explanation}
                    </p>
                  </div>

                  {/* Mandatory Criteria Evaluation */}
                  <div className="grant-applications__criteria-box">
                    <h5>Mandatory Criteria Evaluation:</h5>
                    <ul className="grant-applications__criteria-list">
                      {(selectedApplication.eligibilityEvaluation.mandatoryCriteriaResults || []).map((crit) => (
                        <li key={crit.criterion} className={`grant-applications__crit-item is-${crit.status?.toLowerCase()}`}>
                          <div className="grant-applications__crit-header">
                            <strong>{crit.criterion}</strong>
                            <span className={`grant-applications__status-tag is-${crit.status?.toLowerCase()}`}>
                              {crit.status}
                            </span>
                          </div>
                          <span className="grant-applications__crit-exp">{crit.explanation}</span>
                          {crit.expected && crit.actual && (
                            <small className="grant-applications__crit-diff">
                              Expected: {crit.expected} | Provided: {crit.actual}
                            </small>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Scheme Questions Scoring Breakdown */}
                  {(selectedApplication.eligibilityEvaluation.customQuestionResults || []).length > 0 && (
                    <div className="grant-applications__criteria-box">
                      <h5>Scheme Question Responses & Points Breakdown:</h5>
                      <ul className="grant-applications__criteria-list">
                        {selectedApplication.eligibilityEvaluation.customQuestionResults.map((q) => (
                          <li key={q.questionId} className="grant-applications__crit-item">
                            <div className="grant-applications__crit-header">
                              <span>{q.questionText}</span>
                              <strong>+{q.pointsEarned} pts</strong>
                            </div>
                            <span className="grant-applications__crit-exp">
                              Answer: <em>{q.answer || "None"}</em> — {q.explanation}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Missing Documents Alert */}
                  {selectedApplication.eligibilityEvaluation.missingDocuments?.length > 0 && (
                    <div className="grant-applications__missing-alert-box">
                      <h5>⚠️ Missing Required Documents:</h5>
                      <ul>
                        {selectedApplication.eligibilityEvaluation.missingDocuments.map((doc) => (
                          <li key={doc}>{doc}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Scheme Snapshot Metadata */}
                  {selectedApplication.eligibilityEvaluation.schemeSnapshot && (
                    <div className="grant-applications__snapshot-box">
                      <h5>Scheme Configuration Snapshot at Evaluation:</h5>
                      <small>
                        Department: {selectedApplication.eligibilityEvaluation.schemeSnapshot.department || "—"} |
                        Category: {selectedApplication.eligibilityEvaluation.schemeSnapshot.schemeCategory || "—"} |
                        Threshold: {selectedApplication.eligibilityEvaluation.schemeSnapshot.eligibilityThreshold}% |
                        Grant Bounds: ₹{selectedApplication.eligibilityEvaluation.schemeSnapshot.minimumGrantAmount ?? 0} to ₹{selectedApplication.eligibilityEvaluation.schemeSnapshot.maximumGrantAmount ?? "—"}
                      </small>
                    </div>
                  )}
                </section>
              ) : (
                <section className="grant-applications__eligibility-result">
                  <h4>Automated Eligibility Evaluation</h4>
                  <p>Eligibility evaluation will be performed upon saving or submitting.</p>
                </section>
              )}

              {/* Submitted Documents Section */}
              <section className="grant-applications__docs-view-section">
                <h4>Submitted Supporting Documents ({selectedApplication.documents?.length || 0})</h4>
                {selectedApplication.documents?.length > 0 ? (
                  <ul className="grant-applications__docs-list">
                    {selectedApplication.documents.map((doc) => (
                      <li key={doc.id} className="grant-applications__doc-row">
                        <div className="grant-applications__doc-info">
                          {doc.documentType && (
                            <span className="grant-applications__doc-type-pill">
                              {doc.documentType}
                            </span>
                          )}
                          <strong>{doc.fileName}</strong>
                          <small>
                            ({(doc.fileSize / 1024).toFixed(1)} KB) · Uploaded by {doc.uploadedBy} on{" "}
                            {new Date(doc.uploadedAt).toLocaleDateString()}
                          </small>
                        </div>
                        <div className="grant-applications__doc-actions">
                          <button
                            className="grant-applications__button grant-applications__button--secondary"
                            type="button"
                            onClick={() => handleDocumentPreview(selectedApplication.id, doc)}
                          >
                            Preview
                          </button>
                          <button
                            className="grant-applications__button grant-applications__button--secondary"
                            type="button"
                            onClick={() => handleDocumentDownload(selectedApplication.id, doc)}
                          >
                            Download
                          </button>
                          {isBeneficiary && ["DRAFT", "NEEDS_CORRECTION"].includes(selectedApplication.status) && (
                            <button
                              className="grant-applications__button grant-applications__button--danger"
                              type="button"
                              onClick={() => handleDeleteExistingDocument(doc.id)}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="grant-applications__help">No documents uploaded yet for this application.</p>
                )}
              </section>

              {/* Document Preview Lightbox Modal */}
              {documentPreview && (
                <section
                  className="grant-applications__document-preview"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="document-preview-heading"
                >
                  <div className="grant-applications__document-preview-heading">
                    <h3 id="document-preview-heading">{documentPreview.fileName}</h3>
                    <button
                      className="grant-applications__button grant-applications__button--secondary"
                      type="button"
                      onClick={closeDocumentPreview}
                    >
                      Close
                    </button>
                  </div>
                  {documentPreview.contentType?.startsWith("image/") ? (
                    <img src={documentPreview.url} alt={documentPreview.fileName} />
                  ) : (
                    <iframe src={documentPreview.url} title={documentPreview.fileName} />
                  )}
                </section>
              )}

              {/* Review & Status Audit History */}
              <section className="grant-applications__history-section">
                <h4>Audit & Verification History</h4>
                {selectedApplication.verificationHistory?.length ||
                selectedApplication.statusHistory?.length ? (
                  <ol className="grant-applications__history-timeline">
                    {[
                      ...(selectedApplication.statusHistory || []).map((item) => ({
                        ...item,
                        timelineType: "status",
                      })),
                      ...(selectedApplication.verificationHistory || []).map((item) => ({
                        ...item,
                        timelineType: "verification",
                      })),
                    ]
                      .sort((left, right) => new Date(left.createdAt) - new Date(right.createdAt))
                      .map((item) => (
                        <li key={`${item.timelineType}-${item.id}`} className="grant-applications__history-item">
                          <span className="grant-applications__history-time">
                            {new Date(item.createdAt).toLocaleString()}
                          </span>
                          <div className="grant-applications__history-body">
                            <strong>
                              {item.timelineType === "verification" ? `[${item.stage}] ` : ""}
                              {item.action?.replaceAll("_", " ")}
                            </strong>{" "}
                            by <em>{item.actorName || "System"}</em>
                            {item.previousStatus || item.newStatus ? (
                              <span> · {item.previousStatus || "—"} → {item.newStatus || "—"}</span>
                            ) : null}
                            {item.nextStage ? <span> · Next Stage: {item.nextStage}</span> : null}
                            {item.remarks && <p className="grant-applications__history-remarks">Remarks: {item.remarks}</p>}
                          </div>
                        </li>
                      ))}
                  </ol>
                ) : (
                  <p className="grant-applications__help">Application has not entered verification review yet.</p>
                )}
              </section>
            </>
          )}
        </section>
      )}
    </section>
  );
}

export default GrantApplicationManagement;
