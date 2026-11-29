import { useEffect, useState } from "react";
import {
  createScheme,
  deleteScheme,
  getSchemeById,
  getSchemes,
  updateScheme,
  updateSchemeStatus,
  getSchemeApplications,
} from "../services/schemeService";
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
          "Unable to load schemes."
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
    const actionLabel = nextStatus === "ACTIVE" ? "activate" : "deactivate";
    if (!window.confirm(`Are you sure you want to ${actionLabel} "${scheme.schemeName}"?`)) {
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
      setSuccessMessage(`Scheme "${scheme.schemeName}" status changed to ${nextStatus}.`);
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          `Failed to update status for scheme "${scheme.schemeName}".`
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
          "Unable to load submitted applications for this scheme.",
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

  // Level 1: Custom Mandatory Rules handlers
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

  // Level 2: Weighted Questionnaire handlers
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
        { value: "YES", label: "Yes", points: weight, meetsEligibilityCondition: true, minValue: "", maxValue: "" },
        { value: "NO", label: "No", points: "0", meetsEligibilityCondition: false, minValue: "", maxValue: "" },
      ];
    } else if (questionType === "SCALE") {
      answerOptions = [1, 2, 3, 4, 5].map((n) => ({
        value: String(n),
        label: `Rating ${n} / 5`,
        points: String(Math.round((Number(weight) * n) / 5)),
        meetsEligibilityCondition: n >= 3,
        minValue: "",
        maxValue: "",
      }));
    } else if (questionType === "NUMERIC_RANGE") {
      answerOptions = [
        { value: "BAND_1", label: "Low range", points: weight, meetsEligibilityCondition: true, minValue: "0", maxValue: "50000" },
        { value: "BAND_2", label: "High range", points: "0", meetsEligibilityCondition: false, minValue: "50001", maxValue: "9999999" },
      ];
    } else {
      answerOptions = [
        { value: "OPTION_1", label: "High Impact / Strong", points: weight, meetsEligibilityCondition: true, minValue: "", maxValue: "" },
        { value: "OPTION_2", label: "Moderate", points: String(Math.round(Number(weight) / 2)), meetsEligibilityCondition: false, minValue: "", maxValue: "" },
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

  // Level 3: Document Checklist handlers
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
        editingId
          ? "Scheme eligibility configuration updated. Previously submitted applications retain their original evaluation snapshots."
          : "Scheme created with three-level eligibility configuration."
      );
      resetForm();
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          `Unable to ${editingId ? "update" : "create"} scheme.`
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
          "Unable to load scheme details."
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
    if (!window.confirm(`Delete "${scheme.schemeName}"? This action cannot be undone.`)) {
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
      setSuccessMessage("Scheme deleted successfully.");
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Unable to delete scheme."
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="scheme-management" aria-labelledby="schemes-heading">
      <div className="scheme-management__heading">
        <div>
          <h2 id="schemes-heading">Grant Schemes & Three-Level Eligibility Configuration</h2>
          <p>
            {isBeneficiary
              ? "Browse active grant schemes and inspect their eligibility rules, questionnaire weights, and document checklists."
              : "Configure Level 1 Mandatory Rules, Level 2 Weighted Questionnaires, and Level 3 Required Document Checklists per scheme."}
          </p>
        </div>
        <button
          className="scheme-management__button scheme-management__button--secondary"
          type="button"
          onClick={loadSchemes}
          disabled={loading}
        >
          {loading ? "Loading..." : "Refresh"}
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
            Try again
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
          <h3>{editingId ? "Edit Scheme & Three-Level Eligibility" : "Create Scheme & Three-Level Eligibility"}</h3>
          {editingId && (
            <p className="scheme-management__immutability-note">
              Historical traceability is preserved: editing this configuration only affects future evaluations and will not alter previously submitted applications.
            </p>
          )}

          {/* Core Scheme Details */}
          <div className="scheme-management__form-grid">
            <label>
              Scheme name *
              <input name="schemeName" value={form.schemeName} onChange={handleChange} maxLength="200" required />
            </label>
            <label>
              Department
              <input name="department" value={form.department} onChange={handleChange} maxLength="150" />
            </label>
            <label>
              Scheme category
              <input
                name="schemeCategory"
                value={form.schemeCategory}
                onChange={handleChange}
                placeholder="e.g. Agriculture, Education, Health..."
                maxLength="100"
              />
            </label>
            <label>
              Status
              <select name="status" value={form.status} onChange={handleChange}>
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </label>
            <label className="scheme-management__form-wide">
              Description
              <textarea name="description" value={form.description} onChange={handleChange} rows="2" />
            </label>
            <label>
              Scheme budget (₹)
              <input name="budget" type="number" min="0" step="0.01" value={form.budget} onChange={handleChange} />
            </label>
            <label>
              Minimum grant amount (₹)
              <input name="minimumGrantAmount" type="number" min="0" step="0.01" value={form.minimumGrantAmount} onChange={handleChange} />
            </label>
            <label>
              Maximum grant amount (₹)
              <input name="maximumGrantAmount" type="number" min="0" step="0.01" value={form.maximumGrantAmount} onChange={handleChange} />
            </label>
            <label>
              Application start date
              <input name="applicationStartDate" type="date" value={form.applicationStartDate} onChange={handleChange} />
            </label>
            <label>
              Application end date
              <input name="applicationEndDate" type="date" value={form.applicationEndDate} onChange={handleChange} />
            </label>
          </div>

          {/* LEVEL 1: MANDATORY ELIGIBILITY RULES */}
          <section className="scheme-management__level-box" aria-labelledby="level1-heading">
            <div className="scheme-management__level-header">
              <div>
                <span className="scheme-management__level-badge">LEVEL 1</span>
                <h4 id="level1-heading">Mandatory Eligibility Rules (PASS / FAIL)</h4>
                <p>Configure only the mandatory rules applicable to this scheme. Any failure marks the application INELIGIBLE.</p>
              </div>
              <button
                type="button"
                className="scheme-management__button scheme-management__button--secondary"
                onClick={addMandatoryRule}
              >
                + Add Scheme-Specific Rule
              </button>
            </div>

            <div className="scheme-management__form-grid">
              <label>
                Eligible beneficiary categories (comma-separated, optional)
                <input
                  name="eligibleCategories"
                  value={form.eligibleCategories}
                  onChange={handleChange}
                  placeholder="e.g. General, OBC, SC, ST (leave blank if unrestricted)"
                />
              </label>
              <label>
                Maximum annual income (₹, optional)
                <input
                  name="maximumAnnualIncome"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.maximumAnnualIncome}
                  onChange={handleChange}
                  placeholder="Leave blank if no income cap"
                />
              </label>
              <label>
                Minimum age (years, if applicable)
                <input
                  name="minimumAge"
                  type="number"
                  min="0"
                  value={form.minimumAge}
                  onChange={handleChange}
                  placeholder="Optional"
                />
              </label>
              <label>
                Maximum age (years, if applicable)
                <input
                  name="maximumAge"
                  type="number"
                  min="0"
                  value={form.maximumAge}
                  onChange={handleChange}
                  placeholder="Optional"
                />
              </label>
              <label>
                Eligible states (comma-separated, optional)
                <input
                  name="eligibleStates"
                  value={form.eligibleStates}
                  onChange={handleChange}
                  placeholder="e.g. Maharashtra, Karnataka (leave blank for all states)"
                />
              </label>
              <label>
                Eligible districts (comma-separated, optional)
                <input
                  name="eligibleDistricts"
                  value={form.eligibleDistricts}
                  onChange={handleChange}
                  placeholder="e.g. Pune, Nashik (leave blank for all districts)"
                />
              </label>
            </div>

            {form.mandatoryRules.length > 0 && (
              <div className="scheme-management__rules-list">
                {form.mandatoryRules.map((rule, rIdx) => (
                  <fieldset className="scheme-management__question" key={rIdx}>
                    <legend>Scheme-Specific Mandatory Rule #{rIdx + 1}</legend>
                    <div className="scheme-management__form-grid">
                      <label>
                        Rule Name *
                        <input
                          value={rule.ruleName}
                          onChange={(e) => updateMandatoryRule(rIdx, { ruleName: e.target.value })}
                          placeholder="e.g. Registered Small Farmer"
                          required
                        />
                      </label>
                      <label>
                        Rule Type
                        <select
                          value={rule.ruleType}
                          onChange={(e) => updateMandatoryRule(rIdx, { ruleType: e.target.value })}
                        >
                          <option value="BOOLEAN">Yes / No Confirmation</option>
                          <option value="SELECT">Allowed Options (Select)</option>
                          <option value="NUMBER_MAX">Numeric Maximum (&le;)</option>
                          <option value="NUMBER_MIN">Numeric Minimum (&ge;)</option>
                          <option value="NUMBER_RANGE">Numeric Range (Min–Max)</option>
                          <option value="TEXT_MATCH">Exact Text Match</option>
                        </select>
                      </label>
                      <label className="scheme-management__form-wide">
                        Condition Description (shown to beneficiary)
                        <input
                          value={rule.description}
                          onChange={(e) => updateMandatoryRule(rIdx, { description: e.target.value })}
                          placeholder="Explain what the beneficiary must satisfy"
                        />
                      </label>

                      {rule.ruleType === "BOOLEAN" && (
                        <label>
                          Required Answer
                          <select
                            value={rule.expectedValue || "YES"}
                            onChange={(e) => updateMandatoryRule(rIdx, { expectedValue: e.target.value })}
                          >
                            <option value="YES">Must answer YES</option>
                            <option value="NO">Must answer NO</option>
                          </select>
                        </label>
                      )}
                      {(rule.ruleType === "SELECT" || rule.ruleType === "TEXT_MATCH") && (
                        <>
                          {rule.ruleType === "SELECT" && (
                            <label>
                              Selectable Options (comma-separated)
                              <input
                                value={rule.optionsText}
                                onChange={(e) => updateMandatoryRule(rIdx, { optionsText: e.target.value })}
                                placeholder="e.g. Owned, Leased, Shared"
                              />
                            </label>
                          )}
                          <label>
                            Eligible / Expected Value(s) (comma-separated)
                            <input
                              value={rule.expectedValue}
                              onChange={(e) => updateMandatoryRule(rIdx, { expectedValue: e.target.value })}
                              placeholder="e.g. Owned, Leased"
                            />
                          </label>
                        </>
                      )}
                      {(rule.ruleType === "NUMBER_MIN" || rule.ruleType === "NUMBER_RANGE") && (
                        <label>
                          Minimum Value *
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
                          Maximum Value *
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
                        Failure Reason Message
                        <input
                          value={rule.failureReason}
                          onChange={(e) => updateMandatoryRule(rIdx, { failureReason: e.target.value })}
                          placeholder="Clear message shown if beneficiary fails this rule"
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
                        Mandatory response required
                      </label>
                      <button
                        type="button"
                        className="scheme-management__button scheme-management__button--danger"
                        onClick={() => removeMandatoryRule(rIdx)}
                      >
                        Remove Rule
                      </button>
                    </div>
                  </fieldset>
                ))}
              </div>
            )}
          </section>

          {/* LEVEL 2: WEIGHTED QUESTIONNAIRE */}
          <section className="scheme-management__level-box" aria-labelledby="scheme-questions-heading">
            <div className="scheme-management__level-header">
              <div>
                <span className="scheme-management__level-badge">LEVEL 2</span>
                <h4 id="scheme-questions-heading">Weighted Questionnaire & Score Threshold</h4>
                <p>
                  Configure questions, types, answer scoring rules, question weights, total score, and minimum eligibility score.
                </p>
              </div>
              <button
                type="button"
                className="scheme-management__button scheme-management__button--secondary"
                onClick={addQuestion}
              >
                + Add Question
              </button>
            </div>

            <div className="scheme-management__form-grid" style={{ marginBottom: "14px" }}>
              <label>
                Configured Total Score *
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
                Minimum Eligibility Score *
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
                Sum of Question Weights: <strong>{sumQuestionWeights}</strong> / Configured Total Score:{" "}
                <strong>{form.totalScore || 0}</strong>
                {Number(form.totalScore) > 0 && form.minimumEligibilityScore !== "" && (
                  <> · Minimum Threshold: <strong>{((Number(form.minimumEligibilityScore) * 100) / Number(form.totalScore)).toFixed(1)}%</strong></>
                )}
              </span>
              {Number(form.totalScore) !== sumQuestionWeights && (
                <button
                  type="button"
                  className="scheme-management__button scheme-management__button--secondary"
                  onClick={() => setForm((c) => ({ ...c, totalScore: String(sumQuestionWeights) }))}
                >
                  Sync Total Score to {sumQuestionWeights}
                </button>
              )}
            </div>

            <div className="scheme-management__questions">
              {form.eligibilityQuestions.map((question, questionIndex) => (
                <fieldset className="scheme-management__question" key={questionIndex}>
                  <legend>Question {questionIndex + 1}</legend>
                  <div className="scheme-management__question-header">
                    <label>
                      Question text *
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
                      Question type
                      <select
                        value={question.questionType}
                        onChange={(event) =>
                          handleQuestionTypeChange(questionIndex, event.target.value)
                        }
                      >
                        <option value="YES_NO">Yes / No</option>
                        <option value="MULTIPLE_CHOICE">Multiple Choice (Single)</option>
                        <option value="MULTI_SELECT">Multi-Select (Sum up to Weight)</option>
                        <option value="SCALE">Rating Scale (1–5)</option>
                        <option value="NUMERIC_RANGE">Numeric Scoring Bands</option>
                      </select>
                    </label>
                    <label>
                      Weight / Max Score *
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
                      Required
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
                            Answer
                            <input value={option.label} readOnly />
                          </label>
                        ) : question.questionType === "NUMERIC_RANGE" ? (
                          <>
                            <label>
                              Band Label *
                              <input
                                value={option.label}
                                onChange={(e) => updateAnswerOption(questionIndex, optionIndex, "label", e.target.value)}
                                placeholder="e.g. 0 to 50,000"
                                required
                              />
                            </label>
                            <label>
                              Min Value
                              <input
                                type="number"
                                step="0.01"
                                value={option.minValue}
                                onChange={(e) => updateAnswerOption(questionIndex, optionIndex, "minValue", e.target.value)}
                              />
                            </label>
                            <label>
                              Max Value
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
                              Answer value *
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
                              Answer label *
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
                          Score / Points *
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
                          Preferred / Condition met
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
                            Remove option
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
                        + Add {question.questionType === "NUMERIC_RANGE" ? "scoring band" : "answer option"}
                      </button>
                    )}
                    {form.eligibilityQuestions.length > 1 && (
                      <button
                        className="scheme-management__button scheme-management__button--danger"
                        type="button"
                        onClick={() => removeQuestion(questionIndex)}
                      >
                        Remove Question
                      </button>
                    )}
                  </div>
                </fieldset>
              ))}
            </div>
          </section>

          {/* LEVEL 3: REQUIRED DOCUMENT CHECKLIST */}
          <section className="scheme-management__level-box" aria-labelledby="level3-heading">
            <div className="scheme-management__level-header">
              <div>
                <span className="scheme-management__level-badge">LEVEL 3</span>
                <h4 id="level3-heading">Required Document Checklist (COMPLETE / INCOMPLETE)</h4>
                <p>Configure mandatory documents that beneficiaries must upload. Missing documents mark the application DOCUMENTS_PENDING.</p>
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
                    {preset}
                  </button>
                );
              })}
            </div>

            <div className="scheme-management__doc-add-row">
              <input
                type="text"
                placeholder="Add custom required document (e.g. Udyam Registration Certificate)..."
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
                + Add Document
              </button>
            </div>

            {form.requiredDocumentsList.length > 0 ? (
              <ul className="scheme-management__doc-checklist">
                {form.requiredDocumentsList.map((doc) => (
                  <li key={doc}>
                    <span>📄 {doc}</span>
                    <button
                      type="button"
                      className="scheme-management__button scheme-management__button--danger"
                      onClick={() => removeRequiredDocument(doc)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="scheme-management__help">No mandatory documents configured for this scheme.</p>
            )}
          </section>

          <div className="scheme-management__form-actions">
            <button
              className="scheme-management__button scheme-management__button--primary"
              type="submit"
              disabled={saving}
            >
              {saving ? "Saving..." : editingId ? "Save changes" : "Create scheme"}
            </button>
            {editingId && (
              <button
                className="scheme-management__button scheme-management__button--secondary"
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

      <div className="scheme-management__filters">
        <input
          type="text"
          className="scheme-management__filter-input"
          placeholder="Search by name, department, category, or description..."
          value={filters.search}
          onChange={(e) => handleFilterChange("search", e.target.value)}
        />
        <input
          type="text"
          className="scheme-management__filter-input"
          placeholder="Filter by category..."
          value={filters.category}
          onChange={(e) => handleFilterChange("category", e.target.value)}
        />
        <input
          type="text"
          className="scheme-management__filter-input"
          placeholder="Filter by department..."
          value={filters.department}
          onChange={(e) => handleFilterChange("department", e.target.value)}
        />
        <select
          className="scheme-management__filter-select"
          value={filters.status}
          onChange={(e) => handleFilterChange("status", e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="DRAFT">Draft</option>
        </select>
        {(filters.search || filters.category || filters.department || filters.status) && (
          <button
            className="scheme-management__button scheme-management__button--secondary"
            type="button"
            onClick={handleResetFilters}
          >
            Clear Filters
          </button>
        )}
      </div>

      <div className="scheme-management__table-wrap">
        <table className="scheme-management__table">
          <thead>
            <tr>
              <th scope="col">Scheme</th>
              <th scope="col">Category</th>
              <th scope="col">Department</th>
              <th scope="col">Grant Range</th>
              <th scope="col">Eligibility Min Score</th>
              <th scope="col">Required Docs</th>
              <th scope="col">Status</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="scheme-management__table-message" colSpan="8">Loading schemes...</td>
              </tr>
            ) : error ? (
              <tr>
                <td className="scheme-management__table-message" colSpan="8">Schemes could not be loaded.</td>
              </tr>
            ) : visibleSchemes.length === 0 ? (
              <tr>
                <td className="scheme-management__table-message" colSpan="8">
                  {isBeneficiary ? "No available schemes found." : "No schemes found matching criteria."}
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
                  <td>{(scheme.requiredDocuments || []).length} doc(s)</td>
                  <td>
                    <span className={`scheme-management__status scheme-management__status--${statusTone(scheme.status)}`}>
                      {displayValue(scheme.status)}
                    </span>
                  </td>
                  <td>
                    <div className="scheme-management__actions">
                      <button
                        className="scheme-management__button scheme-management__button--secondary"
                        type="button"
                        onClick={() => handleViewDetails(scheme.id)}
                      >
                        Eligibility Config
                      </button>
                      {isAdmin && (
                        <>
                          <button
                            className="scheme-management__button scheme-management__button--secondary"
                            type="button"
                            onClick={() => handleEdit(scheme)}
                          >
                            Edit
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
                              ? "Updating..."
                              : scheme.status === "ACTIVE"
                                ? "Deactivate"
                                : "Activate"}
                          </button>
                          <button
                            className="scheme-management__button scheme-management__button--secondary"
                            type="button"
                            onClick={() => handleViewApplications(scheme)}
                          >
                            Applications
                          </button>
                          <button
                            className="scheme-management__button scheme-management__button--danger"
                            type="button"
                            onClick={() => handleDelete(scheme)}
                            disabled={deletingId === scheme.id}
                          >
                            {deletingId === scheme.id ? "Deleting..." : "Delete"}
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
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
            <h3 id="scheme-details-heading" style={{ margin: 0 }}>
              Complete Three-Level Eligibility Configuration
            </h3>
            {isAdmin && selectedScheme && (
              <button
                className="scheme-management__button scheme-management__button--primary"
                type="button"
                onClick={() => handleViewApplications(selectedScheme)}
              >
                View Applications ({selectedScheme.schemeName})
              </button>
            )}
          </div>
          {detailsLoading && <p>Loading scheme details...</p>}
          {detailsError && (
            <p className="scheme-management__notice scheme-management__notice--error" role="alert">
              {detailsError}
            </p>
          )}
          {selectedScheme && (
            <div className="scheme-management__config-viewer">
              <dl className="scheme-management__details-grid">
                <div><dt>Scheme name</dt><dd>{displayValue(selectedScheme.schemeName)}</dd></div>
                <div><dt>Category</dt><dd>{displayValue(selectedScheme.schemeCategory)}</dd></div>
                <div><dt>Department</dt><dd>{displayValue(selectedScheme.department)}</dd></div>
                <div><dt>Status</dt><dd>{displayValue(selectedScheme.status)}</dd></div>
                <div><dt>Scheme budget</dt><dd>{selectedScheme.budget == null ? "—" : `₹${selectedScheme.budget}`}</dd></div>
                <div>
                  <dt>Grant range</dt>
                  <dd>
                    {selectedScheme.minimumGrantAmount != null || selectedScheme.maximumGrantAmount != null
                      ? `₹${selectedScheme.minimumGrantAmount ?? 0} – ₹${selectedScheme.maximumGrantAmount ?? "—"}`
                      : "—"}
                  </dd>
                </div>
                <div className="scheme-management__detail-wide">
                  <dt>Description</dt><dd>{displayValue(selectedScheme.description)}</dd>
                </div>
              </dl>

              <div className="scheme-management__config-level">
                <h4>Level 1 – Mandatory Eligibility Rules (PASS / FAIL)</h4>
                <dl className="scheme-management__details-grid">
                  <div>
                    <dt>Beneficiary Categories</dt>
                    <dd>{(selectedScheme.eligibleCategories || []).join(", ") || "No category restriction"}</dd>
                  </div>
                  <div>
                    <dt>Maximum Annual Income</dt>
                    <dd>{selectedScheme.maximumAnnualIncome == null ? "No income limit" : `₹${selectedScheme.maximumAnnualIncome}`}</dd>
                  </div>
                  <div>
                    <dt>Age Criteria</dt>
                    <dd>
                      {selectedScheme.minimumAge != null || selectedScheme.maximumAge != null
                        ? `${selectedScheme.minimumAge ?? 0} to ${selectedScheme.maximumAge ?? "No max"} years`
                        : "Not applicable"}
                    </dd>
                  </div>
                  <div>
                    <dt>Location Criteria (States / Districts)</dt>
                    <dd>
                      {(selectedScheme.eligibleStates || []).length > 0 || (selectedScheme.eligibleDistricts || []).length > 0
                        ? `States: ${(selectedScheme.eligibleStates || []).join(", ") || "All"} | Districts: ${(selectedScheme.eligibleDistricts || []).join(", ") || "All"}`
                        : "All locations eligible"}
                    </dd>
                  </div>
                </dl>
                {(selectedScheme.mandatoryRules || []).length > 0 && (
                  <div style={{ marginTop: "12px" }}>
                    <strong>Scheme-Specific Mandatory Conditions:</strong>
                    <ul className="scheme-management__criteria-list">
                      {selectedScheme.mandatoryRules.map((rule) => (
                        <li key={rule.ruleKey}>
                          <strong>{rule.ruleName}</strong> ({rule.ruleType}) —{" "}
                          {rule.expectedValue ? `Expected: ${rule.expectedValue}` : ""}
                          {rule.minValue != null || rule.maxValue != null
                            ? `Range: ${rule.minValue ?? "—"} to ${rule.maxValue ?? "—"}`
                            : ""}
                          {rule.failureReason ? ` · Failure reason: ${rule.failureReason}` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="scheme-management__config-level">
                <h4>Level 2 – Weighted Questionnaire</h4>
                <p>
                  <strong>Total Score:</strong> {selectedScheme.totalScore ?? "Calculated from questions"} ·{" "}
                  <strong>Minimum Eligibility Score:</strong>{" "}
                  {selectedScheme.minimumEligibilityScore ?? "—"} ({selectedScheme.eligibilityThreshold ?? "—"}%)
                </p>
                <ol className="scheme-management__criteria-list">
                  {(selectedScheme.eligibilityQuestions || []).map((question) => (
                    <li key={question.id}>
                      <strong>{question.questionText}</strong>{" "}
                      [{question.questionType}, Weight: {question.weight ?? "auto"} pts,{" "}
                      {question.required ? "required" : "optional"}]
                      <ul>
                        {(question.answerOptions || []).map((option) => (
                          <li key={option.value}>
                            {option.label}
                            {question.questionType === "NUMERIC_RANGE"
                              ? ` (${option.minValue ?? "—"} to ${option.maxValue ?? "—"})`
                              : ""}
                            : <strong>{option.points} pts</strong>
                            {option.meetsEligibilityCondition ? " — meets condition" : ""}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="scheme-management__config-level">
                <h4>Level 3 – Required Document Checklist</h4>
                {(selectedScheme.requiredDocuments || []).length > 0 ? (
                  <ul className="scheme-management__criteria-list">
                    {selectedScheme.requiredDocuments.map((doc) => (
                      <li key={doc}>📄 {doc}</li>
                    ))}
                  </ul>
                ) : (
                  <p>No mandatory documents configured for this scheme.</p>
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
              <h3>Applications for &quot;{appsModal.scheme?.schemeName}&quot;</h3>
              <button
                className="scheme-management__button scheme-management__button--secondary"
                type="button"
                onClick={handleCloseApplications}
              >
                ✕ Close
              </button>
            </div>
            <div className="scheme-management__modal-body">
              {appsModal.loading && <p>Loading applications...</p>}
              {appsModal.error && (
                <p className="scheme-management__notice scheme-management__notice--error" role="alert">
                  {appsModal.error}
                </p>
              )}
              {!appsModal.loading && !appsModal.error && appsModal.applications.length === 0 && (
                <p style={{ textAlign: "center", padding: "24px", color: "var(--color-text-muted)" }}>
                  No applications have been submitted under this scheme yet.
                </p>
              )}
              {!appsModal.loading && appsModal.applications.length > 0 && (
                <div className="scheme-management__table-wrap">
                  <table className="scheme-management__table">
                    <thead>
                      <tr>
                        <th>Application ID</th>
                        <th>Beneficiary</th>
                        <th>Requested Amount</th>
                        <th>Status</th>
                        <th>Workflow Stage</th>
                        <th>Eligibility Evaluation</th>
                        <th>Submitted At</th>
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
                              {app.status}
                            </span>
                          </td>
                          <td>{app.workflowStage || "—"}</td>
                          <td>
                            {app.eligibilityEvaluation
                              ? `${app.eligibilityEvaluation.eligibilityStatus} · ${app.eligibilityEvaluation.pointsEarned ?? 0}/${app.eligibilityEvaluation.maximumAvailablePoints ?? 0} (${app.eligibilityEvaluation.scoreOutOf100 ?? 0}%)`
                              : "—"}
                          </td>
                          <td>
                            {app.submittedAt
                              ? new Date(app.submittedAt).toLocaleDateString()
                              : "—"}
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
                Total: {appsModal.applications.length} application(s)
              </span>
              <button
                className="scheme-management__button scheme-management__button--secondary"
                type="button"
                onClick={handleCloseApplications}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default SchemeManagement;
