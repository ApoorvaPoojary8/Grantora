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

const emptyQuestion = () => ({
  questionText: "",
  questionType: "YES_NO",
  required: true,
  answerOptions: [
    { value: "YES", label: "Yes", points: "", meetsEligibilityCondition: true },
    { value: "NO", label: "No", points: "", meetsEligibilityCondition: false },
  ],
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
  eligibilityThreshold: "70",
  eligibleCategories: "",
  requiredDocuments: "",
  eligibilityQuestions: Array.from({ length: 5 }, emptyQuestion),
  applicationStartDate: "",
  applicationEndDate: "",
  status: "DRAFT",
};

const numericFields = [
  "minimumAge",
  "maximumAge",
  "maximumAnnualIncome",
  "minimumGrantAmount",
  "maximumGrantAmount",
  "budget",
  "eligibilityThreshold",
];

function toFormValues(scheme) {
  const questions = (scheme.eligibilityQuestions || []).slice(0, 5);
  return {
    ...emptyForm,
    ...Object.fromEntries(
      Object.keys(emptyForm)
        .filter((field) => field !== "eligibilityQuestions")
        .map((field) => [
          field,
          field === "eligibleCategories"
            ? (scheme.eligibleCategories || []).join(", ")
            : field === "requiredDocuments"
              ? (scheme.requiredDocuments || []).join(", ")
              : scheme[field] == null
                ? ""
                : String(scheme[field]),
        ])
    ),
    eligibilityQuestions: Array.from({ length: 5 }, (_, index) => {
      const question = questions[index];
      return question
        ? {
            questionText: question.questionText || "",
            questionType: question.questionType || "YES_NO",
            required: question.required !== false,
            answerOptions: (question.answerOptions || []).map((option) => ({
              ...option,
              points: option.points == null ? "" : String(option.points),
            })),
          }
        : emptyQuestion();
    }),
  };
}

function toPayload(form) {
  const payload = Object.fromEntries(
    Object.entries(form)
      .filter(([field]) => field !== "eligibilityQuestions")
      .map(([field, value]) => {
        if (!numericFields.includes(field)) {
          if (field === "eligibleCategories" || field === "requiredDocuments") {
            return [
              field,
              value
                ? value
                    .split(",")
                    .map((category) => category.trim())
                    .filter(Boolean)
                : [],
            ];
          }
          return [field, value ? value.trim() : null];
        }

        return [field, value === "" ? null : Number(value)];
      })
  );
  payload.eligibilityQuestions = form.eligibilityQuestions.map((question) => ({
    questionText: question.questionText.trim(),
    questionType: question.questionType,
    required: question.required,
    answerOptions: question.answerOptions.map((option) => ({
      value: option.value.trim(),
      label: option.label.trim(),
      points: option.points === "" ? null : Number(option.points),
      meetsEligibilityCondition: option.meetsEligibilityCondition,
    })),
  }));
  return payload;
}

function displayValue(value) {
  return value == null || value === "" ? "—" : value;
}

function statusTone(status) {
  switch (status) {
    case "ACTIVE":
      return "success";
    case "INACTIVE":
      return "secondary";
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
    setFilters({
      search: "",
      status: "",
      category: "",
      department: "",
    });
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
    if (
      !window.confirm(
        `Are you sure you want to ${actionLabel} "${scheme.schemeName}"?`
      )
    ) {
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
        `Scheme "${scheme.schemeName}" status changed to ${nextStatus}.`
      );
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
    setAppsModal({
      open: false,
      scheme: null,
      loading: false,
      applications: [],
      error: "",
    });
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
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
    const question = form.eligibilityQuestions[questionIndex];
    updateQuestion(questionIndex, {
      questionType,
      answerOptions:
        questionType === "YES_NO"
          ? [
              { value: "YES", label: "Yes", points: "", meetsEligibilityCondition: true },
              { value: "NO", label: "No", points: "", meetsEligibilityCondition: false },
            ]
          : [
              { value: "", label: "", points: "", meetsEligibilityCondition: false },
              { value: "", label: "", points: "", meetsEligibilityCondition: false },
            ],
    });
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
    updateQuestion(questionIndex, {
      answerOptions: [
        ...question.answerOptions,
        { value: "", label: "", points: "", meetsEligibilityCondition: false },
      ],
    });
  };

  const removeAnswerOption = (questionIndex, optionIndex) => {
    const question = form.eligibilityQuestions[questionIndex];
    if (question.answerOptions.length <= 2) {
      return;
    }
    updateQuestion(questionIndex, {
      answerOptions: question.answerOptions.filter(
        (_, index) => index !== optionIndex
      ),
    });
  };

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
      const response = editingId
        ? await updateScheme(editingId, toPayload(form))
        : await createScheme(toPayload(form));
      const savedScheme = response.data;

      setSchemes((current) =>
        editingId
          ? current.map((scheme) =>
              scheme.id === editingId ? savedScheme : scheme
            )
          : [savedScheme, ...current]
      );
      if (selectedScheme?.id === savedScheme.id) {
        setSelectedScheme(savedScheme);
      }
      setSuccessMessage(
        editingId
          ? "Scheme updated successfully."
          : "Scheme created successfully."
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
  };

  const handleDelete = async (scheme) => {
    if (
      !window.confirm(
        `Delete "${scheme.schemeName}"? This action cannot be undone.`
      )
    ) {
      return;
    }

    setDeletingId(scheme.id);
    setActionError("");
    setSuccessMessage("");

    try {
      await deleteScheme(scheme.id);
      setSchemes((current) =>
        current.filter((item) => item.id !== scheme.id)
      );
      if (selectedScheme?.id === scheme.id) {
        setSelectedScheme(null);
      }
      if (editingId === scheme.id) {
        resetForm();
      }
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
          <h2 id="schemes-heading">Grant Schemes</h2>
          <p>
            {isBeneficiary
              ? "Browse currently available grant schemes."
              : "View and manage grant schemes."}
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
        <div
          className="scheme-management__notice scheme-management__notice--error"
          role="alert"
        >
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
        <p
          className="scheme-management__notice scheme-management__notice--error"
          role="alert"
        >
          {actionError}
        </p>
      )}
      {successMessage && (
        <p
          className="scheme-management__notice scheme-management__notice--success"
          role="status"
        >
          {successMessage}
        </p>
      )}

      {isAdmin && (
        <form className="scheme-management__form" onSubmit={handleSubmit}>
          <h3>{editingId ? "Edit scheme" : "Create scheme"}</h3>
          <div className="scheme-management__form-grid">
            <label>
              Scheme name
              <input
                name="schemeName"
                value={form.schemeName}
                onChange={handleChange}
                maxLength="200"
                required
              />
            </label>
            <label>
              Department
              <input
                name="department"
                value={form.department}
                onChange={handleChange}
                maxLength="150"
              />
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
            <label className="scheme-management__form-wide">
              Description
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                rows="3"
              />
            </label>
            <label>
              Scheme budget (₹)
              <input
                name="budget"
                type="number"
                min="0"
                step="0.01"
                value={form.budget}
                onChange={handleChange}
                placeholder="Total budget allocated"
              />
            </label>
            <label>
              Minimum grant amount (₹)
              <input
                name="minimumGrantAmount"
                type="number"
                min="0"
                step="0.01"
                value={form.minimumGrantAmount}
                onChange={handleChange}
                placeholder="e.g. 10000"
              />
            </label>
            <label>
              Maximum grant amount (₹)
              <input
                name="maximumGrantAmount"
                type="number"
                min="0"
                step="0.01"
                value={form.maximumGrantAmount}
                onChange={handleChange}
                placeholder="e.g. 50000"
              />
            </label>
            <label>
              Eligibility threshold (%)
              <input
                name="eligibilityThreshold"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.eligibilityThreshold}
                onChange={handleChange}
                required
              />
            </label>
            <label>
              Minimum age
              <input
                name="minimumAge"
                type="number"
                min="0"
                value={form.minimumAge}
                onChange={handleChange}
                required
              />
            </label>
            <label>
              Maximum age
              <input
                name="maximumAge"
                type="number"
                min="0"
                value={form.maximumAge}
                onChange={handleChange}
                required
              />
            </label>
            <label>
              Maximum annual income (₹)
              <input
                name="maximumAnnualIncome"
                type="number"
                min="0"
                step="0.01"
                value={form.maximumAnnualIncome}
                onChange={handleChange}
                required
              />
            </label>
            <label className="scheme-management__form-wide">
              Eligible beneficiary categories (comma-separated)
              <input
                name="eligibleCategories"
                value={form.eligibleCategories}
                onChange={handleChange}
                placeholder="For example: General, OBC, SC, ST, Farmer"
                required
              />
            </label>
            <label className="scheme-management__form-wide">
              Required documents (comma-separated)
              <input
                name="requiredDocuments"
                value={form.requiredDocuments}
                onChange={handleChange}
                placeholder="For example: Aadhaar Card, Income Certificate, Caste Certificate, Land Records, Bank Passbook"
              />
            </label>
            <label>
              Application start date
              <input
                name="applicationStartDate"
                type="date"
                value={form.applicationStartDate}
                onChange={handleChange}
              />
            </label>
            <label>
              Application end date
              <input
                name="applicationEndDate"
                type="date"
                value={form.applicationEndDate}
                onChange={handleChange}
              />
            </label>
            <label>
              Status
              <select
                name="status"
                value={form.status}
                onChange={handleChange}
              >
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </label>
          </div>
          <section
            className="scheme-management__questions"
            aria-labelledby="scheme-questions-heading"
          >
            <h4 id="scheme-questions-heading">
              Custom eligibility questions (exactly five)
            </h4>
            <p>
              Set the score and eligibility condition for each answer. The
              custom questions are scored together against the threshold.
            </p>
            {form.eligibilityQuestions.map((question, questionIndex) => (
              <fieldset
                className="scheme-management__question"
                key={questionIndex}
              >
                <legend>Question {questionIndex + 1}</legend>
                <div className="scheme-management__question-header">
                  <label>
                    Question text
                    <input
                      value={question.questionText}
                      onChange={(event) =>
                        updateQuestion(questionIndex, {
                          questionText: event.target.value,
                        })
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
                        handleQuestionTypeChange(
                          questionIndex,
                          event.target.value
                        )
                      }
                    >
                      <option value="YES_NO">Yes / No</option>
                      <option value="MULTIPLE_CHOICE">Multiple choice</option>
                    </select>
                  </label>
                  <label className="scheme-management__checkbox">
                    <input
                      type="checkbox"
                      checked={question.required}
                      onChange={(event) =>
                        updateQuestion(questionIndex, {
                          required: event.target.checked,
                        })
                      }
                    />
                    Required for eligibility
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
                      ) : (
                        <>
                          <label>
                            Answer value
                            <input
                              value={option.value}
                              onChange={(event) =>
                                updateAnswerOption(
                                  questionIndex,
                                  optionIndex,
                                  "value",
                                  event.target.value
                                )
                              }
                              maxLength="100"
                              required
                            />
                          </label>
                          <label>
                            Answer label
                            <input
                              value={option.label}
                              onChange={(event) =>
                                updateAnswerOption(
                                  questionIndex,
                                  optionIndex,
                                  "label",
                                  event.target.value
                                )
                              }
                              maxLength="200"
                              required
                            />
                          </label>
                        </>
                      )}
                      <label>
                        Points
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={option.points}
                          onChange={(event) =>
                            updateAnswerOption(
                              questionIndex,
                              optionIndex,
                              "points",
                              event.target.value
                            )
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
                        Meets eligibility condition
                      </label>
                      {question.questionType === "MULTIPLE_CHOICE" && (
                        <button
                          className="scheme-management__button scheme-management__button--danger"
                          type="button"
                          onClick={() =>
                            removeAnswerOption(questionIndex, optionIndex)
                          }
                          disabled={question.answerOptions.length <= 2}
                        >
                          Remove option
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {question.questionType === "MULTIPLE_CHOICE" && (
                  <button
                    className="scheme-management__button scheme-management__button--secondary"
                    type="button"
                    onClick={() => addAnswerOption(questionIndex)}
                  >
                    Add answer option
                  </button>
                )}
              </fieldset>
            ))}
          </section>
          <div className="scheme-management__form-actions">
            <button
              className="scheme-management__button scheme-management__button--primary"
              type="submit"
              disabled={saving}
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Save changes"
                  : "Create scheme"}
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
              <th scope="col">Budget</th>
              <th scope="col">Application period</th>
              <th scope="col">Status</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="scheme-management__table-message" colSpan="8">
                  Loading schemes...
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td className="scheme-management__table-message" colSpan="8">
                  Schemes could not be loaded.
                </td>
              </tr>
            ) : visibleSchemes.length === 0 ? (
              <tr>
                <td className="scheme-management__table-message" colSpan="8">
                  {isBeneficiary
                    ? "No available schemes found."
                    : "No schemes found matching criteria."}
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
                    {scheme.budget == null ? "—" : `₹${scheme.budget}`}
                  </td>
                  <td>
                    {displayValue(scheme.applicationStartDate)} –{" "}
                    {displayValue(scheme.applicationEndDate)}
                  </td>
                  <td>
                    <span
                      className={`scheme-management__status scheme-management__status--${statusTone(
                        scheme.status
                      )}`}
                    >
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
                        Details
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
                            {deletingId === scheme.id
                              ? "Deleting..."
                              : "Delete"}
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
            <h3 id="scheme-details-heading" style={{ margin: 0 }}>Scheme details</h3>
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
            <p
              className="scheme-management__notice scheme-management__notice--error"
              role="alert"
            >
              {detailsError}
            </p>
          )}
          {selectedScheme && (
            <dl className="scheme-management__details-grid">
              <div>
                <dt>Scheme name</dt>
                <dd>{displayValue(selectedScheme.schemeName)}</dd>
              </div>
              <div>
                <dt>Category</dt>
                <dd>{displayValue(selectedScheme.schemeCategory)}</dd>
              </div>
              <div>
                <dt>Department</dt>
                <dd>{displayValue(selectedScheme.department)}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  <span
                    className={`scheme-management__status scheme-management__status--${statusTone(
                      selectedScheme.status
                    )}`}
                  >
                    {displayValue(selectedScheme.status)}
                  </span>
                </dd>
              </div>
              <div className="scheme-management__detail-wide">
                <dt>Description</dt>
                <dd>{displayValue(selectedScheme.description)}</dd>
              </div>
              <div>
                <dt>Scheme budget</dt>
                <dd>
                  {selectedScheme.budget == null
                    ? "—"
                    : `₹${selectedScheme.budget}`}
                </dd>
              </div>
              <div>
                <dt>Grant range</dt>
                <dd>
                  {selectedScheme.minimumGrantAmount != null || selectedScheme.maximumGrantAmount != null
                    ? `₹${selectedScheme.minimumGrantAmount ?? 0} – ₹${selectedScheme.maximumGrantAmount ?? "—"}`
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>Age requirement</dt>
                <dd>
                  {selectedScheme.minimumAge != null && selectedScheme.maximumAge != null
                    ? `${selectedScheme.minimumAge} to ${selectedScheme.maximumAge} years`
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>Maximum annual income</dt>
                <dd>
                  {selectedScheme.maximumAnnualIncome == null
                    ? "—"
                    : `₹${selectedScheme.maximumAnnualIncome}`}
                </dd>
              </div>
              <div>
                <dt>Eligibility threshold</dt>
                <dd>
                  {selectedScheme.eligibilityThreshold == null
                    ? "—"
                    : `${selectedScheme.eligibilityThreshold}%`}
                </dd>
              </div>
              <div>
                <dt>Eligible beneficiary categories</dt>
                <dd>
                  {(selectedScheme.eligibleCategories || []).join(", ") || "—"}
                </dd>
              </div>
              <div className="scheme-management__detail-wide">
                <dt>Required documents</dt>
                <dd>
                  {(selectedScheme.requiredDocuments || []).length > 0 ? (
                    <ul style={{ margin: 0, paddingLeft: "20px" }}>
                      {selectedScheme.requiredDocuments.map((doc, idx) => (
                        <li key={idx}>{doc}</li>
                      ))}
                    </ul>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt>Application start date</dt>
                <dd>{displayValue(selectedScheme.applicationStartDate)}</dd>
              </div>
              <div>
                <dt>Application end date</dt>
                <dd>{displayValue(selectedScheme.applicationEndDate)}</dd>
              </div>
              <div className="scheme-management__detail-wide">
                <dt>Custom eligibility questions</dt>
                <dd>
                  <ol className="scheme-management__criteria-list">
                    {(selectedScheme.eligibilityQuestions || []).map(
                      (question) => (
                        <li key={question.id}>
                          <strong>{question.questionText}</strong>{" "}
                          ({question.required ? "required" : "optional"})
                          <ul>
                            {(question.answerOptions || []).map((option) => (
                              <li key={option.value}>
                                {option.label}: {option.points} points
                                {option.meetsEligibilityCondition
                                  ? " — meets eligibility condition"
                                  : ""}
                              </li>
                            ))}
                          </ul>
                        </li>
                      )
                    )}
                  </ol>
                </dd>
              </div>
            </dl>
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
                        <th>Eligibility Score</th>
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
                            {app.eligibilityEvaluation?.scorePercentage != null
                              ? `${app.eligibilityEvaluation.scorePercentage}% (${app.eligibilityEvaluation.qualified ? "Passed" : "Failed"})`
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
