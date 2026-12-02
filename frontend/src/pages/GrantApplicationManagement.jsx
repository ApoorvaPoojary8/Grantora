import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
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
import {
  getMyBeneficiaryProfile,
  createBeneficiary,
  updateMyBeneficiaryProfile,
} from "../services/beneficiaryService";
import { getSchemes } from "../services/schemeService";
import {
  formatLocalizedDate,
  formatLocalizedDateTime,
  translateEnum,
} from "../i18n/helpers";
import "../styles/GrantApplicationManagement.css";

const APPLICATION_STATUSES = [
  "DRAFT",
  "INELIGIBLE",
  "NOT_ELIGIBLE_SCORE",
  "DOCUMENTS_PENDING",
  "READY_FOR_VERIFICATION",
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
const WIZARD_STEP_NUMBERS = [1, 2, 3, 4, 5];
const INLINE_PROFILE_CATEGORIES = ["General", "OBC", "SC", "ST", "EWS", "Farmer", "Other"];

const emptyForm = {
  schemeId: "",
  applicationDetails: "",
  requestedAmount: "",
  mandatoryRuleResponses: {},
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
            result.questionText === question.questionText)
      );
      if (resultIndex === -1) {
        return [];
      }
      usedResults.add(resultIndex);
      const found = results[resultIndex];
      if (question.questionType === "MULTI_SELECT") {
        const vals =
          found.selectedValues && found.selectedValues.length > 0
            ? found.selectedValues
            : found.answerValue
              ? found.answerValue.split(",").map((v) => v.trim()).filter(Boolean)
              : [];
        return [[question.id, vals]];
      }
      return found.answerValue ? [[question.id, found.answerValue]] : [];
    })
  );
}

function getEditableMandatoryResponses(application) {
  return Object.fromEntries(
    (application.mandatoryRuleResponses || [])
      .filter((r) => r && r.ruleKey)
      .map((r) => [r.ruleKey, r.value || ""])
  );
}

function buildEligibilityAnswersPayload(answersMap, scheme) {
  const questions = scheme?.eligibilityQuestions || [];
  return Object.entries(answersMap || {})
    .flatMap(([questionId, val]) => {
      const q = questions.find((item) => String(item.id) === String(questionId));
      if (q?.questionType === "MULTI_SELECT" || Array.isArray(val)) {
        const arr = Array.isArray(val) ? val.filter(Boolean) : [];
        if (arr.length === 0) return [];
        return [{ questionId: Number(questionId), answer: arr.join(","), selectedValues: arr }];
      }
      if (val == null || String(val).trim() === "") return [];
      return [{ questionId: Number(questionId), answer: String(val).trim(), selectedValues: null }];
    });
}

function buildMandatoryResponsesPayload(responsesMap) {
  return Object.entries(responsesMap || {})
    .filter(([, val]) => val != null && String(val).trim() !== "")
    .map(([ruleKey, val]) => ({ ruleKey, value: String(val).trim() }));
}

