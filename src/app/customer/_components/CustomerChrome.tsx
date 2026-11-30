"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import {
  authViews,
  customerNavigation,
  publicCustomerViews,
  type CustomerView,
  type Vehicle,
} from "../_lib/customer-data";

export function ToyotaLogo({ light = false }: { light?: boolean }) {
  return (
    <span className={`customer-logo${light ? " customer-logo-light" : ""}`}>
      <span className="customer-logo-mark" aria-hidden="true">T</span>
      <span className="customer-logo-name">
        TOYOTA<small>CUSTOMER PORTAL</small>
      </span>
    </span>
  );
}

export function SiteHeader({
  view,
  isAuthenticated,
  onNavigate,
}: {
  view: CustomerView;
  isAuthenticated: boolean;
  onNavigate: (next: CustomerView) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const isPublicView = publicCustomerViews.includes(view);
  const showAccountNavigation = isAuthenticated && !authViews.includes(view);

  return (
    <header className="customer-header">
      <button
        className="customer-brand-button"
        onClick={() => {
          setMenuOpen(false);
          onNavigate(
            showAccountNavigation ? "home" : isPublicView ? "vehicles" : "login",
          );
        }}
        aria-label="Toyota Customer Portal home"
      >
        <ToyotaLogo />
      </button>
      {showAccountNavigation ? (
        <>
          <button
            className={`customer-menu-toggle${menuOpen ? " customer-menu-toggle-open" : ""}`}
            type="button"
            aria-label={menuOpen ? "Close customer navigation" : "Open customer navigation"}
            aria-controls="customer-navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span />
            <span />
          </button>
          <nav
            id="customer-navigation"
            className={`customer-navigation${menuOpen ? " customer-navigation-open" : ""}`}
            aria-label="Customer navigation"
          >
            {customerNavigation.map((item) => (
              <button
                className={view === item.view ? "customer-nav-active" : ""}
                key={item.view}
                aria-current={view === item.view ? "page" : undefined}
                onClick={() => {
                  setMenuOpen(false);
                  onNavigate(item.view);
                }}
              >
                {item.label}
              </button>
            ))}
            <button
              className={view === "profile" ? "customer-nav-active" : ""}
              aria-current={view === "profile" ? "page" : undefined}
              onClick={() => {
                setMenuOpen(false);
                onNavigate("profile");
              }}
            >
              My account
            </button>
          </nav>
        </>
      ) : (
        <nav className="customer-public-actions" aria-label="Public navigation">
          <button
            className={`customer-public-link${isPublicView ? " customer-public-active" : ""}`}
            onClick={() => onNavigate("vehicles")}
            aria-current={isPublicView ? "page" : undefined}
          >
            Browse vehicles
          </button>
          {isPublicView && (
            <button
              className="customer-primary-button"
              onClick={() => onNavigate("login")}
            >
              Sign in
            </button>
          )}
        </nav>
      )}
    </header>
  );
}

export function SiteFooter({
  onNavigate,
}: {
  onNavigate: (next: CustomerView) => void;
}) {
  return (
    <footer className="customer-footer">
      <span>© 2025 Toyota Dealership. All rights reserved.</span>
      <span className="customer-footer-links">
        <a href="https://www.toyota.com/privacyvts/" target="_blank" rel="noreferrer">
          Privacy Policy
        </a>
        <a href="https://www.toyota.com/legal-notice/" target="_blank" rel="noreferrer">
          Terms &amp; Conditions
        </a>
        <button type="button" onClick={() => onNavigate("help")}>Contact Support</button>
      </span>
    </footer>
  );
}

export function TextInput({
  label,
  type = "text",
  placeholder,
  required = false,
  defaultValue,
}: {
  label: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
  defaultValue?: string;
}) {
  return (
    <label className="customer-field">
      <span>{label}{required && <b aria-hidden="true"> *</b>}</span>
      <input
        name={label.toLowerCase().replace(/[^a-z]+/g, "-")}
        type={type}
        placeholder={placeholder}
        required={required}
        defaultValue={defaultValue}
      />
    </label>
  );
}

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="customer-auth-main">
      <section className="customer-auth-card" data-reveal>
        <aside className="customer-auth-aside">
          <ToyotaLogo light />
          <div className="customer-auth-pitch">
            <p className="customer-eyebrow">WELCOME TO TOYOTA</p>
            <h1>Manage your Toyota customer account.</h1>
            <p>
              Sign in to access your customer account, manage appointments, and stay connected
              with our dealership.
            </p>
            <ul>
              <li>Manage your customer account</li>
              <li>Manage your current appointments</li>
              <li>Track your dealership inquiries</li>
            </ul>
          </div>
          <small className="customer-auth-aside-caption">Toyota Dealership Customer Portal</small>
        </aside>
        <section className="customer-auth-content">{children}</section>
      </section>
    </main>
  );
}

export function CustomerPageHeading({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="customer-page-heading" data-reveal>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
  );
}

export function VehicleGrid({
  items,
  onChoose,
}: {
  items: Vehicle[];
  onChoose: (vehicle: Vehicle) => void;
}) {
  return (
    <div className="customer-vehicle-grid" data-reveal>
      {items.map((vehicle) => (
        <article className="customer-vehicle-card" key={vehicle.name}>
          <button
            className="customer-vehicle-image"
            onClick={() => onChoose(vehicle)}
            aria-label={`View Toyota ${vehicle.name}`}
          >
            <span aria-hidden="true">Toyota</span>
            <strong aria-hidden="true">{vehicle.name}</strong>
          </button>
          <div className="customer-vehicle-copy">
            <div>
              <p>{vehicle.category}</p>
              <h2>Toyota {vehicle.name}</h2>
              <span>{vehicle.description}</span>
            </div>
            <button className="customer-text-link" onClick={() => onChoose(vehicle)}>
              View Details <span aria-hidden="true">→</span>
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
