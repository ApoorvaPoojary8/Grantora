import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../components/LanguageSwitcher";
import LogoutButton from "../components/LogoutButton";
import GrantApplicationManagement from "./GrantApplicationManagement";
import SchemeManagement from "./SchemeManagement";
import "../styles/Dashboard.css";

function OfficerDashboard() {
  const { t } = useTranslation();

  return (
    <div className="officer-dashboard">
      <header className="dashboard-header">
        <h1>{t("dashboardHome.officerDashboardTitle")}</h1>
        <div className="dashboard-header__actions">
          <LanguageSwitcher variant="dark" />
          <LogoutButton />
        </div>
      </header>
      <main className="dashboard-main">
        <SchemeManagement />
        <GrantApplicationManagement />
      </main>
    </div>
  );
}

export default OfficerDashboard;
