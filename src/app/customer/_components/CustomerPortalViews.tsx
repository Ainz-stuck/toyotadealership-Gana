import type { FormEventHandler } from "react";
import {
  CustomerPageHeading,
  SiteFooter,
  TextInput,
  VehicleGrid,
} from "./CustomerChrome";
import type {
  CustomerInquiry,
  CustomerPreferences,
  CustomerProfile,
  CustomerView,
  TestDriveRequest,
  Vehicle,
} from "../_lib/customer-data";
import { vehicleCategories, vehicles } from "../_lib/customer-data";

type Props = {
  view: CustomerView;
  profile: CustomerProfile;
  preferences: CustomerPreferences;
  testDrives: TestDriveRequest[];
  inquiries: CustomerInquiry[];
  selectedVehicle: Vehicle;
  filteredVehicles: Vehicle[];
  savedNames: string[];
  formMessage: string;
  securityMessage: string;
  profileSaved: boolean;
  preferencesSaved: boolean;
  vehicleSearch: string;
  vehicleCategory: string;
  inquirySubject: string;
  onNavigate: (next: CustomerView) => void;
  onChooseVehicle: (vehicle: Vehicle) => void;
  onToggleSaved: (name: string) => void;
  onCancelTestDrive: (id: number) => void;
  onUpdatePreferences: (updates: Partial<CustomerPreferences>) => void;
  onProfileChange: () => void;
  onSecurityChange: () => void;
  onVehicleSearchChange: (value: string) => void;
  onVehicleCategoryChange: (value: string) => void;
  onInquirySubjectChange: (value: string) => void;
  onBookTestDrive: FormEventHandler<HTMLFormElement>;
  onSendInquiry: FormEventHandler<HTMLFormElement>;
  onSaveProfile: FormEventHandler<HTMLFormElement>;
  onSavePassword: FormEventHandler<HTMLFormElement>;
  onSavePreferences: FormEventHandler<HTMLFormElement>;
};

