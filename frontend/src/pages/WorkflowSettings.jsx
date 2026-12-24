import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import api from "../services/api";
import {
  PageHeader,
  StateNotice,
  StatusBadge,
} from "../components/ui/DataWidgets";
import { formatLocalizedDateTime } from "../i18n/helpers";
import "../styles/DashboardHome.css";

export default function WorkflowSettings() {
  const { t, i18n } = useTranslation();
  const [form, setForm] = useState({
    fieldDays: 5,
    districtDays: 5,
    stateDays: 5,
    scanMinutes: 60,
  });
  const [escalations, setEscalations] = useState([]);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingEsc, setLoadingEsc] = useState(true);

  const loadData = useCallback(async () => {
    setLoadingEsc(true);
    try {
      const [deadlineRes, escRes] = await Promise.all([
        api.get("/workflow/deadlines"),
        api.get("/workflow/escalations").catch(() => ({ data: [] })),
      ]);
      if (deadlineRes.data) setForm(deadlineRes.data);
      setEscalations(Array.isArray(escRes.data) ? escRes.data : []);
    } catch {
      setStatus("loadError");
      setStatusType("error");
    } finally {
      setLoadingEsc(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const change = (e) =>
    setForm({ ...form, [e.target.name]: Number(e.target.value) });

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatus("");
    setStatusType("");
    try {
      const { data } = await api.put("/workflow/deadlines", form);
      setForm(data);
      setStatus("saveSuccess");
      setStatusType("success");
    } catch (error) {
      setStatus(error.response?.data?.message || "saveError");
      setStatusType(error.response?.data?.message ? "raw" : "error");
    } finally {
      setSaving(false);
    }
  };

  const resolveEscalation = async (id) => {
    try {
      await api.post(`/workflow/escalations/${id}/resolve`);
      loadData();
    } catch {
      setStatus("Unable to resolve escalation.");
      setStatusType("raw");
    }
  };

  const renderedStatus =
    statusType === "raw"
      ? status
      : status
        ? t(`workflowSettings.${status}`)
        : "";

  return (
    <section className="workflow-settings">
      <PageHeader
        eyebrow="Administration"
        title={t("workflowSettings.title")}
        subtitle={t("workflowSettings.description")}
        actions={
          <button type="button" className="ui-btn" onClick={loadData}>
            <RefreshCw size={15} aria-hidden="true" />
            {t("common.refresh")}
          </button>
        }
      />

      <form className="ui-panel" onSubmit={save}>
        <div className="ui-panel__header">
          <div>
            <h3>Verification Stage Deadlines</h3>
            <p>Configure SLA days per review stage and escalation scan frequency.</p>
          </div>
        </div>
        <div className="ui-panel__body" style={{ display: "grid", gap: "18px" }}>
          <div className="workflow-settings__grid">
            {[
              ["fieldDays", t("workflowSettings.fieldDays"), "1–365 days"],
              ["districtDays", t("workflowSettings.districtDays"), "1–365 days"],
              ["stateDays", t("workflowSettings.stateDays"), "1–365 days"],
              ["scanMinutes", t("workflowSettings.scanMinutes"), "1–1440 minutes"],
            ].map(([name, label, hint]) => (
              <label key={name} className="workflow-settings__field">
                {label}
                <input
                  type="number"
                  min="1"
                  max={name === "scanMinutes" ? "1440" : "365"}
                  required
                  name={name}
                  value={form[name]}
                  onChange={change}
                />
                <small>{hint}</small>
              </label>
            ))}
          </div>

          {renderedStatus && (
            <div
              role="status"
              className={statusType === "success" ? "success-message" : "error-message"}
              style={{ margin: 0 }}
            >
              {renderedStatus}
            </div>
          )}

          <div>
            <button type="submit" className="ui-btn ui-btn--primary" disabled={saving}>
              <Save size={15} aria-hidden="true" />
              {saving ? t("common.saving") : t("workflowSettings.saveButton")}
            </button>
          </div>
        </div>
      </form>

      <div className="ui-panel">
        <div className="ui-panel__header">
          <div>
            <h3>Workflow Escalations</h3>
            <p>Overdue verification items flagged automatically by the SLA monitor.</p>
          </div>
        </div>
        <div className="ui-panel__body">
          {loadingEsc ? (
            <StateNotice variant="loading" title="Loading escalations..." />
          ) : escalations.length === 0 ? (
            <StateNotice
              variant="empty"
              title="No active escalations"
              message="All review stages are currently within configured deadlines."
            />
          ) : (
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Application</th>
                    <th>Reason</th>
                    <th>Created</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {escalations.map((esc) => (
                    <tr key={esc.id}>
                      <td className="ui-table__num">#{esc.id}</td>
                      <td>#{esc.applicationId ?? esc.grantApplicationId ?? "—"}</td>
                      <td>{esc.reason || esc.message || "SLA threshold exceeded"}</td>
                      <td className="ui-table__num">
                        {formatLocalizedDateTime(esc.createdAt, i18n.language)}
                      </td>
                      <td>
                        <StatusBadge status={esc.resolvedAt ? "RESOLVED" : "ESCALATED"}>
                          {esc.resolvedAt ? "Resolved" : "Open"}
                        </StatusBadge>
                      </td>
                      <td>
                        {!esc.resolvedAt && (
                          <button
                            type="button"
                            className="ui-btn ui-btn--sm"
                            onClick={() => resolveEscalation(esc.id)}
                          >
                            Resolve
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
