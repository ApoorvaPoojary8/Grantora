import { ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, Outlet } from "react-router-dom";
import GrantoraLogo from "./ui/GrantoraLogo";
import PublicNavbar from "./PublicNavbar";
import "../styles/PublicLanding.css";

function PublicSiteLayout() {
  const { t } = useTranslation();

  return (
    <div className="public-site">
      <PublicNavbar />
      <Outlet />
      <footer className="public-footer" id="contact">
        <div className="public-container public-footer__main">
          <div className="public-footer__brand">
            <Link className="public-brand public-brand--footer" to="/">
              <GrantoraLogo size={34} theme="dark" />
            </Link>
            <p>{t("public.footer.tagline")}</p>
          </div>

          <div className="public-footer__column">
            <h2>{t("public.footer.exploreHeading")}</h2>
            <Link to="/#home">{t("public.nav.home")}</Link>
            <Link to="/#features">{t("public.footer.features")}</Link>
            <Link to="/#how-it-works">{t("public.footer.howItWorks")}</Link>
            <Link to="/schemes">{t("public.footer.exploreSchemes")}</Link>
          </div>

          <div className="public-footer__column">
            <h2>{t("public.footer.accountHeading")}</h2>
            <Link to="/#about">{t("public.footer.aboutGrantora")}</Link>
            <Link to="/#faq">{t("public.footer.faqs")}</Link>
            <Link to="/login">{t("public.footer.login")}</Link>
            <Link to="/register">{t("public.footer.register")}</Link>
          </div>

          <div className="public-footer__column public-footer__trust">
            <h2>{t("public.footer.trustHeading")}</h2>
            <p className="public-footer__note">{t("public.footer.trustCopy")}</p>
            <span className="public-footer__trust-badge">
              <ShieldCheck size={14} aria-hidden="true" />
              Grantora Platform
            </span>
          </div>
        </div>

        <div className="public-container public-footer__bottom">
          <span>{t("public.footer.copyright", { year: new Date().getFullYear() })}</span>
          <div>
            <Link to="/privacy">{t("public.footer.privacyPolicy")}</Link>
            <Link to="/terms">{t("public.footer.terms")}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default PublicSiteLayout;
