import { useEffect, useState } from "react";
import { Bell, ChevronLeft, Menu, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
} from "react-router-dom";
import GrantoraLogo from "./ui/GrantoraLogo";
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
      .then(({ data }) => setNotificationData(data || { unreadCount: 0, items: [] }))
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
            <GrantoraLogo
              size={34}
              theme="dark"
              showWordmark={!sidebarCollapsed || mobileSidebarOpen}
            />
          </Link>
          <button
            className="dashboard-sidebar__mobile-close"
            type="button"
            aria-label={t("nav.closeMenu")}
            onClick={closeMobileSidebar}
          >
            <X size={19} />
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
                <Icon size={18} strokeWidth={1.85} aria-hidden="true" />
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
              <Menu size={20} />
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
                size={17}
                className={sidebarCollapsed ? "is-reversed" : ""}
              />
            </button>
            <div className="dashboard-topbar__title-block">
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
                <Bell size={18} />
                {notificationData.unreadCount > 0 && (
                  <span className="notification-count">{notificationData.unreadCount}</span>
                )}
              </button>
              {notificationsOpen && (
                <div
                  className="dashboard-notifications__panel"
                  role="status"
                >
                  <div className="dashboard-notifications__head">
                    <strong>{t("nav.notificationsTitle")}</strong>
                    {notificationData.unreadCount > 0 && (
                      <span className="notification-pill">{notificationData.unreadCount} new</span>
                    )}
                  </div>
                  <div className="dashboard-notifications__list">
                    {(notificationData.items || []).slice(0, 5).map((item) => (
                      <button
                        className={`notification-item${!item.readAt ? " notification-item--unread" : ""}`}
                        key={item.id}
                        type="button"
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
                        <span>{item.message}</span>
                        {!item.readAt && <small>{t("common.new")}</small>}
                      </button>
                    ))}
                    {(!notificationData.items || notificationData.items.length === 0) && (
                      <p className="dashboard-notifications__empty">{t("nav.noNotifications")}</p>
                    )}
                  </div>
                  {notificationPath && (
                    <Link
                      className="dashboard-notifications__footer-link"
                      to={notificationPath}
                      onClick={() => setNotificationsOpen(false)}
                    >
                      {t("nav.openNotifications")}
                    </Link>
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
