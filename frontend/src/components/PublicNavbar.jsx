import { useState } from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import LanguageSwitcher from "./LanguageSwitcher";
import "../styles/PublicLanding.css";

function PublicNavbar() {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="public-header">
      <nav className="public-navbar" aria-label={t("public.nav.mainAria")}>
        <Link className="public-brand" to="/" onClick={closeMenu}>
          <span className="public-brand__mark" aria-hidden="true">
            G
          </span>
          <span>{t("common.brandName")}</span>
        </Link>

        <button
          className="public-navbar__toggle"
          type="button"
          aria-label={menuOpen ? t("public.nav.closeMenu") : t("public.nav.openMenu")}
          aria-expanded={menuOpen}
          aria-controls="public-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>

        <div
          className={`public-navbar__content${menuOpen ? " public-navbar__content--open" : ""}`}
          id="public-navigation"
        >
          <div className="public-navbar__links">
            <Link to="/#home" onClick={closeMenu}>{t("public.nav.home")}</Link>
            <Link to="/#schemes" onClick={closeMenu}>{t("public.nav.exploreSchemes")}</Link>
            <Link to="/#about" onClick={closeMenu}>{t("public.nav.about")}</Link>
            <Link to="/#how-it-works" onClick={closeMenu}>{t("public.nav.howItWorks")}</Link>
            <Link to="/#contact" onClick={closeMenu}>{t("public.nav.contact")}</Link>
          </div>
          <div className="public-navbar__actions">
            <LanguageSwitcher variant="compact" />
            <Link className="public-button public-button--quiet" to="/login" onClick={closeMenu}>
              {t("public.nav.login")}
            </Link>
            <Link className="public-button public-button--primary public-button--small" to="/register" onClick={closeMenu}>
              {t("public.nav.getStarted")} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </nav>
    </header>
  );
}

export default PublicNavbar;
