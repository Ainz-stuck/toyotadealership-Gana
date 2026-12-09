import NavigationIcon from "@/components/layout/NavigationIcon";
import { DEPARTMENTS, type Department } from "@/lib/config/roles";

export default function Topbar({
  pageTitle,
  sidebarOpen,
  pendingNotifications,
  theme,
  profileInitials,
  profileName,
  userRole,
  userDepartment,
  onSwitchDemoDepartment,
  onToggleSidebar,
  onNotify,
  onToggleTheme,
  onLogout,
}: {
  pageTitle: string;
  sidebarOpen: boolean;
  pendingNotifications: number;
  theme: "light" | "dark";
  profileInitials: string;
  profileName: string;
  userRole: string;
  userDepartment: Department;
  onSwitchDemoDepartment?: (department: Department) => void;
  onToggleSidebar: () => void;
  onNotify: () => void;
  onToggleTheme: () => void;
  onLogout: () => void;
}) {
  return (
    <header className="topbar">
      <button
        className="mobile-menu"
        aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={sidebarOpen}
        aria-controls="primary-navigation"
        onClick={onToggleSidebar}
      >
        <span />
        <span />
        <span />
      </button>
      <div className="breadcrumbs">
        <span>Toyota Dealership Management System</span>
        <span className="crumb-slash">/</span>
        <strong>{pageTitle}</strong>
      </div>
      <div className="topbar-actions">
        {onSwitchDemoDepartment && (
          <select
            className="filter-select demo-role-select"
            aria-label="Demo department role"
            value={userDepartment}
            onChange={(event) =>
              onSwitchDemoDepartment(event.target.value as Department)
            }
          >
            {DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                Role: {dept}
              </option>
            ))}
          </select>
        )}
        <button
          className="notification-button"
          aria-label={`Notifications, ${pendingNotifications} pending request${pendingNotifications === 1 ? "" : "s"}`}
          onClick={onNotify}
        >
          <NavigationIcon name="bell" />
          {pendingNotifications > 0 && <span />}
        </button>
        <button
          className="theme-toggle"
          type="button"
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          onClick={onToggleTheme}
        >
          <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
          <span className="theme-toggle-label">
            {theme === "dark" ? "Light" : "Dark"}
          </span>
        </button>
        <div className="top-profile">
          <span className="top-profile-avatar">{profileInitials}</span>
          <span className="top-profile-info">
            <strong>{profileName}</strong>
            <small>
              {userRole && userRole !== userDepartment
                ? `${userRole} · ${userDepartment}`
                : userDepartment}
            </small>
          </span>
        </div>
        <button className="logout-button" type="button" onClick={onLogout}>
          <span aria-hidden="true">↪</span>
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
}
