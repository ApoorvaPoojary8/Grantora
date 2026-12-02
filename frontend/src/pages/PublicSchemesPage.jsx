import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import PublicSchemeCatalog from "../components/PublicSchemeCatalog";
import "../styles/PublicLanding.css";

function PublicSchemesPage() {
  const { t } = useTranslation();

  return (
    <main className="public-schemes-page">
      <section className="public-schemes-page__hero">
        <div className="public-container">
          <Link className="public-text-link" to="/#schemes">
            <ArrowLeft size={16} aria-hidden="true" /> {t("public.schemesPage.backHome")}
          </Link>
          <span className="public-eyebrow">{t("public.schemesPage.eyebrow")}</span>
          <h1>{t("public.schemesPage.title")}</h1>
          <p>{t("public.schemesPage.subtitle")}</p>
          <div className="public-schemes-page__note">
            <Search size={17} aria-hidden="true" />
            {t("public.schemesPage.note")}
          </div>
        </div>
      </section>
      <section className="public-section public-section--white">
        <div className="public-container">
          <PublicSchemeCatalog />
          <div className="public-schemes-page__footer">
            <span>{t("public.schemesPage.readyToApply")}</span>
            <Link className="public-button public-button--primary public-button--small" to="/login">
              {t("public.schemesPage.loginButton")} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

export default PublicSchemesPage;
