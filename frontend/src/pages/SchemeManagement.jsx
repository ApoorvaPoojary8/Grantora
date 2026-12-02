import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  createScheme,
  deleteScheme,
  getSchemeById,
  getSchemes,
  updateScheme,
  updateSchemeStatus,
  getSchemeApplications,
} from "../services/schemeService";
import { formatLocalizedDate, translateEnum } from "../i18n/helpers";
import "../styles/SchemeManagement.css";

const PRESET_DOCUMENTS = [
  "Identity Proof",
  "Address Proof",
  "Income Certificate",
  "Bank Passbook",
  "Project Proposal",
  "Caste Certificate",
  "Land Records",
];

const emptyQuestion = () => ({
  questionText: "",
  questionType: "YES_NO",
  weight: "20",
  required: true,
  answerOptions: [
    { value: "YES", label: "Yes", points: "20", meetsEligibilityCondition: true, minValue: "", maxValue: "" },
    { value: "NO", label: "No", points: "0", meetsEligibilityCondition: false, minValue: "", maxValue: "" },
  ],
});

const emptyMandatoryRule = () => ({
  ruleKey: "",
  ruleName: "",
  description: "",
  ruleType: "BOOLEAN",
  expectedValue: "YES",
  minValue: "",
  maxValue: "",
  optionsText: "",
  failureReason: "",
  required: true,
});

const emptyForm = {
  schemeName: "",
  description: "",
  department: "",
  schemeCategory: "",
  budget: "",
  minimumGrantAmount: "",
  maximumGrantAmount: "",
  minimumAge: "",
  maximumAge: "",
  maximumAnnualIncome: "",
  eligibleCategories: "",
  eligibleStates: "",
  eligibleDistricts: "",
  mandatoryRules: [],
  totalScore: "100",
  minimumEligibilityScore: "70",
  eligibilityThreshold: "70",
  requiredDocumentsList: ["Identity Proof", "Income Certificate"],
  newDocumentInput: "",
  eligibilityQuestions: [emptyQuestion()],
  applicationStartDate: "",
  applicationEndDate: "",
  status: "DRAFT",
};

function toFormValues(scheme) {
  const questions = (scheme.eligibilityQuestions || []).length > 0
    ? scheme.eligibilityQuestions
    : [emptyQuestion()];

  const mappedQuestions = questions.map((question) => {
    const inferredWeight = question.weight != null
      ? String(question.weight)
      : (() => {
          const pts = (question.answerOptions || []).map((o) => Number(o.points || 0));
          return pts.length > 0 ? String(Math.max(...pts)) : "0";
        })();
    return {
      questionText: question.questionText || "",
      questionType: question.questionType || "YES_NO",
      weight: inferredWeight,
      required: question.required !== false,
      answerOptions: (question.answerOptions || []).map((option) => ({
        value: option.value || "",
        label: option.label || "",
        points: option.points == null ? "" : String(option.points),
        meetsEligibilityCondition: Boolean(option.meetsEligibilityCondition),
        minValue: option.minValue == null ? "" : String(option.minValue),
        maxValue: option.maxValue == null ? "" : String(option.maxValue),
      })),
    };
  });

  const mappedRules = (scheme.mandatoryRules || []).map((rule) => ({
    ruleKey: rule.ruleKey || "",
    ruleName: rule.ruleName || "",
    description: rule.description || "",
    ruleType: rule.ruleType || "BOOLEAN",
    expectedValue: rule.expectedValue || "",
    minValue: rule.minValue == null ? "" : String(rule.minValue),
    maxValue: rule.maxValue == null ? "" : String(rule.maxValue),
    optionsText: Array.isArray(rule.options) ? rule.options.join(", ") : "",
    failureReason: rule.failureReason || "",
    required: rule.required !== false,
  }));

  const computedTotal = scheme.totalScore != null
    ? String(scheme.totalScore)
    : String(
        mappedQuestions.reduce((acc, q) => acc + (Number(q.weight) || 0), 0) || 100
      );

  const computedMin = scheme.minimumEligibilityScore != null
    ? String(scheme.minimumEligibilityScore)
    : scheme.eligibilityThreshold != null
      ? String(Math.round((Number(computedTotal) * Number(scheme.eligibilityThreshold)) / 100))
      : "70";

  return {
    ...emptyForm,
    schemeName: scheme.schemeName || "",
    description: scheme.description || "",
    department: scheme.department || "",
    schemeCategory: scheme.schemeCategory || "",
    budget: scheme.budget == null ? "" : String(scheme.budget),
    minimumGrantAmount: scheme.minimumGrantAmount == null ? "" : String(scheme.minimumGrantAmount),
    maximumGrantAmount: scheme.maximumGrantAmount == null ? "" : String(scheme.maximumGrantAmount),
    minimumAge: scheme.minimumAge == null ? "" : String(scheme.minimumAge),
    maximumAge: scheme.maximumAge == null ? "" : String(scheme.maximumAge),
    maximumAnnualIncome: scheme.maximumAnnualIncome == null ? "" : String(scheme.maximumAnnualIncome),
    eligibleCategories: (scheme.eligibleCategories || []).join(", "),
    eligibleStates: (scheme.eligibleStates || []).join(", "),
    eligibleDistricts: (scheme.eligibleDistricts || []).join(", "),
    mandatoryRules: mappedRules,
    totalScore: computedTotal,
    minimumEligibilityScore: computedMin,
    eligibilityThreshold: scheme.eligibilityThreshold == null ? "70" : String(scheme.eligibilityThreshold),
    requiredDocumentsList: [...(scheme.requiredDocuments || [])],
    newDocumentInput: "",
    eligibilityQuestions: mappedQuestions,
    applicationStartDate: scheme.applicationStartDate || "",
    applicationEndDate: scheme.applicationEndDate || "",
    status: scheme.status || "DRAFT",
  };
}

