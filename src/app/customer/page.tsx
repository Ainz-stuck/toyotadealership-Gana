"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import CustomerAuthViews from "./_components/CustomerAuthViews";
import CustomerPortalViews from "./_components/CustomerPortalViews";
import { SiteFooter, SiteHeader } from "./_components/CustomerChrome";
import {
  authViews,
  emptyCustomerData,
  getCustomerDataSnapshot,
  subscribeToCustomerData,
  updateCustomerData,
  vehicles,
  publicCustomerViews,
} from "./_lib/customer-data";
import type {
  CustomerPreferences,
  CustomerView,
  DemoAccount,
  StoredCustomerData,
  Vehicle,
} from "./_lib/customer-data";
import { useRevealObserver } from "../_lib/use-reveal-observer";

export default function CustomerPortalPage() {
  const [view, setView] = useState<CustomerView>("login");
  const customerData = useSyncExternalStore(
    subscribeToCustomerData,
    getCustomerDataSnapshot,
    () => emptyCustomerData,
  );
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

  useRevealObserver(view);

  useEffect(() => {
    function syncViewFromLocation() {
      const requestedView = new URLSearchParams(window.location.search).get("view");
      const knownViews: CustomerView[] = [
        "login",
        "create-account",
        "forgot-password",
        "reset-password",
        "account-created",
        "unable-to-sign-in",
        "home",
        "vehicles",
        "vehicle-details",
        "book-test-drive",
        "my-test-drives",
        "saved-vehicles",
        "notifications",
        "help",
        "inquiries",
        "profile",
      ];
      const nextView = knownViews.includes(requestedView as CustomerView)
        ? requestedView as CustomerView
        : "login";

      if (
        !account
        && !authViews.includes(nextView)
        && !publicCustomerViews.includes(nextView)
      ) {
        setView("login");
        setFormMessage("Sign in to access your customer account.");
        const url = new URL(window.location.href);
        url.searchParams.delete("view");
        window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
        return;
      }

      setView(nextView);
    }

    syncViewFromLocation();
    window.addEventListener("popstate", syncViewFromLocation);
    return () => window.removeEventListener("popstate", syncViewFromLocation);
  }, [account]);

  function navigate(next: CustomerView) {
    const needsAccount = !authViews.includes(next) && !publicCustomerViews.includes(next);
    const blocked = needsAccount && !account;
    const destination = blocked ? "login" : next;
    setFormMessage(blocked ? "Sign in to access your customer account." : "");
    setView(destination);
    const url = new URL(window.location.href);
    if (destination === "login") url.searchParams.delete("view");
    else url.searchParams.set("view", destination);
    window.history.pushState(
      { view: destination },
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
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
      profile: {
        ...current.profile,
        firstName: account.firstName,
        lastName: account.lastName,
        email: account.email,
        phone: account.phone,
      },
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
    const email = String(
      new FormData(event.currentTarget).get("registered-email-address") ?? "",
    )
      .trim()
      .toLowerCase();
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

  function updatePreferences(updates: Partial<CustomerPreferences>) {
    saveCustomerData((current) => ({
      ...current,
      preferences: { ...current.preferences, ...updates },
    }));
    setPreferencesSaved(false);
  }

  function cancelTestDrive(id: number) {
    saveCustomerData((current) => ({
      ...current,
      testDrives: current.testDrives.filter((item) => item.id !== id),
    }));
  }

  function toggleSaved(name: string) {
    if (!account) {
      navigate("login");
      setFormMessage("Sign in to save vehicles.");
      return;
    }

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
    setAccount((current) =>
      current
        ? {
            ...current,
            firstName: updatedProfile.firstName,
            lastName: updatedProfile.lastName,
            email: updatedProfile.email.trim().toLowerCase(),
            phone: updatedProfile.phone,
          }
        : current,
    );
    setProfileSaved(true);
  }

  const filteredVehicles = vehicles.filter((vehicle) => {
    const matchesSearch = `${vehicle.name} ${vehicle.category}`
      .toLowerCase()
      .includes(vehicleSearch.trim().toLowerCase());
    const matchesCategory = vehicleCategory === "All vehicles" || vehicle.category === vehicleCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="customer-site">
      <SiteHeader
        view={view}
        isAuthenticated={Boolean(account)}
        onNavigate={navigate}
      />
      {authViews.includes(view) ? (
        <>
          <CustomerAuthViews
            view={view}
            formMessage={formMessage}
            onNavigate={navigate}
            onSignIn={signIn}
            onCreateAccount={createAccount}
            onRecoverAccount={recoverAccount}
            onResetPassword={resetPassword}
          />
          <SiteFooter onNavigate={navigate} />
        </>
      ) : (
        <CustomerPortalViews
          view={view}
          profile={profile}
          preferences={preferences}
          testDrives={testDrives}
          inquiries={inquiries}
          selectedVehicle={selectedVehicle}
          filteredVehicles={filteredVehicles}
          savedNames={savedNames}
          formMessage={formMessage}
          securityMessage={securityMessage}
          profileSaved={profileSaved}
          preferencesSaved={preferencesSaved}
          vehicleSearch={vehicleSearch}
          vehicleCategory={vehicleCategory}
          inquirySubject={inquirySubject}
          onNavigate={navigate}
          onChooseVehicle={chooseVehicle}
          onToggleSaved={toggleSaved}
          onCancelTestDrive={cancelTestDrive}
          onUpdatePreferences={updatePreferences}
          onProfileChange={() => {
            setProfileSaved(false);
            setFormMessage("");
          }}
          onSecurityChange={() => setSecurityMessage("")}
          onVehicleSearchChange={setVehicleSearch}
          onVehicleCategoryChange={setVehicleCategory}
          onInquirySubjectChange={setInquirySubject}
          onBookTestDrive={bookTestDrive}
          onSendInquiry={sendInquiry}
          onSaveProfile={saveProfile}
          onSavePassword={savePassword}
          onSavePreferences={savePreferences}
        />
      )}
    </div>
  );
}
