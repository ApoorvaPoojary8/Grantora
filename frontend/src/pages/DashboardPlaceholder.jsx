import { useCallback, useEffect, useState } from "react";
import { Construction } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getDisbursementEligibleApplications } from "../services/grantApplicationService";
import { formatINR, translateEnum } from "../i18n/helpers";
import "../styles/DashboardHome.css";

function DashboardPlaceholder({ section, titleKey, title }) {
  const { t, i18n } = useTranslation();
  const isDisbursement =
    section === "disbursement" || title === "Grant Disbursement";
  const [applications, setApplications] = useState([]);
  const [page, setPage] = useState(0);
  const [pageInfo, setPageInfo] = useState({ totalPages: 0 });
  const [loading, setLoading] = useState(isDisbursement);
  const [error, setError] = useState("");

  const loadEligibleApplications = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getDisbursementEligibleApplications({
        page,
        size: 20,
      });
      setApplications(response.data.content);
      setPageInfo({ totalPages: response.data.totalPages });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.response?.data?.error ||
          t("disbursement.loadError")
      );
    } finally {
      setLoading(false);
    }
  }, [page, t]);

  useEffect(() => {
    if (isDisbursement) loadEligibleApplications();
  }, [isDisbursement, loadEligibleApplications]);

  if (isDisbursement) {
    return (
      <section className="dashboard-placeholder" aria-labelledby="disbursement-heading">
        <div>
          <h2 id="disbursement-heading">{t("disbursement.title")}</h2>
          <p>{t("disbursement.subtitle")}</p>
        </div>
        <button type="button" onClick={loadEligibleApplications} disabled={loading}>
          {loading ? t("common.refreshing") : t("common.refresh")}
        </button>
        {error && (
          <p role="alert">
            {error}{" "}
            <button type="button" onClick={loadEligibleApplications} disabled={loading}>
              {t("common.tryAgain")}
            </button>
          </p>
        )}
        {loading ? (
          <p>{t("disbursement.loading")}</p>
        ) : applications.length === 0 ? (
          <p>{t("disbursement.empty")}</p>
        ) : (
          <>
            <div className="grant-applications__table-wrap">
              <table className="grant-applications__table">
                <thead>
                  <tr>
                    <th>{t("disbursement.colApplication")}</th>
                    <th>{t("disbursement.colBeneficiary")}</th>
                    <th>{t("disbursement.colScheme")}</th>
                    <th>{t("disbursement.colApprovedAmount")}</th>
                    <th>{t("disbursement.colEligibility")}</th>
                    <th>{t("disbursement.colFinalRemarks")}</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.map((application) => {
                    const approval = [...(application.statusHistory || [])]
                      .reverse()
                      .find((item) => item.toStatus === "APPROVED");
                    return (
                      <tr key={application.id}>
                        <td>#{application.id}</td>
                        <td>{application.beneficiaryName}</td>
                        <td>{application.schemeName}</td>
                        <td>{formatINR(application.requestedAmount, i18n.language)}</td>
                        <td>
                          {application.eligibilityEvaluation?.eligibilityStatus
                            ? translateEnum(
                                t,
                                "eligibilityStatus",
                                application.eligibilityEvaluation.eligibilityStatus
                              )
                            : "—"}{" "}
                          · {application.eligibilityEvaluation?.scoreOutOf100 ?? "—"}%
                        </td>
                        <td>{approval?.remarks || "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {pageInfo.totalPages > 1 && (
              <nav aria-label={t("disbursement.paginationLabel")}>
                <button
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
                  type="button"
                  onClick={() =>
                    setPage((current) =>
                      Math.min(pageInfo.totalPages - 1, current + 1)
                    )
                  }
                  disabled={page + 1 >= pageInfo.totalPages || loading}
                >
                  {t("common.next")}
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    );
  }

  const resolvedTitle = titleKey ? t(titleKey, { defaultValue: title }) : title;

  return (
    <section className="dashboard-placeholder">
      <span className="dashboard-placeholder__icon" aria-hidden="true">
        <Construction size={24} />
      </span>
      <div>
        <h2>{resolvedTitle}</h2>
        <p>{t("placeholder.unavailable")}</p>
      </div>
    </section>
  );
}

export default DashboardPlaceholder;