function splitCommaList(value) {
  if (!value) return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function toPayload(form) {
  const totalScoreNum = form.totalScore === "" ? null : Number(form.totalScore);
  const minScoreNum = form.minimumEligibilityScore === "" ? null : Number(form.minimumEligibilityScore);
  const thresholdPct =
    totalScoreNum && minScoreNum != null && totalScoreNum > 0
      ? Number(((minScoreNum * 100) / totalScoreNum).toFixed(2))
      : form.eligibilityThreshold === "" ? null : Number(form.eligibilityThreshold);

  return {
    schemeName: form.schemeName ? form.schemeName.trim() : null,
    description: form.description ? form.description.trim() : null,
    department: form.department ? form.department.trim() : null,
    schemeCategory: form.schemeCategory ? form.schemeCategory.trim() : null,
    budget: form.budget === "" ? null : Number(form.budget),
    minimumGrantAmount: form.minimumGrantAmount === "" ? null : Number(form.minimumGrantAmount),
    maximumGrantAmount: form.maximumGrantAmount === "" ? null : Number(form.maximumGrantAmount),
    minimumAge: form.minimumAge === "" ? null : Number(form.minimumAge),
    maximumAge: form.maximumAge === "" ? null : Number(form.maximumAge),
    maximumAnnualIncome: form.maximumAnnualIncome === "" ? null : Number(form.maximumAnnualIncome),
    eligibleCategories: splitCommaList(form.eligibleCategories),
    eligibleStates: splitCommaList(form.eligibleStates),
    eligibleDistricts: splitCommaList(form.eligibleDistricts),
    mandatoryRules: (form.mandatoryRules || []).map((rule) => ({
      ruleKey: rule.ruleKey ? rule.ruleKey.trim() : null,
      ruleName: rule.ruleName.trim(),
      description: rule.description ? rule.description.trim() : null,
      ruleType: rule.ruleType,
      expectedValue: rule.expectedValue ? rule.expectedValue.trim() : null,
      minValue: rule.minValue === "" ? null : Number(rule.minValue),
      maxValue: rule.maxValue === "" ? null : Number(rule.maxValue),
      options: splitCommaList(rule.optionsText),
      failureReason: rule.failureReason ? rule.failureReason.trim() : null,
      required: rule.required !== false,
    })),
    totalScore: totalScoreNum,
    minimumEligibilityScore: minScoreNum,
    eligibilityThreshold: thresholdPct,
    requiredDocuments: form.requiredDocumentsList || [],
    eligibilityQuestions: (form.eligibilityQuestions || []).map((question) => ({
      questionText: question.questionText.trim(),
      questionType: question.questionType,
      weight: question.weight === "" ? null : Number(question.weight),
      required: question.required,
      answerOptions: question.answerOptions.map((option, idx) => ({
        value:
          question.questionType === "NUMERIC_RANGE"
            ? (option.value && option.value.trim() ? option.value.trim() : `BAND_${idx + 1}`)
            : option.value.trim(),
        label: option.label.trim(),
        points: option.points === "" ? 0 : Number(option.points),
        meetsEligibilityCondition: Boolean(option.meetsEligibilityCondition),
        minValue: option.minValue === "" || option.minValue == null ? null : Number(option.minValue),
        maxValue: option.maxValue === "" || option.maxValue == null ? null : Number(option.maxValue),
      })),
    })),
    applicationStartDate: form.applicationStartDate || null,
    applicationEndDate: form.applicationEndDate || null,
    status: form.status || "DRAFT",
  };
}

function displayValue(value) {
  return value == null || value === "" ? "—" : value;
}

function statusTone(status) {
  switch (status) {
    case "ACTIVE":
    case "APPROVED":
    case "READY_FOR_VERIFICATION":
      return "success";
    case "INACTIVE":
    case "DOCUMENTS_PENDING":
      return "secondary";
    case "INELIGIBLE":
    case "NOT_ELIGIBLE_SCORE":
    case "REJECTED":
      return "danger";
    default:
      return "neutral";
  }
}

function SchemeManagement() {
  const { t, i18n } = useTranslation();
  const role = localStorage.getItem("role");
  const isAdmin = role === "ADMIN";
  const isBeneficiary = role === "BENEFICIARY";
  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [selectedScheme, setSelectedScheme] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [statusUpdatingId, setStatusUpdatingId] = useState(null);
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    category: "",
    department: "",
  });
  const [appsModal, setAppsModal] = useState({
    open: false,
    scheme: null,
    loading: false,
    applications: [],
    error: "",
  });

  const loadSchemes = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getSchemes();
      setSchemes(response.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          t("scheme.loadError")
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSchemes();
  }, []);

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleResetFilters = () => {
    setFilters({ search: "", status: "", category: "", department: "" });
  };

  const visibleSchemes = schemes.filter((scheme) => {
    if (isBeneficiary && scheme.status !== "ACTIVE") {
      return false;
    }
    if (filters.status && scheme.status !== filters.status) {
      return false;
    }
    if (filters.category && (!scheme.schemeCategory || !scheme.schemeCategory.toLowerCase().includes(filters.category.toLowerCase()))) {
      return false;
    }
    if (filters.department && (!scheme.department || !scheme.department.toLowerCase().includes(filters.department.toLowerCase()))) {
      return false;
    }
    if (filters.search) {
      const q = filters.search.trim().toLowerCase();
      const matchName = scheme.schemeName && scheme.schemeName.toLowerCase().includes(q);
      const matchDept = scheme.department && scheme.department.toLowerCase().includes(q);
      const matchCat = scheme.schemeCategory && scheme.schemeCategory.toLowerCase().includes(q);
      const matchDesc = scheme.description && scheme.description.toLowerCase().includes(q);
      if (!matchName && !matchDept && !matchCat && !matchDesc) {
        return false;
      }
    }
    return true;
  });

  const handleToggleStatus = async (scheme) => {
    const nextStatus = scheme.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    const actionLabel =
      nextStatus === "ACTIVE"
        ? t("common.activate").toLowerCase()
        : t("common.deactivate").toLowerCase();
    if (!window.confirm(t("scheme.confirmToggleStatus", { action: actionLabel, name: scheme.schemeName }))) {
      return;
    }

    setStatusUpdatingId(scheme.id);
    setActionError("");
    setSuccessMessage("");

    try {
      const response = await updateSchemeStatus(scheme.id, nextStatus);
      const updated = response.data;
      setSchemes((current) =>
        current.map((item) => (item.id === scheme.id ? updated : item))
      );
      if (selectedScheme?.id === scheme.id) {
        setSelectedScheme(updated);
      }
      setSuccessMessage(
        t("scheme.statusUpdated", {
          name: scheme.schemeName,
          status: translateEnum(t, "schemeStatus", nextStatus),
        })
      );
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          t("scheme.statusUpdateError", { name: scheme.schemeName })
      );
    } finally {
      setStatusUpdatingId(null);
    }
  };

  const handleViewApplications = async (scheme) => {
    setAppsModal({
      open: true,
      scheme,
      loading: true,
      applications: [],
      error: "",
    });
    try {
      const response = await getSchemeApplications(scheme.id);
      setAppsModal({
        open: true,
        scheme,
        loading: false,
        applications: response.data || [],
        error: "",
      });
    } catch (err) {
      setAppsModal({
        open: true,
        scheme,
        loading: false,
        applications: [],
        error:
          err.response?.data?.message ||
          err.response?.data?.error ||
          t("scheme.appsLoadError"),
      });
    }
  };

  const handleCloseApplications = () => {
    setAppsModal({ open: false, scheme: null, loading: false, applications: [], error: "" });
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const addMandatoryRule = () => {
    setForm((current) => ({
      ...current,
      mandatoryRules: [...current.mandatoryRules, emptyMandatoryRule()],
    }));
  };

  const updateMandatoryRule = (ruleIndex, patch) => {
    setForm((current) => ({
      ...current,
      mandatoryRules: current.mandatoryRules.map((rule, index) =>
        index === ruleIndex ? { ...rule, ...patch } : rule
      ),
    }));
  };

  const removeMandatoryRule = (ruleIndex) => {
    setForm((current) => ({
      ...current,
      mandatoryRules: current.mandatoryRules.filter((_, index) => index !== ruleIndex),
    }));
  };

  const addQuestion = () => {
    setForm((current) => ({
      ...current,
      eligibilityQuestions: [...current.eligibilityQuestions, emptyQuestion()],
    }));
  };

  const removeQuestion = (questionIndex) => {
    if (form.eligibilityQuestions.length <= 1) return;
    setForm((current) => ({
      ...current,
      eligibilityQuestions: current.eligibilityQuestions.filter((_, idx) => idx !== questionIndex),
    }));
  };

  const updateQuestion = (questionIndex, update) => {
    setForm((current) => ({
      ...current,
      eligibilityQuestions: current.eligibilityQuestions.map((question, index) =>
        index === questionIndex ? { ...question, ...update } : question
      ),
    }));
  };

  const handleQuestionTypeChange = (questionIndex, questionType) => {
    const currentQ = form.eligibilityQuestions[questionIndex];
    const weight = currentQ.weight || "20";
    let answerOptions;
    if (questionType === "YES_NO") {
      answerOptions = [
        { value: "YES", label: t("common.yes"), points: weight, meetsEligibilityCondition: true, minValue: "", maxValue: "" },
        { value: "NO", label: t("common.no"), points: "0", meetsEligibilityCondition: false, minValue: "", maxValue: "" },
      ];
    } else if (questionType === "SCALE") {
      answerOptions = [1, 2, 3, 4, 5].map((n) => ({
        value: String(n),
        label: t("scheme.ratingOptionLabel", { n }),
        points: String(Math.round((Number(weight) * n) / 5)),
        meetsEligibilityCondition: n >= 3,
        minValue: "",
        maxValue: "",
      }));
    } else if (questionType === "NUMERIC_RANGE") {
      answerOptions = [
        { value: "BAND_1", label: t("scheme.lowRangeLabel"), points: weight, meetsEligibilityCondition: true, minValue: "0", maxValue: "50000" },
        { value: "BAND_2", label: t("scheme.highRangeLabel"), points: "0", meetsEligibilityCondition: false, minValue: "50001", maxValue: "9999999" },
      ];
    } else {
      answerOptions = [
        { value: "OPTION_1", label: t("scheme.highImpactLabel"), points: weight, meetsEligibilityCondition: true, minValue: "", maxValue: "" },
        { value: "OPTION_2", label: t("scheme.moderateLabel"), points: String(Math.round(Number(weight) / 2)), meetsEligibilityCondition: false, minValue: "", maxValue: "" },
      ];
    }
    updateQuestion(questionIndex, { questionType, answerOptions });
  };

  const updateAnswerOption = (questionIndex, optionIndex, field, value) => {
    const question = form.eligibilityQuestions[questionIndex];
    updateQuestion(questionIndex, {
      answerOptions: question.answerOptions.map((option, index) =>
        index === optionIndex ? { ...option, [field]: value } : option
      ),
    });
  };

  const addAnswerOption = (questionIndex) => {
    const question = form.eligibilityQuestions[questionIndex];
    const isRange = question.questionType === "NUMERIC_RANGE";
    updateQuestion(questionIndex, {
      answerOptions: [
        ...question.answerOptions,
        {
          value: isRange ? `BAND_${question.answerOptions.length + 1}` : "",
          label: "",
          points: "0",
          meetsEligibilityCondition: false,
          minValue: "",
          maxValue: "",
        },
      ],
    });
  };

  const removeAnswerOption = (questionIndex, optionIndex) => {
    const question = form.eligibilityQuestions[questionIndex];
    const minOpts = question.questionType === "NUMERIC_RANGE" ? 1 : 2;
    if (question.answerOptions.length <= minOpts) return;
    updateQuestion(questionIndex, {
      answerOptions: question.answerOptions.filter((_, index) => index !== optionIndex),
    });
  };

  const addRequiredDocument = (docName) => {
    const trimmed = (docName || "").trim();
    if (!trimmed) return;
    setForm((current) => {
      const exists = current.requiredDocumentsList.some(
        (d) => d.toLowerCase() === trimmed.toLowerCase()
      );
      if (exists) return { ...current, newDocumentInput: "" };
      return {
        ...current,
        requiredDocumentsList: [...current.requiredDocumentsList, trimmed],
        newDocumentInput: "",
      };
    });
  };

  const removeRequiredDocument = (docName) => {
    setForm((current) => ({
      ...current,
      requiredDocumentsList: current.requiredDocumentsList.filter((d) => d !== docName),
    }));
  };

  const sumQuestionWeights = form.eligibilityQuestions.reduce(
    (sum, q) => sum + (Number(q.weight) || 0),
    0
  );

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setActionError("");
    setSuccessMessage("");

    try {
      const payload = toPayload(form);
      const response = editingId
        ? await updateScheme(editingId, payload)
        : await createScheme(payload);
      const savedScheme = response.data;

      setSchemes((current) =>
        editingId
          ? current.map((scheme) => (scheme.id === editingId ? savedScheme : scheme))
          : [savedScheme, ...current]
      );
      if (selectedScheme?.id === savedScheme.id) {
        setSelectedScheme(savedScheme);
      }
      setSuccessMessage(
        editingId ? t("scheme.updatedSuccess") : t("scheme.createdSuccess")
      );
      resetForm();
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          t("scheme.saveError", {
            action: editingId ? t("scheme.actionUpdate") : t("scheme.actionCreate"),
          })
      );
    } finally {
      setSaving(false);
    }
  };

  const handleViewDetails = async (id) => {
    setSelectedScheme(null);
    setDetailsError("");
    setDetailsLoading(true);
    try {
      const response = await getSchemeById(id);
      setSelectedScheme(response.data);
    } catch (err) {
      setDetailsError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          t("scheme.detailsLoadError")
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleEdit = (scheme) => {
    setForm(toFormValues(scheme));
    setEditingId(scheme.id);
    setActionError("");
    setSuccessMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (scheme) => {
    if (!window.confirm(t("scheme.confirmDelete", { name: scheme.schemeName }))) {
      return;
    }
    setDeletingId(scheme.id);
    setActionError("");
    setSuccessMessage("");

    try {
      await deleteScheme(scheme.id);
      setSchemes((current) => current.filter((item) => item.id !== scheme.id));
      if (selectedScheme?.id === scheme.id) setSelectedScheme(null);
      if (editingId === scheme.id) resetForm();
      setSuccessMessage(t("scheme.deletedSuccess"));
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          t("scheme.deleteError")
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="scheme-management" aria-labelledby="schemes-heading">
      <div className="scheme-management__heading">
        <div>
          <h2 id="schemes-heading">{t("scheme.title")}</h2>
          <p>
            {isBeneficiary
              ? t("scheme.beneficiarySubtitle")
              : t("scheme.adminSubtitle")}
          </p>
        </div>
        <button
          className="scheme-management__button scheme-management__button--secondary"
          type="button"
          onClick={loadSchemes}
          disabled={loading}
        >
          {loading ? t("common.loading") : t("common.refresh")}
        </button>
      </div>

      {error && (
        <div className="scheme-management__notice scheme-management__notice--error" role="alert">
          <span>{error}</span>
          <button
            className="scheme-management__button scheme-management__button--secondary"
            type="button"
            onClick={loadSchemes}
            disabled={loading}
          >
            {t("common.tryAgain")}
          </button>
        </div>
      )}
      {actionError && (
        <p className="scheme-management__notice scheme-management__notice--error" role="alert">
          {actionError}
        </p>
      )}
      {successMessage && (
        <p className="scheme-management__notice scheme-management__notice--success" role="status">
          {successMessage}
        </p>
      )}

      {isAdmin && (
        <form className="scheme-management__form" onSubmit={handleSubmit}>
          <h3>{editingId ? t("scheme.editHeading") : t("scheme.createHeading")}</h3>
          {editingId && (
            <p className="scheme-management__immutability-note">
              {t("scheme.immutabilityNote")}
            </p>
          )}

          <div className="scheme-management__form-grid">
            <label>
              {t("scheme.schemeNameLabel")}
              <input name="schemeName" value={form.schemeName} onChange={handleChange} maxLength="200" required />
            </label>
            <label>
              {t("scheme.departmentLabel")}
              <input name="department" value={form.department} onChange={handleChange} maxLength="150" />
            </label>
            <label>
              {t("scheme.schemeCategoryLabel")}
              <input
                name="schemeCategory"
                value={form.schemeCategory}
                onChange={handleChange}
                placeholder={t("scheme.schemeCategoryPlaceholder")}
                maxLength="100"
              />
            </label>
            <label>
              {t("scheme.statusLabel")}
              <select name="status" value={form.status} onChange={handleChange}>
                <option value="DRAFT">{translateEnum(t, "schemeStatus", "DRAFT")}</option>
                <option value="ACTIVE">{translateEnum(t, "schemeStatus", "ACTIVE")}</option>
                <option value="INACTIVE">{translateEnum(t, "schemeStatus", "INACTIVE")}</option>
              </select>
            </label>
            <label className="scheme-management__form-wide">
              {t("scheme.descriptionLabel")}
              <textarea name="description" value={form.description} onChange={handleChange} rows="2" />
            </label>
            <label>
              {t("scheme.budgetLabel")}
              <input name="budget" type="number" min="0" step="0.01" value={form.budget} onChange={handleChange} />
            </label>
            <label>
              {t("scheme.minGrantLabel")}
              <input name="minimumGrantAmount" type="number" min="0" step="0.01" value={form.minimumGrantAmount} onChange={handleChange} />
            </label>
            <label>
              {t("scheme.maxGrantLabel")}
              <input name="maximumGrantAmount" type="number" min="0" step="0.01" value={form.maximumGrantAmount} onChange={handleChange} />
            </label>
            <label>
              {t("scheme.startDateLabel")}
              <input name="applicationStartDate" type="date" value={form.applicationStartDate} onChange={handleChange} />
            </label>
            <label>
              {t("scheme.endDateLabel")}
              <input name="applicationEndDate" type="date" value={form.applicationEndDate} onChange={handleChange} />
            </label>
          </div>

          <section className="scheme-management__level-box" aria-labelledby="level1-heading">
            <div className="scheme-management__level-header">
              <div>
                <span className="scheme-management__level-badge">{t("scheme.level1Badge")}</span>
                <h4 id="level1-heading">{t("scheme.level1Title")}</h4>
                <p>{t("scheme.level1Desc")}</p>
              </div>
              <button
                type="button"
                className="scheme-management__button scheme-management__button--secondary"
                onClick={addMandatoryRule}
              >
                {t("scheme.addRuleButton")}
              </button>
            </div>

            <div className="scheme-management__form-grid">
              <label>
                {t("scheme.eligibleCategoriesLabel")}
                <input
                  name="eligibleCategories"
                  value={form.eligibleCategories}
                  onChange={handleChange}
                  placeholder={t("scheme.eligibleCategoriesPlaceholder")}
                />
              </label>
              <label>
                {t("scheme.maxIncomeLabel")}
                <input
                  name="maximumAnnualIncome"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.maximumAnnualIncome}
                  onChange={handleChange}
                  placeholder={t("scheme.maxIncomePlaceholder")}
                />
              </label>
              <label>
                {t("scheme.minAgeLabel")}
                <input
                  name="minimumAge"
                  type="number"
                  min="0"
                  value={form.minimumAge}
                  onChange={handleChange}
                  placeholder={t("common.optional")}
                />
              </label>
              <label>
                {t("scheme.maxAgeLabel")}
                <input
                  name="maximumAge"
                  type="number"
                  min="0"
                  value={form.maximumAge}
                  onChange={handleChange}
                  placeholder={t("common.optional")}
                />
              </label>
              <label>
                {t("scheme.eligibleStatesLabel")}
                <input
                  name="eligibleStates"
                  value={form.eligibleStates}
                  onChange={handleChange}
                  placeholder={t("scheme.eligibleStatesPlaceholder")}
                />
              </label>
              <label>
                {t("scheme.eligibleDistrictsLabel")}
                <input
                  name="eligibleDistricts"
                  value={form.eligibleDistricts}
                  onChange={handleChange}
                  placeholder={t("scheme.eligibleDistrictsPlaceholder")}
                />
              </label>
            </div>

            {form.mandatoryRules.length > 0 && (
              <div className="scheme-management__rules-list">
                {form.mandatoryRules.map((rule, rIdx) => (
                  <fieldset className="scheme-management__question" key={rIdx}>
                    <legend>{t("scheme.ruleLegend", { index: rIdx + 1 })}</legend>
                    <div className="scheme-management__form-grid">
                      <label>
                        {t("scheme.ruleNameLabel")}
                        <input
                          value={rule.ruleName}
                          onChange={(e) => updateMandatoryRule(rIdx, { ruleName: e.target.value })}
                          placeholder={t("scheme.ruleNamePlaceholder")}
                          required
                        />
                      </label>
                      <label>
                        {t("scheme.ruleTypeLabel")}
                        <select
                          value={rule.ruleType}
                          onChange={(e) => updateMandatoryRule(rIdx, { ruleType: e.target.value })}
                        >
                          {["BOOLEAN", "SELECT", "NUMBER_MAX", "NUMBER_MIN", "NUMBER_RANGE", "TEXT_MATCH"].map((rt) => (
                            <option key={rt} value={rt}>
                              {translateEnum(t, "ruleType", rt)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="scheme-management__form-wide">
                        {t("scheme.ruleDescLabel")}
                        <input
                          value={rule.description}
                          onChange={(e) => updateMandatoryRule(rIdx, { description: e.target.value })}
                          placeholder={t("scheme.ruleDescPlaceholder")}
                        />
                      </label>

                      {rule.ruleType === "BOOLEAN" && (
                        <label>
                          {t("scheme.requiredAnswerLabel")}
                          <select
                            value={rule.expectedValue || "YES"}
                            onChange={(e) => updateMandatoryRule(rIdx, { expectedValue: e.target.value })}
                          >
                            <option value="YES">{t("scheme.mustAnswerYes")}</option>
                            <option value="NO">{t("scheme.mustAnswerNo")}</option>
                          </select>
                        </label>
                      )}
                      {(rule.ruleType === "SELECT" || rule.ruleType === "TEXT_MATCH") && (
                        <>
                          {rule.ruleType === "SELECT" && (
                            <label>
                              {t("scheme.selectableOptionsLabel")}
                              <input
                                value={rule.optionsText}
                                onChange={(e) => updateMandatoryRule(rIdx, { optionsText: e.target.value })}
                                placeholder={t("scheme.selectableOptionsPlaceholder")}
                              />
                            </label>
                          )}
                          <label>
                            {t("scheme.expectedValuesLabel")}
                            <input
                              value={rule.expectedValue}
                              onChange={(e) => updateMandatoryRule(rIdx, { expectedValue: e.target.value })}
                              placeholder={t("scheme.expectedValuesPlaceholder")}
                            />
                          </label>
                        </>
                      )}
                      {(rule.ruleType === "NUMBER_MIN" || rule.ruleType === "NUMBER_RANGE") && (
                        <label>
                          {t("scheme.minValueLabel")}
                          <input
                            type="number"
                            step="0.01"
                            value={rule.minValue}
                            onChange={(e) => updateMandatoryRule(rIdx, { minValue: e.target.value })}
                            required
                          />
                        </label>
                      )}
                      {(rule.ruleType === "NUMBER_MAX" || rule.ruleType === "NUMBER_RANGE") && (
                        <label>
                          {t("scheme.maxValueLabel")}
                          <input
                            type="number"
                            step="0.01"
                            value={rule.maxValue}
                            onChange={(e) => updateMandatoryRule(rIdx, { maxValue: e.target.value })}
                            required
                          />
                        </label>
                      )}
                      <label className="scheme-management__form-wide">
                        {t("scheme.failureReasonLabel")}
                        <input
                          value={rule.failureReason}
                          onChange={(e) => updateMandatoryRule(rIdx, { failureReason: e.target.value })}
                          placeholder={t("scheme.failureReasonPlaceholder")}
                        />
                      </label>
                    </div>
                    <div className="scheme-management__rule-footer">
                      <label className="scheme-management__checkbox">
                        <input
                          type="checkbox"
                          checked={rule.required}
                          onChange={(e) => updateMandatoryRule(rIdx, { required: e.target.checked })}
                        />
                        {t("scheme.mandatoryResponseRequired")}
                      </label>
                      <button
                        type="button"
                        className="scheme-management__button scheme-management__button--danger"
                        onClick={() => removeMandatoryRule(rIdx)}
                      >
                        {t("scheme.removeRuleButton")}
                      </button>
                    </div>
                  </fieldset>
                ))}
              </div>
            )}
          </section>

          <section className="scheme-management__level-box" aria-labelledby="scheme-questions-heading">
            <div className="scheme-management__level-header">
              <div>
                <span className="scheme-management__level-badge">{t("scheme.level2Badge")}</span>
                <h4 id="scheme-questions-heading">{t("scheme.level2Title")}</h4>
                <p>{t("scheme.level2Desc")}</p>
              </div>
              <button
                type="button"
                className="scheme-management__button scheme-management__button--secondary"
                onClick={addQuestion}
              >
                {t("scheme.addQuestionButton")}
              </button>
            </div>

            <div className="scheme-management__form-grid" style={{ marginBottom: "14px" }}>
              <label>
                {t("scheme.totalScoreLabel")}
                <input
                  name="totalScore"
                  type="number"
                  min="1"
                  step="0.01"
                  value={form.totalScore}
                  onChange={handleChange}
                  required
                />
              </label>
              <label>
                {t("scheme.minEligibilityScoreLabel")}
                <input
                  name="minimumEligibilityScore"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.minimumEligibilityScore}
                  onChange={handleChange}
                  required
                />
              </label>
            </div>

            <div className={`scheme-management__weight-summary ${Number(form.totalScore) === sumQuestionWeights ? "is-balanced" : "is-mismatch"}`}>
              <span>
                {t("scheme.sumOfWeights")} <strong>{sumQuestionWeights}</strong> / {t("scheme.configuredTotalScore")}{" "}
                <strong>{form.totalScore || 0}</strong>
                {Number(form.totalScore) > 0 && form.minimumEligibilityScore !== "" && (
                  <> · {t("scheme.minThreshold")} <strong>{((Number(form.minimumEligibilityScore) * 100) / Number(form.totalScore)).toFixed(1)}%</strong></>
                )}
              </span>
              {Number(form.totalScore) !== sumQuestionWeights && (
                <button
                  type="button"
                  className="scheme-management__button scheme-management__button--secondary"
                  onClick={() => setForm((c) => ({ ...c, totalScore: String(sumQuestionWeights) }))}
                >
                  {t("scheme.syncTotalScore", { total: sumQuestionWeights })}
                </button>
              )}
            </div>

            <div className="scheme-management__questions">
              {form.eligibilityQuestions.map((question, questionIndex) => (
                <fieldset className="scheme-management__question" key={questionIndex}>
                  <legend>{t("scheme.questionLegend", { index: questionIndex + 1 })}</legend>
                  <div className="scheme-management__question-header">
                    <label>
                      {t("scheme.questionTextLabel")}
                      <input
                        value={question.questionText}
                        onChange={(event) =>
                          updateQuestion(questionIndex, { questionText: event.target.value })
                        }
                        maxLength="500"
                        required
                      />
                    </label>
                    <label>
                      {t("scheme.questionTypeLabel")}
                      <select
                        value={question.questionType}
                        onChange={(event) =>
                          handleQuestionTypeChange(questionIndex, event.target.value)
                        }
                      >
                        {["YES_NO", "MULTIPLE_CHOICE", "MULTI_SELECT", "SCALE", "NUMERIC_RANGE"].map((qt) => (
                          <option key={qt} value={qt}>
                            {translateEnum(t, "questionType", qt)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {t("scheme.weightLabel")}
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={question.weight}
                        onChange={(event) =>
                          updateQuestion(questionIndex, { weight: event.target.value })
                        }
                        required
                      />
                    </label>
                    <label className="scheme-management__checkbox">
                      <input
                        type="checkbox"
                        checked={question.required}
                        onChange={(event) =>
                          updateQuestion(questionIndex, { required: event.target.checked })
                        }
                      />
                      {t("common.required")}
                    </label>
                  </div>

                  <div className="scheme-management__options">
                    {question.answerOptions.map((option, optionIndex) => (
                      <div
                        className="scheme-management__option"
                        key={`${questionIndex}-${optionIndex}`}
                      >
                        {question.questionType === "YES_NO" ? (
                          <label>
                            {t("scheme.answerLabel")}
                            <input
                              value={
                                option.value === "YES"
                                  ? t("common.yes")
                                  : option.value === "NO"
                                    ? t("common.no")
                                    : option.label
                              }
                              readOnly
                            />
                          </label>
                        ) : question.questionType === "NUMERIC_RANGE" ? (
                          <>
                            <label>
                              {t("scheme.bandLabel")}
                              <input
                                value={option.label}
                                onChange={(e) => updateAnswerOption(questionIndex, optionIndex, "label", e.target.value)}
                                placeholder={t("scheme.bandLabelPlaceholder")}
                                required
                              />
                            </label>
                            <label>
                              {t("scheme.minVal")}
                              <input
                                type="number"
                                step="0.01"
                                value={option.minValue}
                                onChange={(e) => updateAnswerOption(questionIndex, optionIndex, "minValue", e.target.value)}
                              />
                            </label>
                            <label>
                              {t("scheme.maxVal")}
                              <input
                                type="number"
                                step="0.01"
                                value={option.maxValue}
                                onChange={(e) => updateAnswerOption(questionIndex, optionIndex, "maxValue", e.target.value)}
                              />
                            </label>
                          </>
                        ) : (
                          <>
                            <label>
                              {t("scheme.answerValueLabel")}
                              <input
                                value={option.value}
                                onChange={(event) =>
                                  updateAnswerOption(questionIndex, optionIndex, "value", event.target.value)
                                }
                                maxLength="100"
                                required
                              />
                            </label>
                            <label>
                              {t("scheme.answerLabelInput")}
                              <input
                                value={option.label}
                                onChange={(event) =>
                                  updateAnswerOption(questionIndex, optionIndex, "label", event.target.value)
                                }
                                maxLength="200"
                                required
                              />
                            </label>
                          </>
                        )}
                        <label>
                          {t("scheme.scorePointsLabel")}
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={option.points}
                            onChange={(event) =>
                              updateAnswerOption(questionIndex, optionIndex, "points", event.target.value)
                            }
                            required
                          />
                        </label>
                        <label className="scheme-management__checkbox">
                          <input
                            type="checkbox"
                            checked={option.meetsEligibilityCondition}
                            onChange={(event) =>
                              updateAnswerOption(
                                questionIndex,
                                optionIndex,
                                "meetsEligibilityCondition",
                                event.target.checked
                              )
                            }
                          />
                          {t("scheme.preferredConditionMet")}
                        </label>
                        {question.questionType !== "YES_NO" && (
                          <button
                            className="scheme-management__button scheme-management__button--danger"
                            type="button"
                            onClick={() => removeAnswerOption(questionIndex, optionIndex)}
                            disabled={
                              question.answerOptions.length <=
                              (question.questionType === "NUMERIC_RANGE" ? 1 : 2)
                            }
                          >
                            {t("scheme.removeOption")}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="scheme-management__question-footer">
                    {question.questionType !== "YES_NO" && (
                      <button
                        className="scheme-management__button scheme-management__button--secondary"
                        type="button"
                        onClick={() => addAnswerOption(questionIndex)}
                      >
                        {question.questionType === "NUMERIC_RANGE"
                          ? t("scheme.addScoringBand")
                          : t("scheme.addAnswerOption")}
                      </button>
                    )}
                    {form.eligibilityQuestions.length > 1 && (
                      <button
                        className="scheme-management__button scheme-management__button--danger"
                        type="button"
                        onClick={() => removeQuestion(questionIndex)}
                      >
                        {t("scheme.removeQuestion")}
                      </button>
                    )}
                  </div>
                </fieldset>
              ))}
            </div>
          </section>

          <section className="scheme-management__level-box" aria-labelledby="level3-heading">
            <div className="scheme-management__level-header">
              <div>
                <span className="scheme-management__level-badge">{t("scheme.level3Badge")}</span>
                <h4 id="level3-heading">{t("scheme.level3Title")}</h4>
                <p>{t("scheme.level3Desc")}</p>
              </div>
            </div>

            <div className="scheme-management__doc-presets">
              {PRESET_DOCUMENTS.map((preset) => {
                const selected = form.requiredDocumentsList.some(
                  (d) => d.toLowerCase() === preset.toLowerCase()
                );
                return (
                  <button
                    key={preset}
                    type="button"
                    className={`scheme-management__doc-preset-btn ${selected ? "is-selected" : ""}`}
                    onClick={() =>
                      selected ? removeRequiredDocument(preset) : addRequiredDocument(preset)
                    }
                  >
                    {selected ? "✓ " : "+ "}
                    {translateEnum(t, "presetDocuments", preset, preset)}
                  </button>
                );
              })}
            </div>

            <div className="scheme-management__doc-add-row">
              <input
                type="text"
                placeholder={t("scheme.customDocPlaceholder")}
                value={form.newDocumentInput}
                onChange={(e) => setForm((c) => ({ ...c, newDocumentInput: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addRequiredDocument(form.newDocumentInput);
                  }
                }}
              />
              <button
                type="button"
                className="scheme-management__button scheme-management__button--secondary"
                onClick={() => addRequiredDocument(form.newDocumentInput)}
              >
                {t("scheme.addDocumentButton")}
              </button>
            </div>

            {form.requiredDocumentsList.length > 0 ? (
              <ul className="scheme-management__doc-checklist">
                {form.requiredDocumentsList.map((doc) => (
                  <li key={doc}>
                    <span>📄 {translateEnum(t, "presetDocuments", doc, doc)}</span>
                    <button
                      type="button"
                      className="scheme-management__button scheme-management__button--danger"
                      onClick={() => removeRequiredDocument(doc)}
                    >
                      {t("common.remove")}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="scheme-management__help">{t("scheme.noDocsConfigured")}</p>
            )}
          </section>

          <div className="scheme-management__form-actions">
            <button
              className="scheme-management__button scheme-management__button--primary"
              type="submit"
              disabled={saving}
            >
              {saving ? t("common.saving") : editingId ? t("scheme.saveChanges") : t("scheme.createScheme")}
            </button>
            {editingId && (
              <button
                className="scheme-management__button scheme-management__button--secondary"
                type="button"
                onClick={resetForm}
                disabled={saving}
              >
                {t("common.cancel")}
              </button>
            )}
          </div>
        </form>
      )}

      <div className="scheme-management__filters">
        <input
          type="text"
          className="scheme-management__filter-input"
          placeholder={t("scheme.searchPlaceholder")}
          value={filters.search}
          onChange={(e) => handleFilterChange("search", e.target.value)}
        />
        <input
          type="text"
          className="scheme-management__filter-input"
          placeholder={t("scheme.filterCategoryPlaceholder")}
          value={filters.category}
          onChange={(e) => handleFilterChange("category", e.target.value)}
        />
        <input
          type="text"
          className="scheme-management__filter-input"
          placeholder={t("scheme.filterDepartmentPlaceholder")}
          value={filters.department}
          onChange={(e) => handleFilterChange("department", e.target.value)}
        />
        <select
          className="scheme-management__filter-select"
          value={filters.status}
          onChange={(e) => handleFilterChange("status", e.target.value)}
        >
          <option value="">{t("scheme.allStatuses")}</option>
          <option value="ACTIVE">{translateEnum(t, "schemeStatus", "ACTIVE")}</option>
          <option value="INACTIVE">{translateEnum(t, "schemeStatus", "INACTIVE")}</option>
          <option value="DRAFT">{translateEnum(t, "schemeStatus", "DRAFT")}</option>
        </select>
        {(filters.search || filters.category || filters.department || filters.status) && (
          <button
            className="scheme-management__button scheme-management__button--secondary"
            type="button"
            onClick={handleResetFilters}
          >
            {t("common.clearFilters")}
          </button>
        )}
      </div>

      <div className="scheme-management__table-wrap">
        <table className="scheme-management__table">
          <thead>
            <tr>
              <th scope="col">{t("scheme.colScheme")}</th>
              <th scope="col">{t("scheme.colCategory")}</th>
              <th scope="col">{t("scheme.colDepartment")}</th>
              <th scope="col">{t("scheme.colGrantRange")}</th>
              <th scope="col">{t("scheme.colMinScore")}</th>
              <th scope="col">{t("scheme.colRequiredDocs")}</th>
              <th scope="col">{t("scheme.colStatus")}</th>
              <th scope="col">{t("scheme.colActions")}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="scheme-management__table-message" colSpan="8">{t("scheme.loadingSchemes")}</td>
              </tr>
            ) : error ? (
              <tr>
                <td className="scheme-management__table-message" colSpan="8">{t("scheme.couldNotLoad")}</td>
              </tr>
            ) : visibleSchemes.length === 0 ? (
              <tr>
                <td className="scheme-management__table-message" colSpan="8">
                  {isBeneficiary ? t("scheme.emptyBeneficiarySchemes") : t("scheme.emptyAdminSchemes")}
                </td>
              </tr>
            ) : (
              visibleSchemes.map((scheme) => (
                <tr key={scheme.id}>
                  <td><strong>{displayValue(scheme.schemeName)}</strong></td>
                  <td>{displayValue(scheme.schemeCategory)}</td>
                  <td>{displayValue(scheme.department)}</td>
                  <td>
                    {scheme.minimumGrantAmount != null || scheme.maximumGrantAmount != null
                      ? `₹${scheme.minimumGrantAmount ?? 0} – ₹${scheme.maximumGrantAmount ?? "—"}`
                      : "—"}
                  </td>
                  <td>
                    {scheme.minimumEligibilityScore != null && scheme.totalScore != null
                      ? `${scheme.minimumEligibilityScore} / ${scheme.totalScore}`
                      : scheme.eligibilityThreshold != null
                        ? `${scheme.eligibilityThreshold}%`
                        : "—"}
                  </td>
                  <td>{t("scheme.docCount", { count: (scheme.requiredDocuments || []).length })}</td>
                  <td>
                    <span className={`scheme-management__status scheme-management__status--${statusTone(scheme.status)}`}>
                      {scheme.status ? translateEnum(t, "schemeStatus", scheme.status) : "—"}
                    </span>
                  </td>
                  <td>
                    <div className="scheme-management__actions">
                      <button
                        className="scheme-management__button scheme-management__button--secondary"
                        type="button"
                        onClick={() => handleViewDetails(scheme.id)}
                      >
                        {t("scheme.eligibilityConfigBtn")}
                      </button>
                      {isAdmin && (
                        <>
                          <button
                            className="scheme-management__button scheme-management__button--secondary"
                            type="button"
                            onClick={() => handleEdit(scheme)}
                          >
                            {t("common.edit")}
                          </button>
                          <button
                            className={`scheme-management__button ${
                              scheme.status === "ACTIVE"
                                ? "scheme-management__button--warning"
                                : "scheme-management__button--success"
                            }`}
                            type="button"
                            onClick={() => handleToggleStatus(scheme)}
                            disabled={statusUpdatingId === scheme.id}
                          >
                            {statusUpdatingId === scheme.id
                              ? t("common.updating")
                              : scheme.status === "ACTIVE"
                                ? t("common.deactivate")
                                : t("common.activate")}
                          </button>
                          <button
                            className="scheme-management__button scheme-management__button--secondary"
                            type="button"
                            onClick={() => handleViewApplications(scheme)}
                          >
                            {t("scheme.applicationsBtn")}
                          </button>
                          <button
                            className="scheme-management__button scheme-management__button--danger"
                            type="button"
                            onClick={() => handleDelete(scheme)}
                            disabled={deletingId === scheme.id}
                          >
                            {deletingId === scheme.id ? t("common.deleting") : t("common.delete")}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {(detailsLoading || detailsError || selectedScheme) && (
        <section
          className="scheme-management__details"
          aria-labelledby="scheme-details-heading"
          aria-live="polite"
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", gap: "12px", flexWrap: "wrap" }}>
            <h3 id="scheme-details-heading" style={{ margin: 0 }}>
              {t("scheme.detailsTitle")}
            </h3>
            {isAdmin && selectedScheme && (
              <button
                className="scheme-management__button scheme-management__button--primary"
                type="button"
                onClick={() => handleViewApplications(selectedScheme)}
              >
                {t("scheme.viewApplicationsBtn", { name: selectedScheme.schemeName })}
              </button>
            )}
          </div>
          {detailsLoading && <p>{t("scheme.loadingDetails")}</p>}
          {detailsError && (
            <p className="scheme-management__notice scheme-management__notice--error" role="alert">
              {detailsError}
            </p>
          )}
          {selectedScheme && (
            <div className="scheme-management__config-viewer">
              <dl className="scheme-management__details-grid">
                <div><dt>{t("scheme.schemeName")}</dt><dd>{displayValue(selectedScheme.schemeName)}</dd></div>
                <div><dt>{t("scheme.category")}</dt><dd>{displayValue(selectedScheme.schemeCategory)}</dd></div>
                <div><dt>{t("scheme.department")}</dt><dd>{displayValue(selectedScheme.department)}</dd></div>
                <div>
                  <dt>{t("common.status")}</dt>
                  <dd>{selectedScheme.status ? translateEnum(t, "schemeStatus", selectedScheme.status) : "—"}</dd>
                </div>
                <div><dt>{t("scheme.schemeBudget")}</dt><dd>{selectedScheme.budget == null ? "—" : `₹${selectedScheme.budget}`}</dd></div>
                <div>
                  <dt>{t("scheme.grantRange")}</dt>
                  <dd>
                    {selectedScheme.minimumGrantAmount != null || selectedScheme.maximumGrantAmount != null
                      ? `₹${selectedScheme.minimumGrantAmount ?? 0} – ₹${selectedScheme.maximumGrantAmount ?? "—"}`
                      : "—"}
                  </dd>
                </div>
                <div className="scheme-management__detail-wide">
                  <dt>{t("scheme.description")}</dt><dd>{displayValue(selectedScheme.description)}</dd>
                </div>
              </dl>

              <div className="scheme-management__config-level">
                <h4>{t("scheme.level1ViewTitle")}</h4>
                <dl className="scheme-management__details-grid">
                  <div>
                    <dt>{t("scheme.beneficiaryCategories")}</dt>
                    <dd>{(selectedScheme.eligibleCategories || []).join(", ") || t("scheme.noCategoryRestriction")}</dd>
                  </div>
                  <div>
                    <dt>{t("scheme.maxAnnualIncome")}</dt>
                    <dd>{selectedScheme.maximumAnnualIncome == null ? t("scheme.noIncomeLimit") : `₹${selectedScheme.maximumAnnualIncome}`}</dd>
                  </div>
                  <div>
                    <dt>{t("scheme.ageCriteria")}</dt>
                    <dd>
                      {selectedScheme.minimumAge != null || selectedScheme.maximumAge != null
                        ? t("scheme.ageRangeYears", {
                            min: selectedScheme.minimumAge ?? 0,
                            max: selectedScheme.maximumAge ?? t("scheme.noMax"),
                          })
                        : t("common.notApplicable")}
                    </dd>
                  </div>
                  <div>
                    <dt>{t("scheme.locationCriteria")}</dt>
                    <dd>
                      {(selectedScheme.eligibleStates || []).length > 0 || (selectedScheme.eligibleDistricts || []).length > 0
                        ? t("scheme.statesAndDistricts", {
                            states: (selectedScheme.eligibleStates || []).join(", ") || t("common.all"),
                            districts: (selectedScheme.eligibleDistricts || []).join(", ") || t("common.all"),
                          })
                        : t("scheme.allLocationsEligible")}
                    </dd>
                  </div>
                </dl>
                {(selectedScheme.mandatoryRules || []).length > 0 && (
                  <div style={{ marginTop: "12px" }}>
                    <strong>{t("scheme.schemeMandatoryConditions")}</strong>
                    <ul className="scheme-management__criteria-list">
                      {selectedScheme.mandatoryRules.map((rule) => (
                        <li key={rule.ruleKey}>
                          <strong>{rule.ruleName}</strong> ({translateEnum(t, "ruleType", rule.ruleType, rule.ruleType)}) —{" "}
                          {rule.expectedValue ? t("scheme.expectedValue", { value: rule.expectedValue }) : ""}
                          {rule.minValue != null || rule.maxValue != null
                            ? t("scheme.rangeValue", {
                                min: rule.minValue ?? "—",
                                max: rule.maxValue ?? "—",
                              })
                            : ""}
                          {rule.failureReason ? ` · ${t("scheme.failureReasonItem", { reason: rule.failureReason })}` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="scheme-management__config-level">
                <h4>{t("scheme.level2ViewTitle")}</h4>
                <p>
                  <strong>{t("scheme.totalScore")}</strong>{" "}
                  {selectedScheme.totalScore ?? t("scheme.calculatedFromQuestions")} ·{" "}
                  <strong>{t("scheme.minEligibilityScore")}</strong>{" "}
                  {selectedScheme.minimumEligibilityScore ?? "—"} ({selectedScheme.eligibilityThreshold ?? "—"}%)
                </p>
                <ol className="scheme-management__criteria-list">
                  {(selectedScheme.eligibilityQuestions || []).map((question) => (
                    <li key={question.id}>
                      <strong>{question.questionText}</strong>{" "}
                      [{translateEnum(t, "questionType", question.questionType, question.questionType)}, {question.weight ?? t("scheme.weightAuto")} {t("common.pts")},{" "}
                      {question.required ? t("common.required").toLowerCase() : t("common.optional").toLowerCase()}]
                      <ul>
                        {(question.answerOptions || []).map((option) => (
                          <li key={option.value}>
                            {option.label}
                            {question.questionType === "NUMERIC_RANGE"
                              ? ` (${option.minValue ?? "—"} – ${option.maxValue ?? "—"})`
                              : ""}
                            : <strong>{option.points} {t("common.pts")}</strong>
                            {option.meetsEligibilityCondition ? ` — ${t("scheme.meetsCondition")}` : ""}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="scheme-management__config-level">
                <h4>{t("scheme.level3ViewTitle")}</h4>
                {(selectedScheme.requiredDocuments || []).length > 0 ? (
                  <ul className="scheme-management__criteria-list">
                    {selectedScheme.requiredDocuments.map((doc) => (
                      <li key={doc}>📄 {translateEnum(t, "presetDocuments", doc, doc)}</li>
                    ))}
                  </ul>
                ) : (
                  <p>{t("scheme.noDocsConfigured")}</p>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {appsModal.open && (
        <div className="scheme-management__modal-overlay" role="dialog" aria-modal="true">
          <div className="scheme-management__modal-dialog">
            <div className="scheme-management__modal-header">
              <h3>{t("scheme.appsModalTitle", { name: appsModal.scheme?.schemeName })}</h3>
              <button
                className="scheme-management__button scheme-management__button--secondary"
                type="button"
                onClick={handleCloseApplications}
              >
                ✕ {t("common.close")}
              </button>
            </div>
            <div className="scheme-management__modal-body">
              {appsModal.loading && <p>{t("scheme.loadingApplications")}</p>}
              {appsModal.error && (
                <p className="scheme-management__notice scheme-management__notice--error" role="alert">
                  {appsModal.error}
                </p>
              )}
              {!appsModal.loading && !appsModal.error && appsModal.applications.length === 0 && (
                <p style={{ textAlign: "center", padding: "24px", color: "var(--color-text-muted)" }}>
                  {t("scheme.noAppsSubmitted")}
                </p>
              )}
              {!appsModal.loading && appsModal.applications.length > 0 && (
                <div className="scheme-management__table-wrap">
                  <table className="scheme-management__table">
                    <thead>
                      <tr>
                        <th>{t("scheme.colAppId")}</th>
                        <th>{t("scheme.colBeneficiary")}</th>
                        <th>{t("scheme.colRequestedAmount")}</th>
                        <th>{t("scheme.colStatus")}</th>
                        <th>{t("scheme.colWorkflowStage")}</th>
                        <th>{t("scheme.colEligibilityEval")}</th>
                        <th>{t("scheme.colSubmittedAt")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {appsModal.applications.map((app) => (
                        <tr key={app.id}>
                          <td>#{app.id}</td>
                          <td>{app.beneficiaryName || "—"}</td>
                          <td>₹{app.requestedAmount}</td>
                          <td>
                            <span className={`scheme-management__status scheme-management__status--${statusTone(app.status)}`}>
                              {translateEnum(t, "applicationStatus", app.status)}
                            </span>
                          </td>
                          <td>
                            {app.workflowStage
                              ? translateEnum(t, "officerLevel", app.workflowStage, app.workflowStage)
                              : "—"}
                          </td>
                          <td>
                            {app.eligibilityEvaluation
                              ? `${translateEnum(t, "eligibilityStatus", app.eligibilityEvaluation.eligibilityStatus)} · ${app.eligibilityEvaluation.pointsEarned ?? 0}/${app.eligibilityEvaluation.maximumAvailablePoints ?? 0} (${app.eligibilityEvaluation.scoreOutOf100 ?? 0}%)`
                              : "—"}
                          </td>
                          <td>
                            {formatLocalizedDate(app.submittedAt, i18n.language)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="scheme-management__modal-footer">
              <span style={{ marginRight: "auto", fontSize: "0.9rem", color: "var(--color-text-muted)" }}>
                {t("scheme.totalApps", { count: appsModal.applications.length })}
              </span>
              <button
                className="scheme-management__button scheme-management__button--secondary"
                type="button"
                onClick={handleCloseApplications}
              >
                {t("common.close")}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default SchemeManagement;
