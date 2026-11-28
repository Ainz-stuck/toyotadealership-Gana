"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { FormEvent, ReactNode } from "react";

type CustomerView =
  | "login"
  | "create-account"
  | "forgot-password"
  | "reset-password"
  | "account-created"
  | "unable-to-sign-in"
  | "home"
  | "vehicles"
  | "vehicle-details"
  | "book-test-drive"
  | "my-test-drives"
  | "saved-vehicles"
  | "notifications"
  | "help"
  | "inquiries"
  | "profile";

type Vehicle = {
  name: string;
  category: string;
  description: string;
};

type TestDriveRequest = {
  id: number;
  vehicle: string;
  date: string;
  time: string;
  dealership: string;
  phone: string;
};

type CustomerInquiry = {
  id: number;
  subject: string;
  message: string;
};

type CustomerProfile = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  birthDate: string;
};

type DemoAccount = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
};

type CustomerPreferences = {
  emailNotifications: boolean;
  smsNotifications: boolean;
  dealership: string;
};

type StoredCustomerData = {
  savedNames: string[];
  testDrives: TestDriveRequest[];
  inquiries: CustomerInquiry[];
  profile: CustomerProfile;
  preferences: CustomerPreferences;
};

function isStoredObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isTestDrive(value: unknown): value is TestDriveRequest {
  if (!isStoredObject(value)) return false;
  return typeof value.id === "number"
    && typeof value.vehicle === "string"
    && typeof value.date === "string"
    && typeof value.time === "string"
    && typeof value.dealership === "string"
    && typeof value.phone === "string";
}

function isInquiry(value: unknown): value is CustomerInquiry {
  if (!isStoredObject(value)) return false;
  return typeof value.id === "number"
    && typeof value.subject === "string"
    && typeof value.message === "string";
}

function isCustomerProfile(value: unknown): value is CustomerProfile {
  if (!isStoredObject(value)) return false;
  return typeof value.firstName === "string"
    && typeof value.lastName === "string"
    && typeof value.email === "string"
    && typeof value.phone === "string"
    && typeof value.birthDate === "string";
}

function isCustomerPreferences(value: unknown): value is CustomerPreferences {
  if (!isStoredObject(value)) return false;
  return typeof value.emailNotifications === "boolean"
    && typeof value.smsNotifications === "boolean"
    && typeof value.dealership === "string";
}

const emptyCustomerData: StoredCustomerData = {
  savedNames: [],
  testDrives: [],
  inquiries: [],
  profile: { firstName: "", lastName: "", email: "", phone: "", birthDate: "" },
  preferences: { emailNotifications: true, smsNotifications: false, dealership: "" },
};

let cachedCustomerData: StoredCustomerData | null = null;
const customerDataSubscribers = new Set<() => void>();

function getCustomerDataSnapshot(): StoredCustomerData {
  if (typeof window === "undefined") return emptyCustomerData;
  if (!cachedCustomerData) {
    try {
      const saved = window.localStorage.getItem("toyota-customer-demo");
      if (!saved) {
        cachedCustomerData = emptyCustomerData;
      } else {
        const data: unknown = JSON.parse(saved);
        if (!isStoredObject(data)) throw new Error("Stored customer data has an invalid shape.");
        cachedCustomerData = {
          savedNames: Array.isArray(data.savedNames)
            ? data.savedNames.filter((name): name is string => typeof name === "string" && vehicles.some((vehicle) => vehicle.name === name))
            : [],
          testDrives: Array.isArray(data.testDrives) ? data.testDrives.filter(isTestDrive) : [],
          inquiries: Array.isArray(data.inquiries) ? data.inquiries.filter(isInquiry) : [],
          profile: isCustomerProfile(data.profile) ? data.profile : emptyCustomerData.profile,
          preferences: isCustomerPreferences(data.preferences) ? data.preferences : emptyCustomerData.preferences,
        };
      }
    } catch (error) {
      console.error("Could not load saved customer portal data.", error);
      cachedCustomerData = emptyCustomerData;
    }
  }
  return cachedCustomerData;
}

