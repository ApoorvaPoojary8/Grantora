import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, Outlet } from "react-router-dom";
import PublicNavbar from "./PublicNavbar";
import "../styles/PublicLanding.css";

function PublicSiteLayout() {
  const { t } = useTranslation();

  return (
    <div className="public-site">
      <PublicNavbar />
      <Outlet />
      <footer className="public-footer" id="contact">
        <div className="public-footer__main">
          <div className="public-footer__brand">
            <Link className="public-brand" to="/">
              <span className="public-brand__mark" aria-hidden="true">G</span>
              <span>{t("common.brandName")}</span>
            </Link>
            <p>{t("public.footer.tagline")}</p>
          </div>
          <div className="public-footer__column">
            <h2>{t("public.footer.exploreHeading")}</h2>
            <Link to="/#about">{t("public.footer.aboutGrantora")}</Link>
            <Link to="/#how-it-works">{t("public.footer.howItWorks")}</Link>
            <Link to="/schemes">{t("public.footer.exploreSchemes")}</Link>
          </div>
          <div className="public-footer__column">
            <h2>{t("public.footer.accountHeading")}</h2>
            <Link to="/login">{t("public.footer.login")}</Link>
            <Link to="/register">{t("public.footer.register")}</Link>
          </div>
          <div className="public-footer__column public-footer__trust">
            <span className="public-footer__trust-icon">
              <ShieldCheck size={19} aria-hidden="true" />
            </span>
            <h2>{t("public.footer.trustHeading")}</h2>
            <p>{t("public.footer.trustCopy")}</p>
          </div>
        </div>
        <div className="public-footer__bottom">
          <span>{t("public.footer.copyright", { year: new Date().getFullYear() })}</span>
          <div>
            <Link to="/privacy">{t("public.footer.privacyPolicy")}</Link>
            <Link to="/terms">{t("public.footer.terms")}</Link>
            <Link to="/#contact">
              {t("public.footer.contact")} <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default PublicSiteLayout;
