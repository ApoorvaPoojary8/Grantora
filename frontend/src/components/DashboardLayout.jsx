import { useEffect, useState } from "react";
import { Bell, ChevronLeft, Menu, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
} from "react-router-dom";
import LanguageSwitcher from "./LanguageSwitcher";
import LogoutButton from "./LogoutButton";
import {
  dashboardNavigation,
  roleLabels,
} from "./dashboardNavigation";
import { translateRole } from "../i18n/helpers";
import "../styles/DashboardLayout.css";
import api from "../services/api";

function DashboardLayout({ role }) {
  const { t } = useTranslation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationData, setNotificationData] = useState({ unreadCount: 0, items: [] });

  useEffect(() => {
    api
      .get("/workflow/notifications")
      .then(({ data }) => setNotificationData(data))
      .catch(() => {});
  }, []);

  const location = useLocation();
  const navigation = dashboardNavigation[role] || [];
  const currentPage = navigation.find(
    (item) => item.path === location.pathname
  );
  const translatedRole = translateRole(t, role) || roleLabels[role];
  const title = currentPage
    ? t(currentPage.labelKey, { defaultValue: currentPage.label })
    : t("nav.dashboard");
  const fullName = localStorage.getItem("fullName") || translatedRole;
  const email = localStorage.getItem("email") || "";
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
  const notificationPath = navigation.find(
    (item) => item.key === "notifications"
  )?.path;

  const closeMobileSidebar = () => setMobileSidebarOpen(false);

  return (
    <div
      className={`dashboard-shell${sidebarCollapsed ? " dashboard-shell--collapsed" : ""}`}
    >
      {mobileSidebarOpen && (
        <button
          className="dashboard-shell__scrim"
          type="button"
          aria-label={t("nav.closeMenu")}
          onClick={closeMobileSidebar}
        />
      )}

      <aside
        className={`dashboard-sidebar${mobileSidebarOpen ? " dashboard-sidebar--open" : ""}`}
        aria-label={t("nav.navigationAria", { role: translatedRole })}
      >
        <div className="dashboard-sidebar__brand-row">
          <Link
            className="dashboard-sidebar__brand"
            to={navigation[0]?.path || "/"}
            onClick={closeMobileSidebar}
            aria-label={t("nav.dashboardAria")}
          >
            <span className="dashboard-sidebar__brand-mark">G</span>
            <span className="dashboard-sidebar__brand-name">{t("common.brandName")}</span>
          </Link>
          <button
            className="dashboard-sidebar__mobile-close"
            type="button"
            aria-label={t("nav.closeMenu")}
            onClick={closeMobileSidebar}
          >
            <X size={20} />
          </button>
        </div>

        <div className="dashboard-sidebar__section-label">{t("nav.workspace")}</div>
        <nav className="dashboard-sidebar__nav">
          {navigation.map(({ key, labelKey, label, path, icon: Icon }) => {
            const itemLabel = t(labelKey, { defaultValue: label });
            return (
              <NavLink
                key={key || path}
                to={path}
                end
                title={sidebarCollapsed ? itemLabel : undefined}
                className={({ isActive }) =>
                  `dashboard-sidebar__link${isActive ? " dashboard-sidebar__link--active" : ""}`
                }
                onClick={closeMobileSidebar}
              >
                <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
                <span className="dashboard-sidebar__link-label">{itemLabel}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="dashboard-sidebar__footer">
          <div className="dashboard-sidebar__user">
            <span className="dashboard-sidebar__avatar" aria-hidden="true">
              {initials || "G"}
            </span>
            <span className="dashboard-sidebar__user-copy">
              <strong>{fullName}</strong>
              <span>{translatedRole}</span>
            </span>
          </div>
          <LogoutButton className="dashboard-sidebar__logout" />
        </div>
      </aside>

      <div className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="dashboard-topbar__heading">
            <button
              className="dashboard-topbar__menu"
              type="button"
              aria-label={
                mobileSidebarOpen ? t("nav.closeMenu") : t("nav.openMenu")
              }
              aria-expanded={mobileSidebarOpen}
              onClick={() => {
                setMobileSidebarOpen((open) => !open);
                setNotificationsOpen(false);
              }}
            >
              <Menu size={21} />
            </button>
            <button
              className="dashboard-topbar__collapse"
              type="button"
              aria-label={
                sidebarCollapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")
              }
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            >
              <ChevronLeft
                size={18}
                className={sidebarCollapsed ? "is-reversed" : ""}
              />
            </button>
            <div>
              <span className="dashboard-topbar__eyebrow">
                {translatedRole}
              </span>
              <h1>{title}</h1>
            </div>
          </div>

          <div className="dashboard-topbar__actions">
            <LanguageSwitcher variant="compact" />

            <div className="dashboard-notifications">
              <button
                className="dashboard-notifications__button"
                type="button"
                aria-label={t("nav.notificationsTitle")}
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((open) => !open)}
              >
                <Bell size={19} />
                {notificationData.unreadCount > 0 && (
                  <span className="notification-count">{notificationData.unreadCount}</span>
                )}
              </button>
              {notificationsOpen && (
                <div
                  className="dashboard-notifications__panel"
                  role="status"
                >
                  <strong>{t("nav.notificationsTitle")}</strong>
                  {notificationData.items.slice(0, 5).map((item) => (
                    <button
                      className="notification-item"
                      key={item.id}
                      onClick={() =>
                        api
                          .post(`/workflow/notifications/${item.id}/read`)
                          .then(() =>
                            api
                              .get("/workflow/notifications")
                              .then(({ data }) => setNotificationData(data))
                          )
                      }
                    >
                      {item.message}
                      {!item.readAt && <small> • {t("common.new")}</small>}
                    </button>
                  ))}
                  {notificationData.items.length === 0 && (
                    <p>{t("nav.noNotifications")}</p>
                  )}
                  {notificationPath ? (
                    <>
                      <p>{t("nav.viewUpdates")}</p>
                      <Link
                        to={notificationPath}
                        onClick={() => setNotificationsOpen(false)}
                      >
                        {t("nav.openNotifications")}
                      </Link>
                    </>
                  ) : (
                    <p>{t("nav.allCaughtUp")}</p>
                  )}
                </div>
              )}
            </div>

            <div className="dashboard-topbar__profile">
              <span
                className="dashboard-topbar__avatar"
                aria-hidden="true"
              >
                {initials || "G"}
              </span>
              <span className="dashboard-topbar__profile-copy">
                <strong>{fullName}</strong>
                <span>{email || translatedRole}</span>
              </span>
            </div>
          </div>
        </header>

        <main className="dashboard-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