function subscribeToCustomerData(listener: () => void) {
  customerDataSubscribers.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === "toyota-customer-demo") {
      cachedCustomerData = null;
      customerDataSubscribers.forEach((subscriber) => subscriber());
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    customerDataSubscribers.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function updateCustomerData(updater: (current: StoredCustomerData) => StoredCustomerData) {
  const next = updater(getCustomerDataSnapshot());
  window.localStorage.setItem("toyota-customer-demo", JSON.stringify(next));
  cachedCustomerData = next;
  customerDataSubscribers.forEach((listener) => listener());
}

const vehicles: Vehicle[] = [
  { name: "Camry", category: "Sedan", description: "A comfortable everyday drive." },
  { name: "Corolla", category: "Sedan", description: "Practical, efficient, and easy to drive." },
  { name: "Prius", category: "Hybrid", description: "Hybrid efficiency for every journey." },
  { name: "RAV4", category: "SUV", description: "Space and capability for the road ahead." },
  { name: "Tacoma", category: "Truck", description: "A truck built for work and weekends." },
];

const customerNavigation: { label: string; view: CustomerView }[] = [
  { label: "Home", view: "home" },
  { label: "Vehicles", view: "vehicles" },
  { label: "My test drives", view: "my-test-drives" },
  { label: "Saved vehicles", view: "saved-vehicles" },
  { label: "Inquiries", view: "inquiries" },
  { label: "Notifications", view: "notifications" },
  { label: "Help & support", view: "help" },
];

function ToyotaLogo({ light = false }: { light?: boolean }) {
  return (
    <span className={`customer-logo${light ? " customer-logo-light" : ""}`}>
      <span className="customer-logo-mark" aria-hidden="true">T</span>
      <span className="customer-logo-name">TOYOTA<small>CUSTOMER PORTAL</small></span>
    </span>
  );
}

function SiteHeader({
  view,
  onNavigate,
}: {
  view: CustomerView;
  onNavigate: (next: CustomerView) => void;
}) {
  const isSignedIn = !["login", "create-account", "forgot-password", "reset-password", "account-created", "unable-to-sign-in"].includes(view);

  return (
    <header className="customer-header">
      <button className="customer-brand-button" onClick={() => onNavigate(isSignedIn ? "home" : "login")} aria-label="Toyota Customer Portal home">
        <ToyotaLogo />
      </button>
      {isSignedIn ? (
        <nav className="customer-navigation" aria-label="Customer navigation">
          {customerNavigation.map((item) => (
            <button
              className={view === item.view ? "customer-nav-active" : ""}
              key={item.view}
              onClick={() => onNavigate(item.view)}
            >
              {item.label}
            </button>
          ))}
          <button className={view === "profile" ? "customer-nav-active" : ""} onClick={() => onNavigate("profile")}>My account</button>
        </nav>
      ) : (
        <span className="customer-access-label">Customer Account Access</span>
      )}
    </header>
  );
}

function SiteFooter({ onNavigate }: { onNavigate: (next: CustomerView) => void }) {
  return (
    <footer className="customer-footer">
      <span>© 2025 Toyota Dealership. All rights reserved.</span>
      <span className="customer-footer-links">
        <a href="https://www.toyota.com/privacyvts/" target="_blank" rel="noreferrer">Privacy Policy</a>
        <a href="https://www.toyota.com/legal-notice/" target="_blank" rel="noreferrer">Terms &amp; Conditions</a>
        <button type="button" onClick={() => onNavigate("help")}>Contact Support</button>
      </span>
    </footer>
  );
}

function TextInput({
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
      <input name={label.toLowerCase().replace(/[^a-z]+/g, "-")} type={type} placeholder={placeholder} required={required} defaultValue={defaultValue} />
    </label>
  );
}

function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="customer-auth-main">
      <section className="customer-auth-card">
        <aside className="customer-auth-aside">
          <ToyotaLogo light />
          <div className="customer-auth-pitch">
            <p className="customer-eyebrow">WELCOME TO TOYOTA</p>
            <h1>Your journey starts <strong>here.</strong></h1>
            <p>Sign in to access your customer account, manage appointments, and stay connected with our dealership.</p>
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

function CustomerPageHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="customer-page-heading">
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
  );
}

