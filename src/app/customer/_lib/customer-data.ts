export type CustomerView =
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

export type Vehicle = {
  name: string;
  category: string;
  description: string;
};

export type TestDriveRequest = {
  id: number;
  vehicle: string;
  date: string;
  time: string;
  dealership: string;
  phone: string;
};

export type CustomerInquiry = {
  id: number;
  subject: string;
  message: string;
};

export type CustomerProfile = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  birthDate: string;
};

export type DemoAccount = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
};

export type CustomerPreferences = {
  emailNotifications: boolean;
  smsNotifications: boolean;
  dealership: string;
};

export type StoredCustomerData = {
  savedNames: string[];
  testDrives: TestDriveRequest[];
  inquiries: CustomerInquiry[];
  profile: CustomerProfile;
  preferences: CustomerPreferences;
};

export const vehicles: Vehicle[] = [
  { name: "Camry", category: "Sedan", description: "A comfortable everyday drive." },
  { name: "Corolla", category: "Sedan", description: "Practical, efficient, and easy to drive." },
  { name: "Prius", category: "Hybrid", description: "Hybrid efficiency for every journey." },
  { name: "RAV4", category: "SUV", description: "Space and capability for the road ahead." },
  { name: "Tacoma", category: "Truck", description: "A truck built for work and weekends." },
];

export const vehicleCategories = Array.from(new Set(vehicles.map((vehicle) => vehicle.category)));

export const customerNavigation: { label: string; view: CustomerView }[] = [
  { label: "Home", view: "home" },
  { label: "Vehicles", view: "vehicles" },
  { label: "My test drives", view: "my-test-drives" },
  { label: "Saved vehicles", view: "saved-vehicles" },
  { label: "Inquiries", view: "inquiries" },
  { label: "Notifications", view: "notifications" },
  { label: "Help & support", view: "help" },
];

export const authViews: CustomerView[] = [
  "login",
  "create-account",
  "forgot-password",
  "reset-password",
  "account-created",
  "unable-to-sign-in",
];

export const publicCustomerViews: CustomerView[] = ["vehicles", "vehicle-details"];

export const emptyCustomerData: StoredCustomerData = {
  savedNames: [],
  testDrives: [],
  inquiries: [],
  profile: { firstName: "", lastName: "", email: "", phone: "", birthDate: "" },
  preferences: { emailNotifications: true, smsNotifications: false, dealership: "" },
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

let cachedCustomerData: StoredCustomerData | null = null;
const customerDataSubscribers = new Set<() => void>();

export function getCustomerDataSnapshot(): StoredCustomerData {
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
            ? data.savedNames.filter(
                (name): name is string =>
                  typeof name === "string" && vehicles.some((vehicle) => vehicle.name === name),
              )
            : [],
          testDrives: Array.isArray(data.testDrives) ? data.testDrives.filter(isTestDrive) : [],
          inquiries: Array.isArray(data.inquiries) ? data.inquiries.filter(isInquiry) : [],
          profile: isCustomerProfile(data.profile) ? data.profile : emptyCustomerData.profile,
          preferences: isCustomerPreferences(data.preferences)
            ? data.preferences
            : emptyCustomerData.preferences,
        };
      }
    } catch (error) {
      console.error("Could not load saved customer portal data.", error);
      cachedCustomerData = emptyCustomerData;
    }
  }
  return cachedCustomerData;
}

export function subscribeToCustomerData(listener: () => void) {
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

export function updateCustomerData(
  updater: (current: StoredCustomerData) => StoredCustomerData,
) {
  const next = updater(getCustomerDataSnapshot());
  window.localStorage.setItem("toyota-customer-demo", JSON.stringify(next));
  cachedCustomerData = next;
  customerDataSubscribers.forEach((listener) => listener());
}
