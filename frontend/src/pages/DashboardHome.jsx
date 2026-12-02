import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  dashboardNavigation,
  roleLabels,
} from "../components/dashboardNavigation";
import { translateRole } from "../i18n/helpers";
import "../styles/DashboardHome.css";

function DashboardHome({ role }) {
  const { t } = useTranslation();
  const name = localStorage.getItem("fullName")?.trim().split(/\s+/)[0];
  const translatedRole = translateRole(t, role) || roleLabels[role];
  const items = (dashboardNavigation[role] || []).filter(
    (item) => item.key !== "dashboard"
  );

  return (
    <section className="dashboard-home">
      <div className="dashboard-home__welcome">
        <span className="dashboard-home__eyebrow">
          {t("dashboardHome.eyebrow", { role: translatedRole })}
        </span>
        <h2>
          {name
            ? t("dashboardHome.welcomeBackName", { name })
            : t("dashboardHome.welcomeBack")}
        </h2>
        <p>{t("dashboardHome.subtitle")}</p>
      </div>
      <div className="dashboard-home__grid">
        {items.map(({ key, labelKey, label, path, icon: Icon }) => {
          const translatedLabel = t(labelKey, { defaultValue: label });
          return (
            <Link className="dashboard-home__card" key={key || path} to={path}>
              <span className="dashboard-home__icon">
                <Icon size={21} strokeWidth={1.8} />
              </span>
              <span className="dashboard-home__card-copy">
                <strong>{translatedLabel}</strong>
                <span>{t("dashboardHome.openSection", { section: translatedLabel })}</span>
              </span>
              <ArrowRight
                className="dashboard-home__arrow"
                size={18}
                aria-hidden="true"
              />
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default DashboardHome;
