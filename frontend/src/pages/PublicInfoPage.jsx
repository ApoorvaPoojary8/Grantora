import { ArrowLeft, FileText } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import "../styles/PublicLanding.css";

function PublicInfoPage() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const isPrivacy = pathname === "/privacy";
  const title = isPrivacy
    ? t("public.infoPage.privacyTitle")
    : t("public.infoPage.termsTitle");

  return (
    <main className="public-info-page">
      <div className="public-container">
        <Link className="public-text-link" to="/">
          <ArrowLeft size={16} aria-hidden="true" /> {t("public.infoPage.back")}
        </Link>
        <section className="public-info-card">
          <span className="public-info-card__icon"><FileText size={23} /></span>
          <span className="public-eyebrow">{t("public.infoPage.eyebrow")}</span>
          <h1>{title}</h1>
          <p>{t("public.infoPage.unpublished", { title })}</p>
        </section>
      </div>
    </main>
  );
}

export default PublicInfoPage;
