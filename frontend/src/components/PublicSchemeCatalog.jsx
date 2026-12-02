import { useEffect, useState } from "react";
import { ArrowRight, BadgeCheck, CircleDollarSign, Eye, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { getActiveLocale } from "../i18n/helpers";
import { getSchemes } from "../services/schemeService";

function PublicSchemeCatalog({ limit }) {
  const { t, i18n } = useTranslation();
  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get("schemeId");
  const locale = getActiveLocale(i18n.language);

  const loadSchemes = async () => {
    setLoading(true);
    setErrorStatus(null);
    try {
      const response = await getSchemes();
      setSchemes(
        (Array.isArray(response.data) ? response.data : []).filter(
          (scheme) => scheme.status === "ACTIVE"
        )
      );
    } catch (error) {
      setErrorStatus(error.response?.status || "network");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSchemes();
  }, []);

  const visibleSchemes = limit ? schemes.slice(0, limit) : schemes;

  if (loading) {
    return (
      <div className="public-schemes__state" role="status">
        {t("public.catalog.loading")}
      </div>
    );
  }

  if (errorStatus) {
    const needsSignIn = errorStatus === 401 || errorStatus === 403;
    return (
      <div className="public-schemes__state public-schemes__state--error" role="status">
        <p>
          {needsSignIn
            ? t("public.catalog.signInRequired")
            : t("public.catalog.unavailable")}
        </p>
        <div className="public-schemes__state-actions">
          {needsSignIn && (
            <Link className="public-button public-button--primary public-button--small" to="/login">
              {t("public.catalog.loginToContinue")}
            </Link>
          )}
          <button
            className="public-button public-button--outline public-button--small"
            type="button"
            onClick={loadSchemes}
          >
            <RefreshCw size={15} aria-hidden="true" /> {t("common.tryAgain")}
          </button>
        </div>
      </div>
    );
  }

  if (visibleSchemes.length === 0) {
    return (
      <div className="public-schemes__state">
        <p>{t("public.catalog.emptyTitle")}</p>
        <span>{t("public.catalog.emptySubtitle")}</span>
      </div>
    );
  }

  return (
    <div className="public-schemes">
      <div className="public-schemes__grid">
        {visibleSchemes.map((scheme) => {
          const isSelected = String(scheme.id) === selectedId;
          return (
            <article className="public-scheme-card" key={scheme.id}>
              <div className="public-scheme-card__topline">
                <span className="public-scheme-card__icon">
                  <BadgeCheck size={20} aria-hidden="true" />
                </span>
                <span className="public-scheme-card__status">
                  {t("public.catalog.activeBadge")}
                </span>
              </div>
              <h3>{scheme.schemeName}</h3>
              <p>{scheme.description || t("public.catalog.defaultDesc")}</p>
              <div className="public-scheme-card__amount">
                <CircleDollarSign size={17} aria-hidden="true" />
                <span>
                  {scheme.maximumGrantAmount == null
                    ? t("public.catalog.amountNotSpecified")
                    : t("public.catalog.upToAmount", {
                        amount: Number(scheme.maximumGrantAmount).toLocaleString(locale),
                      })}
                </span>
              </div>
              <button
                className="public-scheme-card__view"
                type="button"
                aria-expanded={isSelected}
                onClick={() => {
                  const nextParams = new URLSearchParams(searchParams);
                  if (isSelected) {
                    nextParams.delete("schemeId");
                  } else {
                    nextParams.set("schemeId", String(scheme.id));
                  }
                  setSearchParams(nextParams, { replace: true });
                }}
              >
                <Eye size={16} aria-hidden="true" />
                {isSelected ? t("public.catalog.hideDetails") : t("public.catalog.viewScheme")}
                <ArrowRight
                  className={isSelected ? "is-rotated" : ""}
                  size={15}
                  aria-hidden="true"
                />
              </button>
              {isSelected && (
                <div className="public-scheme-card__details">
                  <h4>{t("public.catalog.eligibilityOverview")}</h4>
                  <p>
                    {t("public.catalog.ageRange", {
                      min: scheme.minimumAge ?? t("common.notSpecified"),
                      max: scheme.maximumAge ?? t("common.notSpecified"),
                    })}
                  </p>
                  <p>
                    {t("public.catalog.maxAnnualIncome", {
                      value:
                        scheme.maximumAnnualIncome == null
                          ? t("common.notSpecified")
                          : `₹${Number(scheme.maximumAnnualIncome).toLocaleString(locale)}`,
                    })}
                  </p>
                  <p>
                    {t("public.catalog.eligibleCategories", {
                      value:
                        (scheme.eligibleCategories || []).join(", ") ||
                        t("common.notSpecified"),
                    })}
                  </p>
                  <Link to="/login">{t("public.catalog.signInToApply")}</Link>
                </div>
              )}
            </article>
          );
        })}
      </div>
      {limit && schemes.length > limit && (
        <div className="public-schemes__all">
          <Link className="public-button public-button--outline" to="/schemes">
            {t("public.schemesSection.exploreAll")} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}

export default PublicSchemeCatalog;