function calculateAgeFromDob(dob) {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

function statusPillTone(status) {
  switch (status) {
    case "READY_FOR_VERIFICATION":
    case "ELIGIBLE":
    case "APPROVED":
    case "PASS":
    case "COMPLETE":
      return "ready_for_verification";
    case "DOCUMENTS_PENDING":
    case "INCOMPLETE":
    case "NEEDS_CORRECTION":
      return "documents_pending";
    case "INELIGIBLE":
    case "NOT_ELIGIBLE_SCORE":
    case "FAIL":
    case "REJECTED":
      return "ineligible";
    default:
      return (status || "neutral").toLowerCase();
  }
}

function GrantApplicationManagement() {
  const { t, i18n } = useTranslation();
  const role = localStorage.getItem("role");
  const isBeneficiary = role === "BENEFICIARY";
  const isAdmin = role === "ADMIN";

  const [applications, setApplications] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(0);
  const [pageInfo, setPageInfo] = useState({ totalPages: 0, totalElements: 0 });
  const [schemes, setSchemes] = useState([]);
  const [beneficiaryProfile, setBeneficiaryProfile] = useState(null);
  const [profileForm, setProfileForm] = useState({
    dateOfBirth: "",
    annualIncome: "",
    category: "",
    state: "",
    district: "",
    address: "",
    phone: "",
  });
  const [editingProfileInline, setEditingProfileInline] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [wizardStep, setWizardStep] = useState(1);
  const [editingId, setEditingId] = useState(null);
  const [editingStatus, setEditingStatus] = useState(null);
  const [editingExistingDocs, setEditingExistingDocs] = useState([]);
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

  const [pendingDocType, setPendingDocType] = useState("");
  const [uploadingPendingDoc, setUploadingPendingDoc] = useState(false);

  const [liveEligibility, setLiveEligibility] = useState(null);
  const [checkingEligibility, setCheckingEligibility] = useState(false);

  const [trackRef, setTrackRef] = useState("");
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState("");

  const loadApplications = async () => {
    setLoading(true);
    setError("");
    try {
      const [applicationsResponse, schemesResponse, profileResponse] = await Promise.all([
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
        isBeneficiary ? getMyBeneficiaryProfile().catch(() => ({ data: null })) : Promise.resolve({ data: null }),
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
      if (profileResponse?.data) {
        setBeneficiaryProfile(profileResponse.data);
        setProfileForm({
          dateOfBirth: profileResponse.data.dateOfBirth || "",
          annualIncome: profileResponse.data.annualIncome ?? "",
          category: profileResponse.data.category || "",
          state: profileResponse.data.state || "",
          district: profileResponse.data.district || "",
          address: profileResponse.data.address || "",
          phone: profileResponse.data.phone || "",
        });
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          t("application.loadError")
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApplications();
  }, [isAdmin, isBeneficiary, page, statusFilter]);

  useEffect(
    () => () => {
      if (documentPreview?.url) URL.revokeObjectURL(documentPreview.url);
    },
    [documentPreview?.url]
  );

  const availableSchemes = schemes.filter((scheme) => scheme.status === "ACTIVE");
  const selectedScheme = schemes.find((scheme) => String(scheme.id) === form.schemeId);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: value,
      ...(name === "schemeId"
        ? { eligibilityAnswers: {}, mandatoryRuleResponses: {} }
        : {}),
    }));
    setLiveEligibility(null);
  };

  const handleSaveInlineProfile = async (event) => {
    event.preventDefault();
    setSavingProfile(true);
    setActionError("");
    try {
      const payload = {
        dateOfBirth: profileForm.dateOfBirth || null,
        annualIncome: profileForm.annualIncome === "" ? null : Number(profileForm.annualIncome),
        address: profileForm.address,
        state: profileForm.state,
        district: profileForm.district,
        category: profileForm.category,
        phone: profileForm.phone,
      };
      const res = beneficiaryProfile?.id != null
        ? await updateMyBeneficiaryProfile(payload)
        : await createBeneficiary(payload);
      setBeneficiaryProfile(res.data);
      setEditingProfileInline(false);
      setLiveEligibility(null);
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          t("application.profileUpdateError")
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddFileForType = (docType, fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    const newItems = files.map((file) => ({
      file,
      documentType: docType || selectedDocType || "Supporting Document",
    }));
    setDocumentsToUpload((prev) => [...prev, ...newItems]);
    setLiveEligibility(null);
  };

  const handleRemoveFileToUpload = (index) => {
    setDocumentsToUpload((prev) => prev.filter((_, i) => i !== index));
    setLiveEligibility(null);
  };

  const resetForm = () => {
    setForm({ ...emptyForm, eligibilityAnswers: {}, mandatoryRuleResponses: {} });
    setEditingId(null);
    setEditingStatus(null);
    setEditingExistingDocs([]);
    setDocumentsToUpload([]);
    setSelectedDocType("");
    setLiveEligibility(null);
    setWizardStep(1);
  };

  const handleRunEligibilityCheck = async () => {
    if (!form.schemeId) {
      setActionError(t("application.selectSchemeError"));
      return null;
    }
    setCheckingEligibility(true);
    setActionError("");
    try {
      const uploadedTypes = [
        ...editingExistingDocs.map((d) => d.documentType).filter(Boolean),
        ...documentsToUpload.map((d) => d.documentType).filter(Boolean),
      ];
      const payload = {
        schemeId: Number(form.schemeId),
        eligibilityAnswers: buildEligibilityAnswersPayload(form.eligibilityAnswers, selectedScheme),
        mandatoryRuleResponses: buildMandatoryResponsesPayload(form.mandatoryRuleResponses),
        uploadedDocumentTypes: uploadedTypes,
      };
      const response = await checkEligibility(payload);
      setLiveEligibility(response.data);
      return response.data;
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          t("application.evalError")
      );
      return null;
    } finally {
      setCheckingEligibility(false);
    }
  };

  const handleNextStep = async () => {
    setActionError("");
    if (wizardStep === 1) {
      if (!form.schemeId) {
        setActionError(t("application.selectSchemeContinue"));
        return;
      }
      if (!form.applicationDetails.trim()) {
        setActionError(t("application.enterDetailsError"));
        return;
      }
      if (!form.requestedAmount || Number(form.requestedAmount) <= 0) {
        setActionError(t("application.validAmountError"));
        return;
      }
    }
    if (wizardStep === 2 && selectedScheme) {
      const missingReq = (selectedScheme.eligibilityQuestions || []).find((q) => {
        if (!q.required) return false;
        const val = form.eligibilityAnswers[q.id];
        if (q.questionType === "MULTI_SELECT") {
          return !Array.isArray(val) || val.length === 0;
        }
        return val == null || String(val).trim() === "";
      });
      if (missingReq) {
        setActionError(
          t("application.requiredQuestionError", {
            question: missingReq.questionText,
          })
        );
        return;
      }
    }
    if (wizardStep === 3) {
      await handleRunEligibilityCheck();
    }
    setWizardStep((s) => Math.min(4, s + 1));
  };

  const handleSaveDraft = async () => {
    if (!form.schemeId || !form.applicationDetails.trim() || !form.requestedAmount) {
      setActionError(t("application.draftRequiredError"));
      return;
    }
    setSaving(true);
    setActionError("");
    setSuccessMessage("");

    try {
      const payload = {
        applicationDetails: form.applicationDetails.trim(),
        requestedAmount: Number(form.requestedAmount),
        eligibilityAnswers: buildEligibilityAnswersPayload(form.eligibilityAnswers, selectedScheme),
        mandatoryRuleResponses: buildMandatoryResponsesPayload(form.mandatoryRuleResponses),
      };
      let savedApplication;
      if (editingId) {
        savedApplication = (await updateApplication(editingId, payload)).data;
      } else {
        savedApplication = (
          await createApplication({ ...payload, schemeId: Number(form.schemeId) })
        ).data;
      }

      for (const item of documentsToUpload) {
        await uploadApplicationDocument(savedApplication.id, item.file, item.documentType);
      }

      setSuccessMessage(
        editingId
          ? t("application.draftUpdated")
          : t("application.draftSaved", {
              ref: savedApplication.referenceNumber || t("application.generated"),
            })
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
          t("application.draftSaveError")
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
        eligibilityAnswers: buildEligibilityAnswersPayload(form.eligibilityAnswers, selectedScheme),
        mandatoryRuleResponses: buildMandatoryResponsesPayload(form.mandatoryRuleResponses),
      };
      let savedApplication;
      if (editingId) {
        savedApplication = (await updateApplication(editingId, payload)).data;
      } else {
        savedApplication = (
          await createApplication({ ...payload, schemeId: Number(form.schemeId) })
        ).data;
      }

      for (const item of documentsToUpload) {
        await uploadApplicationDocument(savedApplication.id, item.file, item.documentType);
      }

      savedApplication = (await submitApplication(savedApplication.id)).data;

      const evalOutcome = savedApplication.eligibilityEvaluation?.eligibilityStatus;
      if (evalOutcome === "INELIGIBLE") {
        setSuccessMessage(
          t("application.submitIneligible", { ref: savedApplication.referenceNumber })
        );
      } else if (evalOutcome === "NOT_ELIGIBLE_SCORE") {
        setSuccessMessage(
          t("application.submitNotEligibleScore", { ref: savedApplication.referenceNumber })
        );
      } else if (evalOutcome === "DOCUMENTS_PENDING") {
        setSuccessMessage(
          t("application.submitDocsPending", { ref: savedApplication.referenceNumber })
        );
      } else {
        setSuccessMessage(
          t("application.submitReady", { ref: savedApplication.referenceNumber })
        );
      }

      resetForm();
      setWizardStep(5);
      await loadApplications();
      if (savedApplication?.id) {
        await handleViewDetails(savedApplication.id);
      }
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          t("application.submitFailed")
      );
    } finally {
      setSaving(false);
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
      const firstMissing = response.data?.eligibilityEvaluation?.missingDocuments?.[0] || "";
      setPendingDocType(firstMissing);
    } catch (err) {
      setDetailsError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          t("application.detailsLoadError")
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleUploadPendingDocument = async (event, overrideDocType) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !selectedApplication) return;
    const docType = overrideDocType || pendingDocType || "Supporting Document";
    setUploadingPendingDoc(true);
    setActionError("");
    setSuccessMessage("");
    try {
      await uploadApplicationDocument(selectedApplication.id, file, docType);
      setSuccessMessage(
        t("application.docUploadSuccess", {
          docType: translateEnum(t, "presetDocuments", docType, docType),
          fileName: file.name,
        })
      );
      await loadApplications();
      await handleViewDetails(selectedApplication.id);
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          t("application.docUploadError")
      );
    } finally {
      setUploadingPendingDoc(false);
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
          t("application.trackNotFound", { ref: trackRef })
      );
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleEdit = (application) => {
    const scheme = schemes.find((item) => item.id === application.schemeId);
    setEditingId(application.id);
    setEditingStatus(application.status);
    setEditingExistingDocs(application.documents || []);
    setDocumentsToUpload([]);
    setForm({
      schemeId: String(application.schemeId),
      applicationDetails: application.applicationDetails,
      requestedAmount: String(application.requestedAmount),
      mandatoryRuleResponses: getEditableMandatoryResponses(application),
      eligibilityAnswers: getEditableEligibilityAnswers(application, scheme),
    });
    setWizardStep(application.status === "DOCUMENTS_PENDING" ? 3 : 1);
    setLiveEligibility(application.eligibilityEvaluation || null);
    setActionError("");
    setSuccessMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmitDraft = async (application) => {
    const isCorrection = application.status === "NEEDS_CORRECTION";
    const isReady = application.status === "READY_FOR_VERIFICATION";
    const ref = application.referenceNumber || application.id;
    const confirmMessage = isReady
      ? t("application.confirmReadySubmit", { ref })
      : isCorrection
        ? t("application.confirmCorrectionSubmit")
        : t("application.confirmEvaluateSubmit", { ref });
    if (!window.confirm(confirmMessage)) {
      return;
    }
    setActionError("");
    setSuccessMessage("");
    try {
      const res = await submitApplication(application.id);
      const evalOutcome = res.data?.eligibilityEvaluation?.eligibilityStatus;
      const resolvedRef = res.data.referenceNumber || res.data.id;
      setSuccessMessage(
        evalOutcome === "READY_FOR_VERIFICATION" || res.data.status === "SUBMITTED"
          ? t("application.submitSuccessReady", { ref: resolvedRef })
          : t("application.submitSuccessEvaluated", {
              ref: resolvedRef,
              status: evalOutcome
                ? translateEnum(t, "eligibilityStatus", evalOutcome)
                : translateEnum(t, "applicationStatus", res.data.status),
            })
      );
      await loadApplications();
      await handleViewDetails(application.id);
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          t("application.submitError")
      );
    }
  };

  const handleDeleteDraft = async (application) => {
    const ref = application.referenceNumber || application.id;
    if (!window.confirm(t("application.confirmDeleteDraft", { ref }))) {
      return;
    }
    setActionError("");
    setSuccessMessage("");
    try {
      await deleteDraftApplication(application.id);
      setSuccessMessage(t("application.deleteDraftSuccess"));
      if (selectedApplication?.id === application.id) setSelectedApplication(null);
      await loadApplications();
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          t("application.deleteDraftError")
      );
    }
  };

  const handleDeleteExistingDocument = async (docId) => {
    if (!window.confirm(t("application.confirmDeleteDoc"))) return;
    try {
      await deleteApplicationDocument(selectedApplication.id, docId);
      await handleViewDetails(selectedApplication.id);
      await loadApplications();
    } catch (err) {
      setActionError(err.response?.data?.message || t("application.deleteDocError"));
    }
  };

  const handleWithdraw = async (application) => {
    const ref = application.referenceNumber || application.id;
    if (!window.confirm(t("application.confirmWithdraw", { ref }))) {
      return;
    }
    setActionError("");
    setSuccessMessage("");
    try {
      await withdrawApplication(application.id);
      setSuccessMessage(t("application.withdrawSuccess"));
      await loadApplications();
      await handleViewDetails(application.id);
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          t("application.withdrawError")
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
      setDetailsError(err.response?.data?.message || t("application.downloadDocError"));
    }
  };

  const handleDocumentPreview = async (applicationId, document) => {
    setDetailsError("");
    try {
      const response = await downloadApplicationDocument(applicationId, document.id);
      const url = URL.createObjectURL(response.data);
      setDocumentPreview({ url, contentType: document.contentType, fileName: document.fileName });
    } catch (err) {
      setDetailsError(err.response?.data?.message || t("application.previewDocError"));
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

  const getStageSteps = (app) => {
    const isApproved = app.status === "APPROVED";
    const isRejected = app.status === "REJECTED";
    const isNeedsCorrection = app.status === "NEEDS_CORRECTION";
    const isWithdrawn = app.status === "WITHDRAWN";
    const preVerification = ["DRAFT", "INELIGIBLE", "NOT_ELIGIBLE_SCORE", "DOCUMENTS_PENDING", "READY_FOR_VERIFICATION"].includes(app.status);

    return [
      { id: "SUBMITTED", label: t("application.stageEligibleSubmitted"), done: !preVerification },
      {
        id: "FIELD_VERIFICATION",
        label: t("application.stageFieldVerification"),
        done: ["DISTRICT_REVIEW", "STATE_REVIEW", "APPROVED"].includes(app.status),
        active: app.status === "FIELD_VERIFICATION" || (app.status === "UNDER_VERIFICATION" && app.workflowStage === "FIELD"),
      },
      {
        id: "DISTRICT_REVIEW",
        label: t("application.stageDistrictReview"),
        done: ["STATE_REVIEW", "APPROVED"].includes(app.status),
        active: app.status === "DISTRICT_REVIEW" || (app.status === "UNDER_VERIFICATION" && app.workflowStage === "DISTRICT"),
      },
      {
        id: "STATE_REVIEW",
        label: t("application.stageStateApproval"),
        done: isApproved,
        active: app.status === "STATE_REVIEW" || (app.status === "UNDER_VERIFICATION" && app.workflowStage === "STATE"),
      },
      {
        id: "FINAL",
        label: isRejected
          ? translateEnum(t, "applicationStatus", "REJECTED")
          : isWithdrawn
            ? translateEnum(t, "applicationStatus", "WITHDRAWN")
            : isNeedsCorrection
              ? translateEnum(t, "applicationStatus", "NEEDS_CORRECTION")
              : translateEnum(t, "applicationStatus", "APPROVED"),
        done: isApproved || isRejected || isWithdrawn,
        active: isNeedsCorrection || isApproved || isRejected,
        special: isRejected ? "rejected" : isNeedsCorrection ? "warning" : isApproved ? "approved" : null,
      },
    ];
  };

  const isDocProvidedInWizard = (docName) => {
    const target = (docName || "").trim().toLowerCase();
    const inExisting = editingExistingDocs.some(
      (d) => (d.documentType || "").trim().toLowerCase() === target
    );
    const inStaged = documentsToUpload.some(
      (d) => (d.documentType || "").trim().toLowerCase() === target
    );
    return inExisting || inStaged;
  };

  return (
    <section className="grant-applications" aria-labelledby="grant-applications-heading">
      <div className="grant-applications__heading">
        <div>
          <h2 id="grant-applications-heading">{t("application.title")}</h2>
          <p>
            {isBeneficiary
              ? t("application.beneficiarySubtitle")
              : t("application.reviewerSubtitle")}
          </p>
        </div>
        <button
          className="grant-applications__button grant-applications__button--secondary"
          type="button"
          onClick={handleRefresh}
          disabled={loading}
        >
          {loading ? t("common.loading") : t("common.refresh")}
        </button>
      </div>

      <div className="grant-applications__tracking-card">
        <form onSubmit={handleTrackByReference} className="grant-applications__tracking-form">
          <label htmlFor="track-ref-input">{t("application.trackLabel")}</label>
          <div className="grant-applications__tracking-input-group">
            <input
              id="track-ref-input"
              type="text"
              placeholder={t("application.trackPlaceholder")}
              value={trackRef}
              onChange={(e) => setTrackRef(e.target.value)}
            />
            <button
              className="grant-applications__button grant-applications__button--primary"
              type="submit"
              disabled={trackingLoading || !trackRef.trim()}
            >
              {trackingLoading ? t("application.tracking") : t("application.trackButton")}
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
            {t("common.tryAgain")}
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

      {isBeneficiary && (
        <div className="grant-applications__form">
          <div className="grant-applications__form-header">
            <h3>
              {editingId
                ? editingStatus === "NEEDS_CORRECTION"
                  ? t("application.editCorrectionTitle")
                  : editingStatus === "DOCUMENTS_PENDING"
                    ? t("application.editPendingDocsTitle")
                    : t("application.editDraftTitle")
                : t("application.newAppTitle")}
            </h3>
            {editingId && (
              <span className="grant-applications__status grant-applications__status--secondary">
                {t("application.editingBadge", {
                  id: editingId,
                  status: translateEnum(t, "applicationStatus", editingStatus),
                })}
              </span>
            )}
          </div>

          <nav className="grant-applications__wizard-nav" aria-label={t("application.wizardAria")}>
            {WIZARD_STEP_NUMBERS.map((stepNum) => {
              const clickable = stepNum <= 4;
              const isActive = wizardStep === stepNum;
              const isDone = wizardStep > stepNum || (stepNum === 5 && selectedApplication?.eligibilityEvaluation);
              return (
                <button
                  key={stepNum}
                  type="button"
                  disabled={!clickable && !selectedApplication?.eligibilityEvaluation}
                  onClick={() => {
                    if (clickable) setWizardStep(stepNum);
                  }}
                  className={`grant-applications__wizard-step ${isActive ? "is-active" : ""} ${isDone ? "is-done" : ""}`}
                >
                  <span className="grant-applications__wizard-num">
                    {t("application.stepLabel", { number: stepNum })}
                  </span>
                  <span className="grant-applications__wizard-title">
                    {t(`application.wizardSteps.${stepNum}`)}
                  </span>
                </button>
              );
            })}
          </nav>

          {wizardStep === 1 && (
            <div className="grant-applications__wizard-panel">
              <h4>{t("application.step1Heading")}</h4>

              <label>
                {t("application.grantScheme")} <span className="grant-applications__required">*</span>
                <select
                  name="schemeId"
                  value={form.schemeId}
                  onChange={handleChange}
                  required
                  disabled={Boolean(editingId)}
                >
                  <option value="">{t("application.selectActiveScheme")}</option>
                  {availableSchemes.map((scheme) => (
                    <option key={scheme.id} value={scheme.id}>
                      {scheme.schemeName} ({scheme.schemeCategory || t("common.general")})
                    </option>
                  ))}
                </select>
              </label>

              {selectedScheme && (
                <div className="grant-applications__scheme-meta-box">
                  <div className="grant-applications__scheme-meta-header">
                    <strong>{selectedScheme.schemeName}</strong>
                    {selectedScheme.schemeCategory && (
                      <span className="grant-applications__category-chip">{selectedScheme.schemeCategory}</span>
                    )}
                  </div>
                  <p className="grant-applications__scheme-desc">{selectedScheme.description}</p>
                  <div className="grant-applications__scheme-meta-grid">
                    <div>
                      <span className="grant-applications__meta-label">{t("application.department")}</span>
                      <span>{selectedScheme.department || t("common.general")}</span>
                    </div>
                    <div>
                      <span className="grant-applications__meta-label">{t("application.grantRange")}</span>
                      <span>
                        ₹{selectedScheme.minimumGrantAmount ?? 0} – ₹{selectedScheme.maximumGrantAmount ?? t("common.uncapped")}
                      </span>
                    </div>
                    <div>
                      <span className="grant-applications__meta-label">{t("application.minQuestionnaireScore")}</span>
                      <span>
                        {selectedScheme.minimumEligibilityScore != null && selectedScheme.totalScore != null
                          ? `${selectedScheme.minimumEligibilityScore} / ${selectedScheme.totalScore} (${selectedScheme.eligibilityThreshold ?? 0}%)`
                          : `${selectedScheme.eligibilityThreshold ?? 0}%`}
                      </span>
                    </div>
                    <div>
                      <span className="grant-applications__meta-label">{t("application.requiredDocs")}</span>
                      <span>
                        {t("application.docCount", {
                          count: (selectedScheme.requiredDocuments || []).length,
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="grant-applications__profile-check-card">
                <div className="grant-applications__profile-check-header">
                  <strong>{t("application.profileSummaryTitle")}</strong>
                  <button
                    type="button"
                    className="grant-applications__button grant-applications__button--secondary"
                    onClick={() => setEditingProfileInline((v) => !v)}
                  >
                    {editingProfileInline
                      ? t("application.closeProfileEditor")
                      : t("application.updateProfileInfo")}
                  </button>
                </div>

                {!editingProfileInline ? (
                  <div className="grant-applications__scheme-meta-grid">
                    <div>
                      <span className="grant-applications__meta-label">{t("application.ageDob")}</span>
                      <span>
                        {beneficiaryProfile?.dateOfBirth
                          ? `${calculateAgeFromDob(beneficiaryProfile.dateOfBirth)} ${t("common.yrs")} (${beneficiaryProfile.dateOfBirth})`
                          : t("common.missing")}
                      </span>
                    </div>
                    <div>
                      <span className="grant-applications__meta-label">{t("application.annualIncome")}</span>
                      <span>
                        {beneficiaryProfile?.annualIncome != null
                          ? `₹${beneficiaryProfile.annualIncome}`
                          : t("common.missing")}
                      </span>
                    </div>
                    <div>
                      <span className="grant-applications__meta-label">{t("application.category")}</span>
                      <span>
                        {beneficiaryProfile?.category
                          ? translateEnum(t, "beneficiaryCategory", beneficiaryProfile.category, beneficiaryProfile.category)
                          : t("common.missing")}
                      </span>
                    </div>
                    <div>
                      <span className="grant-applications__meta-label">{t("application.locationDistrictState")}</span>
                      <span>
                        {[beneficiaryProfile?.district, beneficiaryProfile?.state].filter(Boolean).join(", ") || t("common.missing")}
                      </span>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSaveInlineProfile} className="grant-applications__inline-profile-form">
                    <label>
                      {t("application.dateOfBirth")}
                      <input
                        type="date"
                        value={profileForm.dateOfBirth}
                        onChange={(e) => setProfileForm((p) => ({ ...p, dateOfBirth: e.target.value }))}
                        required
                      />
                    </label>
                    <label>
                      {t("application.annualIncomeCurrency")}
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={profileForm.annualIncome}
                        onChange={(e) => setProfileForm((p) => ({ ...p, annualIncome: e.target.value }))}
                        required
                      />
                    </label>
                    <label>
                      {t("application.categoryLabel")}
                      <select
                        value={profileForm.category}
                        onChange={(e) => setProfileForm((p) => ({ ...p, category: e.target.value }))}
                        required
                      >
                        <option value="">{t("application.selectCategory")}</option>
                        {INLINE_PROFILE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {translateEnum(t, "beneficiaryCategory", cat, cat)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {t("application.state")}
                      <input
                        type="text"
                        value={profileForm.state}
                        onChange={(e) => setProfileForm((p) => ({ ...p, state: e.target.value }))}
                        required
                      />
                    </label>
                    <label>
                      {t("application.district")}
                      <input
                        type="text"
                        value={profileForm.district}
                        onChange={(e) => setProfileForm((p) => ({ ...p, district: e.target.value }))}
                        required
                      />
                    </label>
                    <button
                      type="submit"
                      className="grant-applications__button grant-applications__button--primary"
                      disabled={savingProfile}
                    >
                      {savingProfile ? t("application.savingProfile") : t("application.saveProfileInfo")}
                    </button>
                  </form>
                )}
              </div>

              {selectedScheme && (selectedScheme.mandatoryRules || []).length > 0 && (
                <section className="grant-applications__eligibility">
                  <h4>{t("application.mandatoryConditionsHeading")}</h4>
                  <p className="grant-applications__help">
                    {t("application.mandatoryConditionsHelp")}
                  </p>
                  {selectedScheme.mandatoryRules.map((rule) => {
                    const val = form.mandatoryRuleResponses[rule.ruleKey] || "";
                    const updateRuleVal = (newVal) => {
                      setForm((c) => ({
                        ...c,
                        mandatoryRuleResponses: {
                          ...c.mandatoryRuleResponses,
                          [rule.ruleKey]: newVal,
                        },
                      }));
                      setLiveEligibility(null);
                    };
                    return (
                      <label key={rule.ruleKey}>
                        <span>
                          {rule.ruleName}
                          {rule.required ? <span className="grant-applications__required"> *</span> : ` (${t("common.optional").toLowerCase()})`}
                        </span>
                        {rule.description && (
                          <small className="grant-applications__field-hint">{rule.description}</small>
                        )}
                        {rule.ruleType === "BOOLEAN" ? (
                          <select value={val} onChange={(e) => updateRuleVal(e.target.value)}>
                            <option value="">{t("application.selectYesNo")}</option>
                            <option value="YES">{t("common.yes")}</option>
                            <option value="NO">{t("common.no")}</option>
                          </select>
                        ) : rule.ruleType === "SELECT" ? (
                          <select value={val} onChange={(e) => updateRuleVal(e.target.value)}>
                            <option value="">{t("application.selectOption")}</option>
                            {(rule.options || []).map((opt) => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                        ) : ["NUMBER_MAX", "NUMBER_MIN", "NUMBER_RANGE"].includes(rule.ruleType) ? (
                          <input
                            type="number"
                            step="0.01"
                            value={val}
                            onChange={(e) => updateRuleVal(e.target.value)}
                            placeholder={t("application.enterNumeric")}
                          />
                        ) : (
                          <input
                            type="text"
                            value={val}
                            onChange={(e) => updateRuleVal(e.target.value)}
                            placeholder={t("application.enterResponse")}
                          />
                        )}
                      </label>
                    );
                  })}
                </section>
              )}

              <label>
                {t("application.proposalDetails")} <span className="grant-applications__required">*</span>
                <textarea
                  name="applicationDetails"
                  placeholder={t("application.proposalPlaceholder")}
                  value={form.applicationDetails}
                  onChange={handleChange}
                  maxLength="10000"
                  rows="3"
                  required
                />
              </label>

              <label>
                {t("application.requestedAmount")} <span className="grant-applications__required">*</span>
                <input
                  name="requestedAmount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder={t("application.requestedAmountPlaceholder")}
                  value={form.requestedAmount}
                  onChange={handleChange}
                  required
                />
              </label>
            </div>
          )}

          {wizardStep === 2 && (
            <div className="grant-applications__wizard-panel">
              <h4>{t("application.step2Heading")}</h4>
              <p className="grant-applications__help">
                {t("application.step2Help", {
                  min: selectedScheme?.minimumEligibilityScore ?? `${selectedScheme?.eligibilityThreshold ?? 0}%`,
                  total: selectedScheme?.totalScore ?? t("application.configuredTotal"),
                })}
              </p>

              {selectedScheme && (selectedScheme.eligibilityQuestions || []).length > 0 ? (
                <section className="grant-applications__eligibility">
                  {selectedScheme.eligibilityQuestions.map((question, qIdx) => {
                    const currentVal = form.eligibilityAnswers[question.id];
                    return (
                      <div key={question.id} className="grant-applications__question-card">
                        <div className="grant-applications__question-top">
                          <strong>
                            {qIdx + 1}. {question.questionText}
                            {question.required ? <span className="grant-applications__required"> *</span> : ` (${t("common.optional").toLowerCase()})`}
                          </strong>
                          {question.weight != null && (
                            <span className="grant-applications__weight-pill">
                              {t("application.maxWeight", { weight: question.weight })}
                            </span>
                          )}
                        </div>

                        {question.questionType === "MULTI_SELECT" ? (
                          <div className="grant-applications__multiselect-list">
                            {(question.answerOptions || []).map((option) => {
                              const selectedArr = Array.isArray(currentVal) ? currentVal : [];
                              const checked = selectedArr.includes(option.value);
                              return (
                                <label key={option.value} className="grant-applications__checkbox-row">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) => {
                                      const next = e.target.checked
                                        ? [...selectedArr, option.value]
                                        : selectedArr.filter((v) => v !== option.value);
                                      setForm((c) => ({
                                        ...c,
                                        eligibilityAnswers: { ...c.eligibilityAnswers, [question.id]: next },
                                      }));
                                      setLiveEligibility(null);
                                    }}
                                  />
                                  <span>{option.label}</span>
                                </label>
                              );
                            })}
                          </div>
                        ) : question.questionType === "NUMERIC_RANGE" ? (
                          <input
                            type="number"
                            step="0.01"
                            value={currentVal || ""}
                            placeholder={t("application.enterNumeric")}
                            onChange={(e) => {
                              setForm((c) => ({
                                ...c,
                                eligibilityAnswers: { ...c.eligibilityAnswers, [question.id]: e.target.value },
                              }));
                              setLiveEligibility(null);
                            }}
                          />
                        ) : (
                          <select
                            value={currentVal || ""}
                            onChange={(e) => {
                              setForm((c) => ({
                                ...c,
                                eligibilityAnswers: { ...c.eligibilityAnswers, [question.id]: e.target.value },
                              }));
                              setLiveEligibility(null);
                            }}
                          >
                            <option value="">{t("application.selectAnswerOption")}</option>
                            {(question.answerOptions || []).map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    );
                  })}
                </section>
              ) : (
                <p className="grant-applications__help">{t("application.noQuestionnaire")}</p>
              )}
            </div>
          )}

          {wizardStep === 3 && (
            <div className="grant-applications__wizard-panel">
              <h4>{t("application.step3Heading")}</h4>
              <p className="grant-applications__help">{t("application.step3Help")}</p>

              {(selectedScheme?.requiredDocuments || []).length > 0 && (
                <div className="grant-applications__checklist-upload">
                  <h5>{t("application.mandatoryDocChecklist")}</h5>
                  <ul className="grant-applications__doc-checklist-grid">
                    {selectedScheme.requiredDocuments.map((reqDoc) => {
                      const provided = isDocProvidedInWizard(reqDoc);
                      return (
                        <li key={reqDoc} className={`grant-applications__doc-slot ${provided ? "is-complete" : "is-missing"}`}>
                          <div className="grant-applications__doc-slot-info">
                            <strong>{translateEnum(t, "presetDocuments", reqDoc, reqDoc)}</strong>
                            <span className={`grant-applications__status-tag ${provided ? "is-pass" : "is-missing"}`}>
                              {provided ? t("application.uploadedStaged") : t("application.missingStatus")}
                            </span>
                          </div>
                          <label className="grant-applications__upload-inline-btn">
                            <span>{provided ? t("application.replaceAddFile") : t("application.uploadFile")}</span>
                            <input
                              type="file"
                              accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                              onChange={(e) => {
                                handleAddFileForType(reqDoc, e.target.files);
                                e.target.value = "";
                              }}
                            />
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="grant-applications__upload-inputs" style={{ marginTop: "14px" }}>
                <label className="grant-applications__upload-doc-type">
                  {t("application.additionalDocType")}
                  <select value={selectedDocType} onChange={(e) => setSelectedDocType(e.target.value)}>
                    <option value="">{translateEnum(t, "presetDocuments", "Other Supporting Document")}</option>
                    {(selectedScheme?.requiredDocuments || []).map((doc) => (
                      <option key={doc} value={doc}>
                        {translateEnum(t, "presetDocuments", doc, doc)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grant-applications__upload-file-btn">
                  {t("application.attachSupportingFile")}
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                    onChange={(e) => {
                      handleAddFileForType(selectedDocType || "Other Supporting Document", e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>

              {documentsToUpload.length > 0 && (
                <div className="grant-applications__staged-docs">
                  <h5>{t("application.stagedDocsTitle", { count: documentsToUpload.length })}</h5>
                  <ul>
                    {documentsToUpload.map((item, idx) => (
                      <li key={idx}>
                        <span className="grant-applications__doc-type-badge">
                          {translateEnum(t, "presetDocuments", item.documentType, item.documentType)}
                        </span>{" "}
                        <strong>{item.file.name}</strong> ({(item.file.size / 1024).toFixed(1)} {t("common.kb")})
                        <button
                          type="button"
                          className="grant-applications__doc-remove-btn"
                          onClick={() => handleRemoveFileToUpload(idx)}
                        >
                          ✕ {t("common.remove")}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {wizardStep === 4 && (
            <div className="grant-applications__wizard-panel">
              <h4>{t("application.step4Heading")}</h4>
              <p className="grant-applications__help">{t("application.step4Help")}</p>

              <div className="grant-applications__review-summary-grid">
                <div><strong>{t("application.reviewScheme")}</strong> {selectedScheme?.schemeName}</div>
                <div><strong>{t("application.reviewRequestedAmount")}</strong> ₹{form.requestedAmount}</div>
                <div className="grant-applications__detail-wide">
                  <strong>{t("application.reviewProposalDetails")}</strong> {form.applicationDetails}
                </div>
                <div>
                  <strong>{t("application.reviewDocsAttached")}</strong>{" "}
                  {t("application.fileCount", {
                    count: editingExistingDocs.length + documentsToUpload.length,
                  })}
                </div>
              </div>

              <div style={{ margin: "12px 0" }}>
                <button
                  type="button"
                  className="grant-applications__button grant-applications__button--secondary"
                  onClick={handleRunEligibilityCheck}
                  disabled={checkingEligibility}
                >
                  {checkingEligibility
                    ? t("application.evaluating")
                    : t("application.refreshEvalPreview")}
                </button>
              </div>

              {liveEligibility && (
                <ThreeLevelEvaluationCard
                  evaluation={liveEligibility}
                  title={t("application.evalPreviewTitle")}
                />
              )}
            </div>
          )}

          <div className="grant-applications__form-actions">
            {wizardStep > 1 && (
              <button
                type="button"
                className="grant-applications__button grant-applications__button--secondary"
                onClick={() => setWizardStep((s) => Math.max(1, s - 1))}
                disabled={saving}
              >
                {t("application.previousStep")}
              </button>
            )}
            <button
              type="button"
              className="grant-applications__button grant-applications__button--secondary"
              onClick={handleSaveDraft}
              disabled={saving || !form.schemeId}
            >
              {saving
                ? t("common.saving")
                : editingId
                  ? t("application.updateDraft")
                  : t("application.saveAsDraft")}
            </button>
            {wizardStep < 4 ? (
              <button
                type="button"
                className="grant-applications__button grant-applications__button--primary"
                onClick={handleNextStep}
                disabled={saving || availableSchemes.length === 0}
              >
                {t("application.nextStep")}
              </button>
            ) : (
              <button
                type="button"
                className="grant-applications__button grant-applications__button--primary"
                onClick={handleConfirmSubmit}
                disabled={saving}
              >
                {saving
                  ? t("application.evaluatingSubmitting")
                  : t("application.submitAndViewResult")}
              </button>
            )}
            {editingId && (
              <button
                type="button"
                className="grant-applications__button grant-applications__button--secondary"
                onClick={resetForm}
                disabled={saving}
              >
                {t("application.cancelEdit")}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="grant-applications__toolbar">
        <div className="grant-applications__search-bar">
          <input
            type="text"
            placeholder={t("application.searchPlaceholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {isAdmin && (
          <div className="grant-applications__filters">
            <label htmlFor="application-status-filter">{t("application.statusFilterLabel")}</label>
            <select
              id="application-status-filter"
              value={statusFilter}
              onChange={(event) => {
                setPage(0);
                setStatusFilter(event.target.value);
              }}
            >
              <option value="">{t("application.allStatuses")}</option>
              {APPLICATION_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {translateEnum(t, "applicationStatus", status)}
                </option>
              ))}
            </select>
            <span>
              {t("application.recordCount", { count: pageInfo.totalElements })}
            </span>
          </div>
        )}
      </div>

      <div className="grant-applications__table-wrap">
        <table className="grant-applications__table">
          <thead>
            <tr>
              <th scope="col">{t("application.colReference")}</th>
              {!isBeneficiary && <th scope="col">{t("application.colBeneficiary")}</th>}
              <th scope="col">{t("application.colScheme")}</th>
              <th scope="col">{t("application.colEligibilityEval")}</th>
              <th scope="col">{t("application.colRequestedAmount")}</th>
              <th scope="col">{t("application.colSubmittedDate")}</th>
              <th scope="col">{t("application.colCurrentStatus")}</th>
              <th scope="col">{t("application.colActions")}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="grant-applications__table-message" colSpan={isAdmin ? 8 : 7}>
                  {t("application.loadingApps")}
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td className="grant-applications__table-message" colSpan={isAdmin ? 8 : 7}>
                  {t("application.couldNotLoad")}
                </td>
              </tr>
            ) : filteredApplications.length === 0 ? (
              <tr>
                <td className="grant-applications__table-message" colSpan={isAdmin ? 8 : 7}>
                  {statusFilter || searchQuery
                    ? t("application.emptyMatching")
                    : t("application.emptyNone")}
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
                      <span className={`grant-applications__eligibility-pill grant-applications__eligibility-pill--${statusPillTone(application.eligibilityEvaluation.eligibilityStatus)}`}>
                        {translateEnum(t, "eligibilityStatus", application.eligibilityEvaluation.eligibilityStatus)} · {application.eligibilityEvaluation.pointsEarned ?? 0}/{application.eligibilityEvaluation.maximumAvailablePoints ?? 0} ({application.eligibilityEvaluation.scoreOutOf100 ?? "—"}%)
                      </span>
                    ) : (
                      <span className="grant-applications__eligibility-pill">{t("application.notEvaluated")}</span>
                    )}
                  </td>
                  <td>₹{application.requestedAmount}</td>
                  <td>
                    {application.submittedAt
                      ? formatLocalizedDate(application.submittedAt, i18n.language)
                      : t("application.draftUnsubmitted")}
                  </td>
                  <td>
                    <span className={`grant-applications__status grant-applications__status--${statusPillTone(application.status)}`}>
                      {translateEnum(t, "applicationStatus", application.status)}
                    </span>
                  </td>
                  <td>
                    <div className="grant-applications__actions">
                      <button
                        className="grant-applications__button grant-applications__button--secondary"
                        type="button"
                        onClick={() => handleViewDetails(application.id)}
                      >
                        {t("application.resultDetailsBtn")}
                      </button>
                      {isBeneficiary &&
                        ["DRAFT", "DOCUMENTS_PENDING", "READY_FOR_VERIFICATION", "NEEDS_CORRECTION"].includes(application.status) && (
                          <>
                            {["DRAFT", "NEEDS_CORRECTION"].includes(application.status) && (
                              <button
                                className="grant-applications__button grant-applications__button--secondary"
                                type="button"
                                onClick={() => handleEdit(application)}
                              >
                                {application.status === "NEEDS_CORRECTION"
                                  ? t("application.correctBtn")
                                  : t("common.edit")}
                              </button>
                            )}
                            <button
                              className="grant-applications__button grant-applications__button--primary"
                              type="button"
                              onClick={() => handleSubmitDraft(application)}
                              disabled={editingId === application.id}
                            >
                              {application.status === "READY_FOR_VERIFICATION"
                                ? t("application.sendToVerification")
                                : t("application.submitBtn")}
                            </button>
                            {application.status === "DRAFT" && (
                              <button
                                className="grant-applications__button grant-applications__button--danger"
                                type="button"
                                onClick={() => handleDeleteDraft(application)}
                              >
                                {t("common.delete")}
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
                            {t("application.withdrawBtn")}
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
        <nav className="grant-applications__pagination" aria-label={t("application.paginationAria")}>
          <button
            className="grant-applications__button grant-applications__button--secondary"
            type="button"
            onClick={() => setPage((current) => Math.max(0, current - 1))}
            disabled={page === 0 || loading}
          >
            {t("common.previous")}
          </button>
          <span>
            {t("common.pageOf", {
              current: page + 1,
              total: pageInfo.totalPages,
            })}
          </span>
          <button
            className="grant-applications__button grant-applications__button--secondary"
            type="button"
            onClick={() => setPage((current) => Math.min(pageInfo.totalPages - 1, current + 1))}
            disabled={page + 1 >= pageInfo.totalPages || loading}
          >
            {t("common.next")}
          </button>
        </nav>
      )}

      {(detailsLoading || detailsError || selectedApplication) && (
        <section
          className="grant-applications__details"
          aria-labelledby="application-details-heading"
          aria-live="polite"
        >
          <div className="grant-applications__details-header">
            <div>
              <h3 id="application-details-heading">
                {t("application.step5Heading")}
              </h3>
              {selectedApplication && (
                <span className="grant-applications__ref-badge-lg">
                  {t("application.refBadge", {
                    ref: selectedApplication.referenceNumber || `APP-${selectedApplication.id}`,
                  })}
                </span>
              )}
            </div>
            {selectedApplication && (
              <span className={`grant-applications__status grant-applications__status--${statusPillTone(selectedApplication.status)}`}>
                {translateEnum(t, "applicationStatus", selectedApplication.status)}
              </span>
            )}
          </div>

          {detailsLoading && <p>{t("application.loadingDetails")}</p>}
          {detailsError && (
            <div className="grant-applications__notice grant-applications__notice--error" role="alert">
              <span>{detailsError}</span>
            </div>
          )}

          {selectedApplication && (
            <>
              {selectedApplication.eligibilityEvaluation ? (
                <ThreeLevelEvaluationCard
                  evaluation={selectedApplication.eligibilityEvaluation}
                  title={t("application.threeLevelBreakdown")}
                />
              ) : (
                <section className="grant-applications__eligibility-result">
                  <h4>{t("application.threeLevelTitle")}</h4>
                  <p>{t("application.evalOnSave")}</p>
                </section>
              )}

              {isBeneficiary &&
                ["DOCUMENTS_PENDING", "DRAFT", "NEEDS_CORRECTION"].includes(selectedApplication.status) &&
                (selectedApplication.eligibilityEvaluation?.missingDocuments || []).length > 0 && (
                  <section className="grant-applications__pending-upload-card">
                    <h4>{t("application.uploadMissingTitle")}</h4>
                    <p className="grant-applications__help">
                      {t("application.uploadMissingHelp")}
                    </p>
                    <ul className="grant-applications__doc-checklist-grid">
                      {selectedApplication.eligibilityEvaluation.missingDocuments.map((missingDoc) => (
                        <li key={missingDoc} className="grant-applications__doc-slot is-missing">
                          <div className="grant-applications__doc-slot-info">
                            <strong>{translateEnum(t, "presetDocuments", missingDoc, missingDoc)}</strong>
                            <span className="grant-applications__status-tag is-missing">
                              {t("application.missingStatus")}
                            </span>
                          </div>
                          <label className="grant-applications__upload-inline-btn">
                            <span>
                              {uploadingPendingDoc
                                ? t("application.uploading")
                                : t("application.uploadMissingFile")}
                            </span>
                            <input
                              type="file"
                              disabled={uploadingPendingDoc}
                              accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                              onChange={(e) => handleUploadPendingDocument(e, missingDoc)}
                            />
                          </label>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

              {isBeneficiary && selectedApplication.status === "READY_FOR_VERIFICATION" && (
                <div className="grant-applications__ready-banner">
                  <span>{t("application.readyBannerText")}</span>
                  <button
                    type="button"
                    className="grant-applications__button grant-applications__button--primary"
                    onClick={() => handleSubmitDraft(selectedApplication)}
                  >
                    {t("application.proceedVerification")}
                  </button>
                </div>
              )}

              <div className="grant-applications__stepper-card">
                <h4>{t("application.progressionTitle")}</h4>
                <div className="grant-applications__stepper">
                  {getStageSteps(selectedApplication).map((step, idx) => (
                    <div
                      key={step.id}
                      className={`grant-applications__step ${step.done ? "is-done" : ""} ${step.active ? "is-active" : ""} ${step.special ? `is-${step.special}` : ""}`}
                    >
                      <div className="grant-applications__step-marker">{step.done ? "✓" : idx + 1}</div>
                      <span className="grant-applications__step-label">{step.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <dl className="grant-applications__details-grid">
                <div>
                  <dt>{t("application.referenceNumber")}</dt>
                  <dd><strong>{selectedApplication.referenceNumber || `APP-${selectedApplication.id}`}</strong></dd>
                </div>
                {!isBeneficiary && (
                  <div>
                    <dt>{t("application.beneficiary")}</dt>
                    <dd>{selectedApplication.beneficiaryName || "—"}</dd>
                  </div>
                )}
                <div><dt>{t("application.schemeName")}</dt><dd>{selectedApplication.schemeName || "—"}</dd></div>
                <div><dt>{t("application.requestedGrant")}</dt><dd>₹{selectedApplication.requestedAmount}</dd></div>
                <div>
                  <dt>{t("application.currentReviewStage")}</dt>
                  <dd>
                    {selectedApplication.workflowStage
                      ? translateEnum(t, "officerLevel", selectedApplication.workflowStage, selectedApplication.workflowStage)
                      : t("application.notRouted")}
                  </dd>
                </div>
                <div><dt>{t("application.assignedOfficer")}</dt><dd>{selectedApplication.assignedOfficerName || "—"}</dd></div>
                <div>
                  <dt>{t("application.submittedDate")}</dt>
                  <dd>
                    {selectedApplication.submittedAt
                      ? formatLocalizedDateTime(selectedApplication.submittedAt, i18n.language)
                      : t("application.draftNotSubmitted")}
                  </dd>
                </div>
                <div className="grant-applications__detail-wide">
                  <dt>{t("application.detailsProposal")}</dt>
                  <dd>{selectedApplication.applicationDetails}</dd>
                </div>
              </dl>

              <section className="grant-applications__docs-view-section">
                <h4>
                  {t("application.submittedDocsTitle", {
                    count: selectedApplication.documents?.length || 0,
                  })}
                </h4>
                {selectedApplication.documents?.length > 0 ? (
                  <ul className="grant-applications__docs-list">
                    {selectedApplication.documents.map((doc) => (
                      <li key={doc.id} className="grant-applications__doc-row">
                        <div className="grant-applications__doc-info">
                          {doc.documentType && (
                            <span className="grant-applications__doc-type-pill">
                              {translateEnum(t, "presetDocuments", doc.documentType, doc.documentType)}
                            </span>
                          )}
                          <strong>{doc.fileName}</strong>
                          <small>
                            ({(doc.fileSize / 1024).toFixed(1)} {t("common.kb")}) ·{" "}
                            {t("application.uploadedByOn", {
                              user: doc.uploadedBy,
                              date: formatLocalizedDate(doc.uploadedAt, i18n.language),
                            })}
                          </small>
                        </div>
                        <div className="grant-applications__doc-actions">
                          <button
                            className="grant-applications__button grant-applications__button--secondary"
                            type="button"
                            onClick={() => handleDocumentPreview(selectedApplication.id, doc)}
                          >
                            {t("common.preview")}
                          </button>
                          <button
                            className="grant-applications__button grant-applications__button--secondary"
                            type="button"
                            onClick={() => handleDocumentDownload(selectedApplication.id, doc)}
                          >
                            {t("common.download")}
                          </button>
                          {isBeneficiary && ["DRAFT", "DOCUMENTS_PENDING", "READY_FOR_VERIFICATION", "NEEDS_CORRECTION"].includes(selectedApplication.status) && (
                            <button
                              className="grant-applications__button grant-applications__button--danger"
                              type="button"
                              onClick={() => handleDeleteExistingDocument(doc.id)}
                            >
                              {t("common.delete")}
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="grant-applications__help">{t("application.noDocsUploaded")}</p>
                )}
              </section>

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

              <section className="grant-applications__history-section">
                <h4>{t("application.auditHistoryTitle")}</h4>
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
                            {formatLocalizedDateTime(item.createdAt, i18n.language)}
                          </span>
                          <div className="grant-applications__history-body">
                            <strong>
                              {item.timelineType === "verification"
                                ? `[${translateEnum(t, "officerLevelShort", item.stage, item.stage)}] `
                                : ""}
                              {item.timelineType === "verification"
                                ? translateEnum(t, "decision", item.action, item.action?.replaceAll("_", " "))
                                : item.action?.replaceAll("_", " ")}
                            </strong>{" "}
                            {t("application.byActor")} <em>{item.actorName || t("common.system")}</em>
                            {item.previousStatus || item.newStatus ? (
                              <span>
                                {" "}
                                · {item.previousStatus ? translateEnum(t, "applicationStatus", item.previousStatus) : "—"} →{" "}
                                {item.newStatus ? translateEnum(t, "applicationStatus", item.newStatus) : "—"}
                              </span>
                            ) : null}
                            {item.nextStage ? (
                              <span>
                                {" "}
                                · {t("application.nextStage", {
                                  stage: translateEnum(t, "officerLevelShort", item.nextStage, item.nextStage),
                                })}
                              </span>
                            ) : null}
                            {item.remarks && (
                              <p className="grant-applications__history-remarks">
                                {t("application.remarksPrefix", { remarks: item.remarks })}
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                  </ol>
                ) : (
                  <p className="grant-applications__help">{t("application.notInVerification")}</p>
                )}
              </section>
            </>
          )}
        </section>
      )}
    </section>
  );
}

function ThreeLevelEvaluationCard({ evaluation, title }) {
  const { t, i18n } = useTranslation();
  const mandatoryStatus = evaluation.mandatoryLevelStatus || (evaluation.failedCriteria?.length > 0 ? "FAIL" : "PASS");
  const questionnaireStatus = evaluation.questionnaireLevelStatus || "—";
  const documentStatus = evaluation.documentLevelStatus || (evaluation.missingDocuments?.length > 0 ? "INCOMPLETE" : "COMPLETE");
  const minScoreDisplay =
    evaluation.minimumEligibilityScore != null
      ? `${evaluation.minimumEligibilityScore} / ${evaluation.maximumAvailablePoints ?? evaluation.configuredTotalScore ?? 100} (${evaluation.eligibilityThreshold ?? 0}%)`
      : `${evaluation.eligibilityThreshold ?? 0}%`;

  return (
    <section className="grant-applications__eligibility-result">
      <div className="grant-applications__eligibility-header-bar">
        <h4>{title}</h4>
        <span className={`grant-applications__eligibility-pill grant-applications__eligibility-pill--${statusPillTone(evaluation.eligibilityStatus)}`}>
          {t("application.overallResult", {
            status: translateEnum(t, "eligibilityStatus", evaluation.eligibilityStatus),
          })}
        </span>
      </div>

      <div className="grant-applications__levels-summary-grid">
        <div className={`grant-applications__level-summary-card is-${statusPillTone(mandatoryStatus)}`}>
          <span className="grant-applications__level-label">{t("application.level1CardLabel")}</span>
          <strong>{translateEnum(t, "eligibilityStatus", mandatoryStatus)}</strong>
          <small>
            {t("application.failedRulesCount", {
              count: evaluation.failedCriteria?.length || 0,
            })}
          </small>
        </div>
        <div className={`grant-applications__level-summary-card is-${statusPillTone(questionnaireStatus)}`}>
          <span className="grant-applications__level-label">{t("application.level2CardLabel")}</span>
          <strong>
            {evaluation.pointsEarned ?? 0} / {evaluation.maximumAvailablePoints ?? 0} ({evaluation.scoreOutOf100 ?? 0}%)
          </strong>
          <small>{t("application.minRequired", { min: minScoreDisplay })}</small>
        </div>
        <div className={`grant-applications__level-summary-card is-${statusPillTone(documentStatus)}`}>
          <span className="grant-applications__level-label">{t("application.level3CardLabel")}</span>
          <strong>{translateEnum(t, "eligibilityStatus", documentStatus)}</strong>
          <small>
            {t("application.missingDocsCount", {
              count: evaluation.missingDocuments?.length || 0,
            })}
          </small>
        </div>
      </div>

      <div className="grant-applications__meter-box">
        <div className="grant-applications__meter-info">
          <span>
            {t("application.questionnaireScore")}{" "}
            <strong>
              {evaluation.pointsEarned ?? 0} / {evaluation.maximumAvailablePoints ?? 0} {t("common.pts")}
            </strong>{" "}
            ({evaluation.scoreOutOf100 ?? 0}%)
          </span>
          <span>
            {t("application.minScoreRequired")} <strong>{minScoreDisplay}</strong>
          </span>
        </div>
        <div className="grant-applications__meter-track">
          <div
            className="grant-applications__meter-fill"
            style={{ width: `${Math.min(100, evaluation.scoreOutOf100 || 0)}%` }}
          />
        </div>
        <p className="grant-applications__meter-exp">
          <strong>{t("application.decisionLabel")}</strong> {evaluation.explanation}
        </p>
        {evaluation.nextStep && (
          <p className="grant-applications__next-step-box">
            <strong>{t("application.nextStepLabel")}</strong> {evaluation.nextStep}
          </p>
        )}
        {evaluation.evaluatedAt && (
          <small className="grant-applications__crit-diff">
            {t("application.evaluatedAt", {
              date: formatLocalizedDateTime(evaluation.evaluatedAt, i18n.language),
            })}
          </small>
        )}
      </div>

      <div className="grant-applications__criteria-box">
        <h5>{t("application.level1ResultsTitle")}</h5>
        <ul className="grant-applications__criteria-list">
          {(evaluation.mandatoryCriteriaResults || []).map((crit, idx) => (
            <li key={`${crit.criterion}-${idx}`} className={`grant-applications__crit-item is-${crit.status?.toLowerCase()}`}>
              <div className="grant-applications__crit-header">
                <strong>{crit.criterion}</strong>
                <span className={`grant-applications__status-tag is-${crit.status?.toLowerCase()}`}>
                  {translateEnum(t, "eligibilityStatus", crit.status, crit.status)}
                </span>
              </div>
              <span className="grant-applications__crit-exp">{crit.explanation}</span>
              {(crit.expected || crit.actual) && (
                <small className="grant-applications__crit-diff">
                  {t("application.expectedActual", {
                    expected: crit.expected || "—",
                    actual: crit.actual || "—",
                  })}
                </small>
              )}
            </li>
          ))}
        </ul>
      </div>

      {(evaluation.customQuestionResults || []).length > 0 && (
        <div className="grant-applications__criteria-box">
          <h5>{t("application.level2BreakdownTitle")}</h5>
          <ul className="grant-applications__criteria-list">
            {evaluation.customQuestionResults.map((q) => (
              <li key={q.questionId} className="grant-applications__crit-item">
                <div className="grant-applications__crit-header">
                  <span>{q.questionText}</span>
                  <strong>{q.pointsEarned} / {q.maximumAvailablePoints} {t("common.pts")}</strong>
                </div>
                <span className="grant-applications__crit-exp">
                  {t("application.answerPrefix")}{" "}
                  <em>{q.answer || t("application.notAnswered")}</em> — {q.explanation}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {evaluation.missingDocuments?.length > 0 && (
        <div className="grant-applications__missing-alert-box">
          <h5>{t("application.level3MissingTitle")}</h5>
          <ul>
            {evaluation.missingDocuments.map((doc) => (
              <li key={doc}>{translateEnum(t, "presetDocuments", doc, doc)}</li>
            ))}
          </ul>
        </div>
      )}

      {evaluation.schemeSnapshot && (
        <div className="grant-applications__snapshot-box">
          <h5>{t("application.snapshotTitle")}</h5>
          <small>
            {t("application.snapshotSummary", {
              scheme: evaluation.schemeSnapshot.schemeName,
              total: evaluation.schemeSnapshot.totalScore ?? evaluation.maximumAvailablePoints,
              min: evaluation.schemeSnapshot.minimumEligibilityScore ?? `${evaluation.schemeSnapshot.eligibilityThreshold}%`,
              docs:
                (evaluation.schemeSnapshot.requiredDocuments || [])
                  .map((d) => translateEnum(t, "presetDocuments", d, d))
                  .join(", ") || t("common.none"),
            })}
          </small>
        </div>
      )}
    </section>
  );
}

export default GrantApplicationManagement;
