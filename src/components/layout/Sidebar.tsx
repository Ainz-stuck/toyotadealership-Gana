import NavigationIcon from "@/components/layout/NavigationIcon";
import { navigation } from "@/lib/config/dealership-pages";
import {
  canReadPage,
  defaultPageForDepartment,
  type Department,
} from "@/lib/config/roles";
import type { PageKey } from "@/types/dealership";

export default function Sidebar({
  activePage,
  department,
  open,
  onClose,
  onNavigate,
}: {
  activePage: PageKey;
  department: Department;
  open: boolean;
  onClose: () => void;
  onNavigate: (page: PageKey) => void;
}) {
  return (
    <>
      {open && (
        <button
          className="mobile-backdrop"
          aria-label="Close navigation"
          onClick={onClose}
        />
      )}
      <aside
        id="primary-navigation"
        className={`sidebar ${open ? "sidebar-open" : ""}`}
      >
        <a
          className="brand-lockup"
          href="#"
          onClick={(event) => {
            event.preventDefault();
            onNavigate(defaultPageForDepartment(department));
          }}
        >
          <span className="toyota-mark">T</span>
          <span className="brand-name">
            TOYOTA
            <small>DEALER MANAGEMENT</small>
          </span>
        </a>
        <nav className="side-navigation" aria-label="Main navigation">
          {navigation.map((group) => {
            const visibleItems = group.items.filter((item) =>
              canReadPage(department, item.key),
            );
            if (!visibleItems.length) return null;
            return (
              <div className="nav-group" key={group.group}>
                <p>{group.group}</p>
                {visibleItems.map((item) => (
                  <button
                    className={`nav-item ${activePage === item.key ? "nav-item-active" : ""}`}
                    key={item.key}
                    onClick={() => onNavigate(item.key)}
                  >
                    <span className="nav-glyph">
                      <NavigationIcon name={item.glyph} />
                    </span>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
