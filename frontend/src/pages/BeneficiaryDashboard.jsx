import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../components/LanguageSwitcher";
import LogoutButton from "../components/LogoutButton";
import BeneficiaryManagement from "./BeneficiaryManagement";
import GrantApplicationManagement from "./GrantApplicationManagement";
import SchemeManagement from "./SchemeManagement";
import "../styles/Dashboard.css";

function BeneficiaryDashboard() {
  const { t } = useTranslation();

  return (
    <div>
      <header className="dashboard-header">
        <h1>{t("dashboardHome.beneficiaryDashboardTitle")}</h1>
        <div className="dashboard-header__actions">
          <LanguageSwitcher variant="dark" />
          <LogoutButton />
        </div>
      </header>

      <main className="dashboard-main">
        <h2>{t("dashboardHome.beneficiaryWelcomeTitle")}</h2>
        <p>{t("dashboardHome.beneficiaryWelcomeCopy")}</p>

        <BeneficiaryManagement />
        <SchemeManagement />
        <GrantApplicationManagement />
      </main>
    </div>
  );
}

export default BeneficiaryDashboard;