export default function CustomerPortalViews({
  view,
  profile,
  preferences,
  testDrives,
  inquiries,
  selectedVehicle,
  filteredVehicles,
  savedNames,
  formMessage,
  securityMessage,
  profileSaved,
  preferencesSaved,
  vehicleSearch,
  vehicleCategory,
  inquirySubject,
  onNavigate,
  onChooseVehicle,
  onToggleSaved,
  onCancelTestDrive,
  onUpdatePreferences,
  onProfileChange,
  onSecurityChange,
  onVehicleSearchChange,
  onVehicleCategoryChange,
  onInquirySubjectChange,
  onBookTestDrive,
  onSendInquiry,
  onSaveProfile,
  onSavePassword,
  onSavePreferences,
}: Props) {
  const profileInitials =
    `${profile.firstName.charAt(0) || "C"}${profile.lastName.charAt(0) || ""}`.toUpperCase();

  return (
    <main className="customer-main">
      {view === "home" && (
        <>
          <section className="customer-home-hero" data-reveal>
            <div>
              <p className="customer-eyebrow customer-red">TOYOTA CUSTOMER PORTAL</p>
              <h1>Welcome to your Toyota account</h1>
              <p>
                Explore vehicles, manage your appointments, and stay in touch with your dealership.
              </p>
              <button
                className="customer-primary-button"
                onClick={() => {
                  onVehicleCategoryChange("All vehicles");
                  onVehicleSearchChange("");
                  onNavigate("vehicles");
                }}
              >
                Browse vehicles
                <span className="button-arrow" aria-hidden="true">→</span>
              </button>
            </div>
            <div
              className="customer-home-hero-categories"
              role="group"
              aria-label="Browse vehicles by category"
            >
              <p>Browse by category</p>
              {vehicleCategories.map((category) => {
                const modelCount = vehicles.filter(
                  (vehicle) => vehicle.category === category,
                ).length;

                return (
                  <button
                    key={category}
                    onClick={() => {
                      onVehicleCategoryChange(category);
                      onVehicleSearchChange("");
                      onNavigate("vehicles");
                    }}
                  >
                    <span>{category}</span>
                    <span>{modelCount} {modelCount === 1 ? "model" : "models"}</span>
                    <span aria-hidden="true">→</span>
                  </button>
                );
              })}
            </div>
          </section>
          <section className="customer-account-shortcuts" data-reveal>
            <div className="customer-section-heading">
              <div>
                <h2>Manage your account</h2>
                <p>Appointments, saved vehicles, and dealership messages.</p>
              </div>
            </div>
            <div className="customer-shortcuts">
              {[
                ["Book a test drive", "book-test-drive"],
                ["My test drives", "my-test-drives"],
                ["Saved vehicles", "saved-vehicles"],
                ["My inquiries", "inquiries"],
              ].map(([label, target]) => (
                <button
                  className="customer-shortcut"
                  key={target}
                  onClick={() => onNavigate(target as CustomerView)}
                >
                  <span>{label}</span><b aria-hidden="true">→</b>
                </button>
              ))}
            </div>
          </section>
          <section className="customer-section" data-reveal>
            <div className="customer-section-heading">
              <h2>Explore Toyota vehicles</h2>
              <button className="customer-text-link" onClick={() => onNavigate("vehicles")}>
                View all vehicles
              </button>
            </div>
            <VehicleGrid items={vehicles.slice(0, 3)} onChoose={onChooseVehicle} />
          </section>
        </>
      )}

      {view === "vehicles" && (
        <>
          <CustomerPageHeading title="Explore Vehicles">
            Find a Toyota that fits your needs.
          </CustomerPageHeading>
          <div className="customer-catalog-tools">
            <label className="customer-search">
              <span aria-hidden="true">⌕</span>
              <input
                aria-label="Search vehicles"
                placeholder="Search vehicles"
                value={vehicleSearch}
                onChange={(event) => onVehicleSearchChange(event.target.value)}
              />
            </label>
            <select
              aria-label="Filter by vehicle type"
              value={vehicleCategory}
              onChange={(event) => onVehicleCategoryChange(event.target.value)}
            >
              <option>All vehicles</option>
              <option>Sedan</option>
              <option>SUV</option>
              <option>Hybrid</option>
              <option>Truck</option>
            </select>
          </div>
          <VehicleGrid items={filteredVehicles} onChoose={onChooseVehicle} />
        </>
      )}

      {view === "vehicle-details" && (
        <>
          <button className="customer-back-link" onClick={() => onNavigate("vehicles")}>
            ← Back to vehicles
          </button>
          <div className="customer-vehicle-detail" data-reveal>
            <div
              className="customer-vehicle-image customer-vehicle-display"
              role="img"
              aria-label={`Toyota ${selectedVehicle.name}`}
            >
              <span>Toyota</span><strong>{selectedVehicle.name}</strong>
            </div>
            <section>
              <p className="customer-eyebrow customer-red">{selectedVehicle.category}</p>
              <h1>Toyota {selectedVehicle.name}</h1>
              <p>{selectedVehicle.description}</p>
              <div className="customer-detail-actions">
                <button
                  className="customer-primary-button"
                  onClick={() => onNavigate("book-test-drive")}
                >
                  Book a Test Drive
                </button>
                <button
                  className="customer-secondary-button"
                  onClick={() => onToggleSaved(selectedVehicle.name)}
                >
                  {savedNames.includes(selectedVehicle.name) ? "Remove from Saved" : "Save Vehicle"}
                </button>
              </div>
              {formMessage && <p className="customer-form-message" role="alert">{formMessage}</p>}
              <button
                className="customer-text-link"
                onClick={() => {
                  onInquirySubjectChange(`Question about Toyota ${selectedVehicle.name}`);
                  onNavigate("inquiries");
                }}
              >
                Ask about this vehicle
              </button>
            </section>
          </div>
          <section className="customer-section" data-reveal>
            <h2>Vehicle details</h2>
            <p>{selectedVehicle.description}</p>
          </section>
        </>
      )}

      {view === "book-test-drive" && (
        <>
          <CustomerPageHeading title="Book a Test Drive">
            Choose a vehicle and appointment time that work for you.
          </CustomerPageHeading>
          <form className="customer-form-card" onSubmit={onBookTestDrive} data-reveal>
            <label className="customer-field">
              <span>Vehicle</span>
              <select name="vehicle" defaultValue={selectedVehicle.name} required>
                {vehicles.map((vehicle) => (
                  <option key={vehicle.name} value={vehicle.name}>Toyota {vehicle.name}</option>
                ))}
              </select>
            </label>
            <TextInput label="Preferred Date" type="date" required />
            <label className="customer-field">
              <span>Preferred Time</span>
              <select name="preferred-time" required defaultValue="">
                <option value="" disabled>Select a time</option>
                <option>Morning</option>
                <option>Afternoon</option>
              </select>
            </label>
            <TextInput label="Dealership" placeholder="Select a dealership" required />
            <TextInput label="Phone Number" type="tel" placeholder="Enter your phone number" required />
            <button className="customer-primary-button" type="submit">Submit Request</button>
          </form>
        </>
      )}

      {view === "my-test-drives" && (
        <>
          <CustomerPageHeading title="My Test Drives">
            View and manage your test drive appointments.
          </CustomerPageHeading>
          {formMessage && <p className="customer-form-message" role="status">{formMessage}</p>}
          <div className="customer-record-panel" data-reveal>
            <div className="customer-panel-title">
              <h2>Upcoming Test Drives</h2>
              <button
                className="customer-primary-button customer-button-small"
                onClick={() => onNavigate("book-test-drive")}
              >
                Book a Test Drive
              </button>
            </div>
            {testDrives.length === 0 ? (
              <div className="customer-empty-row">No upcoming test drives.</div>
            ) : (
              testDrives.map((drive) => (
                <div className="customer-appointment-row" key={drive.id}>
                  <div>
                    <strong>Toyota {drive.vehicle}</strong>
                    <span>{drive.date} · {drive.time}</span>
                    <small>{drive.dealership} · {drive.phone}</small>
                  </div>
                  <button
                    className="customer-text-link"
                    onClick={() => onCancelTestDrive(drive.id)}
                  >
                    Cancel
                  </button>
                </div>
              ))
            )}
            <h2 className="customer-subheading">Past Test Drives</h2>
            <div className="customer-empty-row">Your completed appointments will appear here.</div>
          </div>
        </>
      )}

      {view === "saved-vehicles" && (
        <>
          <CustomerPageHeading title="Saved Vehicles">
            Keep track of the Toyota vehicles you are interested in.
          </CustomerPageHeading>
          {savedNames.length ? (
            <VehicleGrid
              items={vehicles.filter((vehicle) => savedNames.includes(vehicle.name))}
              onChoose={onChooseVehicle}
            />
          ) : (
            <div className="customer-empty-panel" data-reveal>
              <h2>No saved vehicles yet</h2>
              <p>Save a vehicle to find it here later.</p>
              <button className="customer-primary-button" onClick={() => onNavigate("vehicles")}>
                Browse vehicles
              </button>
            </div>
          )}
        </>
      )}

      {view === "notifications" && (
        <>
          <CustomerPageHeading title="Notifications">
            Stay up to date with your Toyota customer account.
          </CustomerPageHeading>
          <div className="customer-record-panel" data-reveal>
            <div className="customer-empty-row">You&apos;re all caught up.</div>
          </div>
        </>
      )}

      {view === "help" && (
        <>
          <CustomerPageHeading title="Help &amp; Support">
            Find help with your customer account and dealership services.
          </CustomerPageHeading>
          <div className="customer-help-grid" data-reveal>
            <article>
              <h2>Account Support</h2>
              <p>Get assistance with signing in and managing your account.</p>
              <button className="customer-text-link" onClick={() => onNavigate("unable-to-sign-in")}>
                Account access help
              </button>
            </article>
            <article>
              <h2>Contact Support</h2>
              <p>Send a message to your Toyota dealership.</p>
              <button className="customer-text-link" onClick={() => onNavigate("inquiries")}>
                Contact dealership
              </button>
            </article>
          </div>
        </>
      )}

      {view === "inquiries" && (
        <>
          <CustomerPageHeading title="My Inquiries">
            Review your messages and contact your dealership.
          </CustomerPageHeading>
          <div className="customer-inquiry-layout">
            <form className="customer-form-card" onSubmit={onSendInquiry} data-reveal>
              <h2>Send an Inquiry</h2>
              <TextInput
                label="Subject"
                placeholder="What can we help you with?"
                required
                defaultValue={inquirySubject}
              />
              <label className="customer-field">
                <span>Message</span>
                <textarea name="message" rows={5} placeholder="Enter your message" required />
              </label>
              {formMessage && <p className="customer-form-message" role="status">{formMessage}</p>}
              <button className="customer-primary-button" type="submit">Send Inquiry</button>
            </form>
            <div className="customer-record-panel" data-reveal>
              <h2>Previous Inquiries</h2>
              {inquiries.length === 0 ? (
                <div className="customer-empty-row">Your dealership inquiries will appear here.</div>
              ) : (
                inquiries.map((inquiry) => (
                  <article className="customer-inquiry-row" key={inquiry.id}>
                    <strong>{inquiry.subject}</strong>
                    <p>{inquiry.message}</p>
                  </article>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {view === "profile" && (
        <>
          <div className="customer-profile-title-band">
            <h1>My Account &amp; Profile</h1>
          </div>
          <div className="customer-profile-layout">
            <aside className="customer-profile-sidebar">
              <div className="customer-profile-summary">
                <span className="customer-avatar">{profileInitials}</span>
                <strong>
                  {[profile.firstName, profile.lastName].filter(Boolean).join(" ") || "Customer Account"}
                </strong>
                <small>Manage your account</small>
              </div>
              <nav aria-label="Account settings">
                <button className="customer-profile-active">Personal Information</button>
                <button
                  onClick={() => {
                    document.getElementById("customer-security")?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  Password &amp; Security
                </button>
                <button
                  onClick={() => {
                    document.getElementById("customer-preferences")?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  Preferences
                </button>
                <button onClick={() => onNavigate("notifications")}>Notifications</button>
                <button onClick={() => onNavigate("help")}>Help &amp; Support</button>
              </nav>
              <button className="customer-danger-link" onClick={() => onNavigate("login")}>
                Sign Out
              </button>
            </aside>
            <div className="customer-profile-content">
              <form
                className="customer-settings-card"
                onSubmit={onSaveProfile}
                onChange={onProfileChange}
                data-reveal
              >
                <div className="customer-panel-title">
                  <div>
                    <h2>Personal Information</h2>
                    <p>Update your personal details.</p>
                  </div>
                  <button className="customer-primary-button customer-button-small" type="submit">
                    Save Changes
                  </button>
                </div>
                <div className="customer-profile-fields">
                  <TextInput label="First Name" placeholder="First name" required defaultValue={profile.firstName} />
                  <TextInput label="Last Name" placeholder="Last name" required defaultValue={profile.lastName} />
                  <TextInput
                    label="Email Address"
                    type="email"
                    placeholder="Email address"
                    required
                    defaultValue={profile.email}
                  />
                  <TextInput
                    label="Phone Number"
                    type="tel"
                    placeholder="Phone number"
                    defaultValue={profile.phone}
                  />
                  <TextInput label="Date of Birth" type="date" defaultValue={profile.birthDate} />
                </div>
                {profileSaved && (
                  <p className="customer-form-message" role="status">Your profile has been updated.</p>
                )}
                {formMessage && <p className="customer-form-message" role="alert">{formMessage}</p>}
              </form>
              <form
                id="customer-security"
                className="customer-settings-card"
                onSubmit={onSavePassword}
                onChange={onSecurityChange}
                data-reveal
              >
                <div className="customer-panel-title">
                  <div>
                    <h2>Password &amp; Security</h2>
                    <p>Keep your account secure.</p>
                  </div>
                </div>
                <div className="customer-profile-fields">
                  <TextInput label="Current Password" type="password" placeholder="Enter current password" required />
                  <TextInput label="New Password" type="password" placeholder="Enter new password" required />
                  <TextInput
                    label="Confirm New Password"
                    type="password"
                    placeholder="Confirm new password"
                    required
                  />
                </div>
                <button className="customer-secondary-button" type="submit">Update Password</button>
                {securityMessage && (
                  <p className="customer-form-message" role="status">{securityMessage}</p>
                )}
              </form>
              <form
                id="customer-preferences"
                className="customer-settings-card"
                onSubmit={onSavePreferences}
                data-reveal
              >
                <div className="customer-panel-title">
                  <div>
                    <h2>Preferences</h2>
                    <p>Choose how you would like to hear from us.</p>
                  </div>
                  <button className="customer-secondary-button" type="submit">
                    Save Preferences
                  </button>
                </div>
                <label className="customer-checkbox">
                  <input
                    name="email-notifications"
                    type="checkbox"
                    checked={preferences.emailNotifications}
                    onChange={(event) => {
                      onUpdatePreferences({ emailNotifications: event.target.checked });
                    }}
                  />
                  Email notifications
                </label>
                <label className="customer-checkbox">
                  <input
                    name="sms-notifications"
                    type="checkbox"
                    checked={preferences.smsNotifications}
                    onChange={(event) => {
                      onUpdatePreferences({ smsNotifications: event.target.checked });
                    }}
                  />
                  SMS notifications
                </label>
                <label className="customer-field">
                  <span>Preferred Dealership</span>
                  <input
                    name="preferred-dealership"
                    value={preferences.dealership}
                    onChange={(event) => {
                      onUpdatePreferences({ dealership: event.target.value });
                    }}
                    placeholder="Select your preferred dealership"
                  />
                </label>
                {preferencesSaved && (
                  <p className="customer-form-message" role="status">
                    Your preferences have been saved.
                  </p>
                )}
                {formMessage && <p className="customer-form-message" role="alert">{formMessage}</p>}
              </form>
            </div>
          </div>
        </>
      )}
      <SiteFooter onNavigate={onNavigate} />
    </main>
  );
}
