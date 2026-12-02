import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import api from "../services/api";

export default function WorkflowSettings() {
  const { t } = useTranslation();
  const [form, setForm] = useState({ fieldDays: 5, districtDays: 5, stateDays: 5, scanMinutes: 60 });
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState("");

  useEffect(() => {
    api
      .get("/workflow/deadlines")
      .then(({ data }) => setForm(data))
      .catch(() => {
        setStatus("loadError");
        setStatusType("error");
      });
  }, []);

  const change = (e) =>
    setForm({ ...form, [e.target.name]: Number(e.target.value) });

  const save = async (e) => {
    e.preventDefault();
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
      <h2>{t("workflowSettings.title")}</h2>
      <p>{t("workflowSettings.description")}</p>
      <form onSubmit={save}>
        {[
          ["fieldDays", t("workflowSettings.fieldDays")],
          ["districtDays", t("workflowSettings.districtDays")],
          ["stateDays", t("workflowSettings.stateDays")],
          ["scanMinutes", t("workflowSettings.scanMinutes")],
        ].map(([name, label]) => (
          <label key={name}>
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
          </label>
        ))}
        <button type="submit">{t("workflowSettings.saveButton")}</button>
      </form>
      {renderedStatus && <p role="status">{renderedStatus}</p>}
    </section>
  );
}
