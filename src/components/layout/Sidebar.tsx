import NavigationIcon from "@/components/layout/NavigationIcon";
import { navigation } from "@/lib/config/dealership-pages";
import type { PageKey } from "@/types/dealership";

export default function Sidebar({
  activePage,
  open,
  onClose,
  onNavigate,
}: {
  activePage: PageKey;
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
            onNavigate("overview");
          }}
        >
          <span className="toyota-mark">T</span>
          <span className="brand-name">
            TOYOTA
            <small>DEALER MANAGEMENT</small>
          </span>
        </a>
        <nav className="side-navigation" aria-label="Main navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.group}>
              <p>{group.group}</p>
              {group.items.map((item) => (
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
          ))}
        </nav>
      </aside>
    </>
  );
}
