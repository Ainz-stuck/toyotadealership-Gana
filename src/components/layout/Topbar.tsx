import NavigationIcon from "@/components/layout/NavigationIcon";

export default function Topbar({
  pageTitle,
  sidebarOpen,
  pendingNotifications,
  theme,
  profileInitials,
  profileName,
  userRole,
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
            <small>{userRole}</small>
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