export default function CustomerPortalPage() {
  const [view, setView] = useState<CustomerView>("login");
  const customerData = useSyncExternalStore(subscribeToCustomerData, getCustomerDataSnapshot, () => emptyCustomerData);
  const { savedNames, testDrives, inquiries, profile, preferences } = customerData;
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle>(vehicles[0]);
  const [formMessage, setFormMessage] = useState("");
  const [securityMessage, setSecurityMessage] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);
  const [account, setAccount] = useState<DemoAccount | null>(null);
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [preferencesSaved, setPreferencesSaved] = useState(false);
  const [vehicleSearch, setVehicleSearch] = useState("");
  const [vehicleCategory, setVehicleCategory] = useState("All vehicles");
  const [inquirySubject, setInquirySubject] = useState("");

  useEffect(() => {
    function syncViewFromLocation() {
      const requestedView = new URLSearchParams(window.location.search).get("view");
      const knownViews: CustomerView[] = [
        "login", "create-account", "forgot-password", "reset-password", "account-created",
        "unable-to-sign-in", "home", "vehicles", "vehicle-details", "book-test-drive",
        "my-test-drives", "saved-vehicles", "notifications", "help", "inquiries", "profile",
      ];
      setView(knownViews.includes(requestedView as CustomerView) ? requestedView as CustomerView : "login");
    }

    syncViewFromLocation();
    window.addEventListener("popstate", syncViewFromLocation);
    return () => window.removeEventListener("popstate", syncViewFromLocation);
  }, []);

  function navigate(next: CustomerView) {
    setFormMessage("");
    setView(next);
    const url = new URL(window.location.href);
    if (next === "login") url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    window.history.pushState({ view: next }, "", `${url.pathname}${url.search}${url.hash}`);
  }

  function saveCustomerData(updater: (current: StoredCustomerData) => StoredCustomerData) {
    try {
      updateCustomerData(updater);
      return true;
    } catch (error) {
      console.error("Could not save customer portal data.", error);
      setFormMessage("Changes could not be saved in this browser.");
      return false;
    }
  }

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email-address") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");

    if (account && (account.email !== email || account.password !== password)) {
      navigate("unable-to-sign-in");
      return;
    }
    if (!account) {
      setFormMessage("Create a demo account before signing in.");
      return;
    }

    const saved = saveCustomerData((current) => ({
      ...current,
      profile: { ...current.profile, firstName: account.firstName, lastName: account.lastName, email: account.email, phone: account.phone },
    }));
    if (!saved) return;
    navigate("home");
  }

  function createAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirm-password") ?? "");

    if (password !== confirmPassword) {
      setFormMessage("The passwords do not match.");
      return;
    }
    if (password.length < 8) {
      setFormMessage("Use at least 8 characters for your password.");
      return;
    }
    const fullName = String(formData.get("full-name") ?? "").trim().split(/\s+/);
    const nextAccount = {
      email: String(formData.get("email-address") ?? "").trim().toLowerCase(),
      password,
      firstName: fullName[0] ?? "",
      lastName: fullName.slice(1).join(" "),
      phone: String(formData.get("phone-number") ?? "").trim(),
    };
    const saved = saveCustomerData((current) => ({
      ...current,
      profile: {
        firstName: nextAccount.firstName,
        lastName: nextAccount.lastName,
        email: nextAccount.email,
        phone: nextAccount.phone,
        birthDate: "",
      },
    }));
    if (!saved) return;
    setAccount(nextAccount);
    navigate("account-created");
  }

  function recoverAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("registered-email-address") ?? "").trim().toLowerCase();
    if (!account || account.email !== email) {
      setFormMessage("No demo account is registered with that email address.");
      return;
    }
    setRecoveryEmail(email);
    navigate("reset-password");
  }

  function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("new-password") ?? "");
    const confirmPassword = String(formData.get("confirm-new-password") ?? "");
    if (password !== confirmPassword) {
      setFormMessage("The passwords do not match.");
      return;
    }
    if (password.length < 8) {
      setFormMessage("Use at least 8 characters for your password.");
      return;
    }
    if (!account || account.email !== recoveryEmail) {
      setFormMessage("Restart account recovery and try again.");
      return;
    }
    setAccount({ ...account, password });
    navigate("login");
    setFormMessage("Your password has been updated. Sign in with your new password.");
  }

  function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const currentPassword = String(formData.get("current-password") ?? "");
    const password = String(formData.get("new-password") ?? "");
    const confirmPassword = String(formData.get("confirm-new-password") ?? "");
    if (!account || account.password !== currentPassword) {
      setSecurityMessage("Your current password is incorrect.");
      return;
    }
    if (password !== confirmPassword) {
      setSecurityMessage("The passwords do not match.");
      return;
    }
    if (password.length < 8) {
      setSecurityMessage("Use at least 8 characters for your new password.");
      return;
    }
    setAccount({ ...account, password });
    setSecurityMessage("Your password has been updated.");
  }

  function savePreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPreferencesSaved(true);
  }

  function toggleSaved(name: string) {
    saveCustomerData((current) => ({
      ...current,
      savedNames: current.savedNames.includes(name)
        ? current.savedNames.filter((savedName) => savedName !== name)
        : [...current.savedNames, name],
    }));
  }

  function chooseVehicle(vehicle: Vehicle) {
    setSelectedVehicle(vehicle);
    navigate("vehicle-details");
  }

  function bookTestDrive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const saved = saveCustomerData((current) => ({
      ...current,
      testDrives: [...current.testDrives, {
        id: Date.now(),
        vehicle: String(formData.get("vehicle") ?? ""),
        date: String(formData.get("preferred-date") ?? ""),
        time: String(formData.get("preferred-time") ?? ""),
        dealership: String(formData.get("dealership") ?? ""),
        phone: String(formData.get("phone-number") ?? ""),
      }],
    }));
    if (!saved) return;
    navigate("my-test-drives");
    setFormMessage("Your test drive request has been submitted.");
  }

  function sendInquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const saved = saveCustomerData((current) => ({
      ...current,
      inquiries: [...current.inquiries, {
        id: Date.now(),
        subject: String(formData.get("subject") ?? ""),
        message: String(formData.get("message") ?? ""),
      }],
    }));
    if (!saved) return;
    setFormMessage("Your inquiry has been sent to the dealership.");
    setInquirySubject("");
    event.currentTarget.reset();
  }

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const updatedProfile = {
      firstName: String(formData.get("first-name") ?? ""),
      lastName: String(formData.get("last-name") ?? ""),
      email: String(formData.get("email-address") ?? ""),
      phone: String(formData.get("phone-number") ?? ""),
      birthDate: String(formData.get("date-of-birth") ?? ""),
    };
    const saved = saveCustomerData((current) => ({
      ...current,
      profile: updatedProfile,
    }));
    if (!saved) return;
    setAccount((current) => current ? {
      ...current,
      firstName: updatedProfile.firstName,
      lastName: updatedProfile.lastName,
      email: updatedProfile.email.trim().toLowerCase(),
      phone: updatedProfile.phone,
    } : current);
    setProfileSaved(true);
  }

  const filteredVehicles = vehicles.filter((vehicle) => {
    const matchesSearch = `${vehicle.name} ${vehicle.category}`.toLowerCase().includes(vehicleSearch.trim().toLowerCase());
    const matchesCategory = vehicleCategory === "All vehicles" || vehicle.category === vehicleCategory;
    return matchesSearch && matchesCategory;
  });

  const authViews: CustomerView[] = ["login", "create-account", "forgot-password", "reset-password", "account-created", "unable-to-sign-in"];
  const profileInitials = `${profile.firstName.charAt(0) || "C"}${profile.lastName.charAt(0) || ""}`.toUpperCase();

  return (
    <div className="customer-site">
      <SiteHeader view={view} onNavigate={navigate} />
      {authViews.includes(view) ? (
        <AuthLayout>
          {view === "login" && (
            <>
              <p className="customer-eyebrow customer-red">CUSTOMER ACCOUNT</p>
              <h2>Welcome Back</h2>
              <p className="customer-auth-intro">Sign in to continue to your Toyota customer account.</p>
              <form className="customer-form" onSubmit={signIn}>
                <TextInput label="Email Address" type="email" placeholder="Enter your email address" required />
                <div className="customer-password-heading"><span>Password</span><button type="button" onClick={() => navigate("forgot-password")}>Forgot Password?</button></div>
                <label className="customer-field">
                  <input name="password" aria-label="Password" type="password" placeholder="Enter your password" required />
                </label>
                <label className="customer-checkbox"><input type="checkbox" /> Remember me on this device</label>
                {formMessage && <p className="customer-form-message" role="status">{formMessage}</p>}
                <button className="customer-primary-button" type="submit">Sign in to Your Account</button>
              </form>
              <div className="customer-auth-divider"><span>New to Toyota?</span></div>
              <p className="customer-auth-linkline">Don&apos;t have an account? <button onClick={() => navigate("create-account")}>Create an account</button></p>
              <p className="customer-legal-copy">By continuing, you acknowledge the Toyota Dealership Privacy Policy and Terms &amp; Conditions.</p>
            </>
          )}

          {view === "create-account" && (
            <>
              <p className="customer-eyebrow customer-red">CUSTOMER REGISTRATION</p>
              <h2>Create Your Account</h2>
              <p className="customer-auth-intro">Create an account to stay connected with your Toyota dealership.</p>
              <form className="customer-form customer-form-compact" onSubmit={createAccount}>
                <TextInput label="Full Name" placeholder="Enter your full name" required />
                <TextInput label="Email Address" type="email" placeholder="Enter your email address" required />
                <TextInput label="Phone Number" type="tel" placeholder="Enter your phone number" required />
                <TextInput label="Password" type="password" placeholder="Create a password" required />
                <TextInput label="Confirm Password" type="password" placeholder="Confirm your password" required />
                {formMessage && <p className="customer-form-message" role="alert">{formMessage}</p>}
                <label className="customer-checkbox"><input type="checkbox" required /> I agree to the Privacy Policy and Terms &amp; Conditions</label>
                <button className="customer-primary-button" type="submit">Create Your Account</button>
              </form>
              <p className="customer-auth-linkline">Already have an account? <button onClick={() => navigate("login")}>Sign in</button></p>
            </>
          )}

          {view === "forgot-password" && (
            <>
              <p className="customer-eyebrow customer-red">ACCOUNT RECOVERY</p>
              <h2>Forgot Password?</h2>
              <p className="customer-auth-intro">Enter your registered email address and we&apos;ll send you instructions to reset your password.</p>
              <div className="customer-info-banner"><strong>Account Recovery</strong><span>Use the email address linked to your Toyota customer account.</span></div>
              <form className="customer-form" onSubmit={recoverAccount}>
                <TextInput label="Registered Email Address" type="email" placeholder="Enter your registered email" required />
                {formMessage && <p className="customer-form-message" role="alert">{formMessage}</p>}
                <button className="customer-primary-button" type="submit">Continue to Password Recovery</button>
              </form>
              <p className="customer-auth-linkline">Remember your password? <button onClick={() => navigate("login")}>Back to Login</button></p>
            </>
          )}

          {view === "reset-password" && (
            <>
              <p className="customer-eyebrow customer-red">PASSWORD RECOVERY</p>
              <h2>Reset Your Password</h2>
              <p className="customer-auth-intro">Choose a new password for your Toyota customer account.</p>
              <form className="customer-form" onSubmit={resetPassword}>
                <TextInput label="New Password" type="password" placeholder="Enter a new password" required />
                <TextInput label="Confirm New Password" type="password" placeholder="Confirm your new password" required />
                {formMessage && <p className="customer-form-message" role="alert">{formMessage}</p>}
                <button className="customer-primary-button" type="submit">Reset Password</button>
              </form>
              <p className="customer-auth-linkline">Remember your password? <button onClick={() => navigate("login")}>Back to Login</button></p>
            </>
          )}

          {view === "account-created" && (
            <>
              <p className="customer-eyebrow customer-green">SUCCESS STATE</p>
              <h2>Account Created</h2>
              <p className="customer-auth-intro">Your customer registration has been successfully completed.</p>
              <div className="customer-success-banner"><strong>Registration Successful</strong><span>Your account has been created.</span></div>
              <div className="customer-info-banner"><strong>Customer Account</strong><span>Your account is ready.</span></div>
              <button className="customer-primary-button" onClick={() => navigate("login")}>Continue to Login</button>
            </>
          )}

          {view === "unable-to-sign-in" && (
            <>
              <p className="customer-eyebrow customer-red">ACCOUNT ACCESS</p>
              <h2>Unable to Sign In</h2>
              <p className="customer-auth-intro">Check your email and password, or reset your password to regain access to your account.</p>
              <div className="customer-error-banner"><strong>We couldn&apos;t verify your sign-in details.</strong><span>Please try again or recover your account.</span></div>
              <button className="customer-primary-button" onClick={() => navigate("login")}>Try Again</button>
              <p className="customer-auth-linkline">Need to reset your password? <button onClick={() => navigate("forgot-password")}>Recover account</button></p>
            </>
          )}
        </AuthLayout>
      ) : (
        <main className="customer-main">
          {view === "home" && (
            <>
              <section className="customer-home-hero">
                <div>
                  <p className="customer-eyebrow customer-red">TOYOTA CUSTOMER PORTAL</p>
                  <h1>Welcome to your Toyota account</h1>
                  <p>Explore vehicles, manage your appointments, and stay in touch with your dealership.</p>
                  <button className="customer-primary-button" onClick={() => navigate("vehicles")}>Explore Vehicles</button>
                </div>
              </section>
              <CustomerPageHeading title="Your Toyota account">
                Access your saved vehicles, test drives, inquiries, and account information.
              </CustomerPageHeading>
              <div className="customer-shortcuts">
                {[
                  ["Book a Test Drive", "book-test-drive"],
                  ["My Test Drives", "my-test-drives"],
                  ["Saved Vehicles", "saved-vehicles"],
                  ["My Inquiries", "inquiries"],
                ].map(([label, target]) => (
                  <button className="customer-shortcut" key={target} onClick={() => navigate(target as CustomerView)}>
                    <span>{label}</span><b aria-hidden="true">→</b>
                  </button>
                ))}
              </div>
              <section className="customer-section">
                <div className="customer-section-heading"><h2>Explore Toyota vehicles</h2><button className="customer-text-link" onClick={() => navigate("vehicles")}>View all vehicles</button></div>
                <VehicleGrid items={vehicles.slice(0, 3)} onChoose={chooseVehicle} />
              </section>
            </>
          )}

          {view === "vehicles" && (
            <>
              <CustomerPageHeading title="Explore Vehicles">Find a Toyota that fits your needs.</CustomerPageHeading>
              <div className="customer-catalog-tools">
                <label className="customer-search"><span aria-hidden="true">⌕</span><input aria-label="Search vehicles" placeholder="Search vehicles" value={vehicleSearch} onChange={(event) => setVehicleSearch(event.target.value)} /></label>
                <select aria-label="Filter by vehicle type" value={vehicleCategory} onChange={(event) => setVehicleCategory(event.target.value)}><option>All vehicles</option><option>Sedan</option><option>SUV</option><option>Hybrid</option><option>Truck</option></select>
              </div>
              <VehicleGrid items={filteredVehicles} onChoose={chooseVehicle} />
            </>
          )}

          {view === "vehicle-details" && (
            <>
              <button className="customer-back-link" onClick={() => navigate("vehicles")}>← Back to vehicles</button>
              <div className="customer-vehicle-detail">
                <div className="customer-vehicle-image" role="img" aria-label={`${selectedVehicle.name} vehicle image`} />
                <section>
                  <p className="customer-eyebrow customer-red">{selectedVehicle.category}</p>
                  <h1>Toyota {selectedVehicle.name}</h1>
                  <p>{selectedVehicle.description}</p>
                  <div className="customer-detail-actions">
                    <button className="customer-primary-button" onClick={() => navigate("book-test-drive")}>Book a Test Drive</button>
                    <button className="customer-secondary-button" onClick={() => toggleSaved(selectedVehicle.name)}>
                      {savedNames.includes(selectedVehicle.name) ? "Remove from Saved" : "Save Vehicle"}
                    </button>
                  </div>
                  {formMessage && <p className="customer-form-message" role="alert">{formMessage}</p>}
                  <button className="customer-text-link" onClick={() => { setInquirySubject(`Question about Toyota ${selectedVehicle.name}`); navigate("inquiries"); }}>Ask about this vehicle</button>
                </section>
              </div>
              <section className="customer-section">
                <h2>Vehicle details</h2>
                <p>{selectedVehicle.description}</p>
              </section>
            </>
          )}

          {view === "book-test-drive" && (
            <>
              <CustomerPageHeading title="Book a Test Drive">Choose a vehicle and appointment time that work for you.</CustomerPageHeading>
              <form className="customer-form-card" onSubmit={bookTestDrive}>
                <label className="customer-field"><span>Vehicle</span><select name="vehicle" defaultValue={selectedVehicle.name} required>{vehicles.map((vehicle) => <option key={vehicle.name} value={vehicle.name}>Toyota {vehicle.name}</option>)}</select></label>
                <TextInput label="Preferred Date" type="date" required />
                <label className="customer-field"><span>Preferred Time</span><select name="preferred-time" required defaultValue=""><option value="" disabled>Select a time</option><option>Morning</option><option>Afternoon</option></select></label>
                <TextInput label="Dealership" placeholder="Select a dealership" required />
                <TextInput label="Phone Number" type="tel" placeholder="Enter your phone number" required />
                <button className="customer-primary-button" type="submit">Submit Request</button>
              </form>
            </>
          )}

          {view === "my-test-drives" && (
            <>
              <CustomerPageHeading title="My Test Drives">View and manage your test drive appointments.</CustomerPageHeading>
              {formMessage && <p className="customer-form-message" role="status">{formMessage}</p>}
              <div className="customer-record-panel">
                <div className="customer-panel-title"><h2>Upcoming Test Drives</h2><button className="customer-primary-button customer-button-small" onClick={() => navigate("book-test-drive")}>Book a Test Drive</button></div>
                {testDrives.length === 0 ? <div className="customer-empty-row">No upcoming test drives.</div> : testDrives.map((drive) => (
                  <div className="customer-appointment-row" key={drive.id}>
                    <div><strong>Toyota {drive.vehicle}</strong><span>{drive.date} · {drive.time}</span><small>{drive.dealership} · {drive.phone}</small></div>
                    <button className="customer-text-link" onClick={() => saveCustomerData((current) => ({
                      ...current,
                      testDrives: current.testDrives.filter((item) => item.id !== drive.id),
                    }))}>Cancel</button>
                  </div>
                ))}
                <h2 className="customer-subheading">Past Test Drives</h2>
                <div className="customer-empty-row">Your completed appointments will appear here.</div>
              </div>
            </>
          )}

          {view === "saved-vehicles" && (
            <>
              <CustomerPageHeading title="Saved Vehicles">Keep track of the Toyota vehicles you are interested in.</CustomerPageHeading>
              {savedNames.length ? (
                <VehicleGrid items={vehicles.filter((vehicle) => savedNames.includes(vehicle.name))} onChoose={chooseVehicle} />
              ) : (
                <div className="customer-empty-panel"><h2>No saved vehicles yet</h2><p>Save a vehicle to find it here later.</p><button className="customer-primary-button" onClick={() => navigate("vehicles")}>Explore Vehicles</button></div>
              )}
            </>
          )}

          {view === "notifications" && (
            <>
              <CustomerPageHeading title="Notifications">Stay up to date with your Toyota customer account.</CustomerPageHeading>
              <div className="customer-record-panel">
                <div className="customer-empty-row">You&apos;re all caught up.</div>
              </div>
            </>
          )}

          {view === "help" && (
            <>
              <CustomerPageHeading title="Help &amp; Support">Find help with your customer account and dealership services.</CustomerPageHeading>
              <div className="customer-help-grid">
                <article><h2>Account Support</h2><p>Get assistance with signing in and managing your account.</p><button className="customer-text-link" onClick={() => navigate("unable-to-sign-in")}>Account access help</button></article>
                <article><h2>Contact Support</h2><p>Send a message to your Toyota dealership.</p><button className="customer-text-link" onClick={() => navigate("inquiries")}>Contact dealership</button></article>
              </div>
            </>
          )}

          {view === "inquiries" && (
            <>
              <CustomerPageHeading title="My Inquiries">Review your messages and contact your dealership.</CustomerPageHeading>
              <div className="customer-inquiry-layout">
                <form className="customer-form-card" onSubmit={sendInquiry}>
                  <h2>Send an Inquiry</h2>
                  <TextInput label="Subject" placeholder="What can we help you with?" required defaultValue={inquirySubject} />
                  <label className="customer-field"><span>Message</span><textarea name="message" rows={5} placeholder="Enter your message" required /></label>
                  {formMessage && <p className="customer-form-message" role="status">{formMessage}</p>}
                  <button className="customer-primary-button" type="submit">Send Inquiry</button>
                </form>
                <div className="customer-record-panel">
                  <h2>Previous Inquiries</h2>
                  {inquiries.length === 0 ? <div className="customer-empty-row">Your dealership inquiries will appear here.</div> : inquiries.map((inquiry) => (
                    <article className="customer-inquiry-row" key={inquiry.id}><strong>{inquiry.subject}</strong><p>{inquiry.message}</p></article>
                  ))}
                </div>
              </div>
            </>
          )}

          {view === "profile" && (
            <>
              <div className="customer-profile-title-band"><h1>My Account &amp; Profile</h1></div>
              <div className="customer-profile-layout">
                <aside className="customer-profile-sidebar">
                  <div className="customer-profile-summary"><span className="customer-avatar">{profileInitials}</span><strong>{[profile.firstName, profile.lastName].filter(Boolean).join(" ") || "Customer Account"}</strong><small>Manage your account</small></div>
                  <nav aria-label="Account settings">
                    <button className="customer-profile-active">Personal Information</button>
                    <button onClick={() => document.getElementById("customer-security")?.scrollIntoView({ behavior: "smooth" })}>Password &amp; Security</button>
                    <button onClick={() => document.getElementById("customer-preferences")?.scrollIntoView({ behavior: "smooth" })}>Preferences</button>
                    <button onClick={() => navigate("notifications")}>Notifications</button>
                    <button onClick={() => navigate("help")}>Help &amp; Support</button>
                  </nav>
                  <button className="customer-danger-link" onClick={() => navigate("login")}>Sign Out</button>
                </aside>
                <div className="customer-profile-content">
                  <form className="customer-settings-card" onSubmit={saveProfile} onChange={() => { setProfileSaved(false); setFormMessage(""); }}>
                    <div className="customer-panel-title"><div><h2>Personal Information</h2><p>Update your personal details.</p></div><button className="customer-primary-button customer-button-small" type="submit">Save Changes</button></div>
                    <div className="customer-profile-fields">
                      <TextInput label="First Name" placeholder="First name" required defaultValue={profile.firstName} />
                      <TextInput label="Last Name" placeholder="Last name" required defaultValue={profile.lastName} />
                      <TextInput label="Email Address" type="email" placeholder="Email address" required defaultValue={profile.email} />
                      <TextInput label="Phone Number" type="tel" placeholder="Phone number" defaultValue={profile.phone} />
                      <TextInput label="Date of Birth" type="date" defaultValue={profile.birthDate} />
                    </div>
                    {profileSaved && <p className="customer-form-message" role="status">Your profile has been updated.</p>}
                    {formMessage && <p className="customer-form-message" role="alert">{formMessage}</p>}
                  </form>
                  <form id="customer-security" className="customer-settings-card" onSubmit={savePassword} onChange={() => setSecurityMessage("")}>
                    <div className="customer-panel-title"><div><h2>Password &amp; Security</h2><p>Keep your account secure.</p></div></div>
                    <div className="customer-profile-fields">
                      <TextInput label="Current Password" type="password" placeholder="Enter current password" required />
                      <TextInput label="New Password" type="password" placeholder="Enter new password" required />
                      <TextInput label="Confirm New Password" type="password" placeholder="Confirm new password" required />
                    </div>
                    <button className="customer-secondary-button" type="submit">Update Password</button>
                    {securityMessage && <p className="customer-form-message" role="status">{securityMessage}</p>}
                  </form>
                  <form id="customer-preferences" className="customer-settings-card" onSubmit={savePreferences}>
                    <div className="customer-panel-title"><div><h2>Preferences</h2><p>Choose how you would like to hear from us.</p></div><button className="customer-secondary-button" type="submit">Save Preferences</button></div>
                    <label className="customer-checkbox"><input name="email-notifications" type="checkbox" checked={preferences.emailNotifications} onChange={(event) => {
                      saveCustomerData((current) => ({ ...current, preferences: { ...current.preferences, emailNotifications: event.target.checked } }));
                      setPreferencesSaved(false);
                    }} /> Email notifications</label>
                    <label className="customer-checkbox"><input name="sms-notifications" type="checkbox" checked={preferences.smsNotifications} onChange={(event) => {
                      saveCustomerData((current) => ({ ...current, preferences: { ...current.preferences, smsNotifications: event.target.checked } }));
                      setPreferencesSaved(false);
                    }} /> SMS notifications</label>
                    <label className="customer-field"><span>Preferred Dealership</span><input name="preferred-dealership" value={preferences.dealership} onChange={(event) => {
                      saveCustomerData((current) => ({ ...current, preferences: { ...current.preferences, dealership: event.target.value } }));
                      setPreferencesSaved(false);
                    }} placeholder="Select your preferred dealership" /></label>
                    {preferencesSaved && <p className="customer-form-message" role="status">Your preferences have been saved.</p>}
                    {formMessage && <p className="customer-form-message" role="alert">{formMessage}</p>}
                  </form>
                </div>
              </div>
            </>
          )}

          <SiteFooter onNavigate={navigate} />
        </main>
      )}
      {authViews.includes(view) && <SiteFooter onNavigate={navigate} />}
    </div>
  );
}

function VehicleGrid({ items, onChoose }: { items: Vehicle[]; onChoose: (vehicle: Vehicle) => void }) {
  return (
    <div className="customer-vehicle-grid">
      {items.map((vehicle) => (
        <article className="customer-vehicle-card" key={vehicle.name}>
          <button className="customer-vehicle-image" onClick={() => onChoose(vehicle)} aria-label={`View Toyota ${vehicle.name}`} />
          <div className="customer-vehicle-copy">
            <div><p>{vehicle.category}</p><h2>Toyota {vehicle.name}</h2><span>{vehicle.description}</span></div>
            <button className="customer-text-link" onClick={() => onChoose(vehicle)}>View Details <span aria-hidden="true">→</span></button>
          </div>
        </article>
      ))}
    </div>
  );
}
