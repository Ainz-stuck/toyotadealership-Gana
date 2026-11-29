import type { FormEventHandler } from "react";
import { AuthLayout, TextInput } from "./CustomerChrome";
import type { CustomerView } from "../_lib/customer-data";

type Props = {
  view: CustomerView;
  formMessage: string;
  onNavigate: (next: CustomerView) => void;
  onSignIn: FormEventHandler<HTMLFormElement>;
  onCreateAccount: FormEventHandler<HTMLFormElement>;
  onRecoverAccount: FormEventHandler<HTMLFormElement>;
  onResetPassword: FormEventHandler<HTMLFormElement>;
};

export default function CustomerAuthViews({
  view,
  formMessage,
  onNavigate,
  onSignIn,
  onCreateAccount,
  onRecoverAccount,
  onResetPassword,
}: Props) {
  return (
    <AuthLayout>
      {view === "login" && (
        <>
          <p className="customer-eyebrow customer-red">CUSTOMER ACCOUNT</p>
          <h2>Welcome back</h2>
          <p className="customer-auth-intro">
            Sign in to continue to your Toyota customer account.
          </p>
          <form className="customer-form" onSubmit={onSignIn}>
            <TextInput
              label="Email Address"
              type="email"
              placeholder="Enter your email address"
              required
            />
            <div className="customer-password-heading">
              <span>Password</span>
              <button type="button" onClick={() => onNavigate("forgot-password")}>
                Forgot Password?
              </button>
            </div>
            <label className="customer-field">
              <input
                name="password"
                aria-label="Password"
                type="password"
                placeholder="Enter your password"
                required
              />
            </label>
            <label className="customer-checkbox">
              <input type="checkbox" /> Remember me on this device
            </label>
            {formMessage && <p className="customer-form-message" role="status">{formMessage}</p>}
            <button className="customer-primary-button" type="submit">
              Sign in to Your Account
            </button>
          </form>
          <div className="customer-auth-divider"><span>New to Toyota?</span></div>
          <p className="customer-auth-linkline">
            Don&apos;t have an account?{" "}
            <button onClick={() => onNavigate("create-account")}>Create an account</button>
          </p>
          <p className="customer-legal-copy">
            By continuing, you acknowledge the Toyota Dealership Privacy Policy and Terms
            &amp; Conditions.
          </p>
        </>
      )}

      {view === "create-account" && (
        <>
          <p className="customer-eyebrow customer-red">CUSTOMER REGISTRATION</p>
          <h2>Create Your Account</h2>
          <p className="customer-auth-intro">
            Create an account to stay connected with your Toyota dealership.
          </p>
          <form className="customer-form customer-form-compact" onSubmit={onCreateAccount}>
            <TextInput label="Full Name" placeholder="Enter your full name" required />
            <TextInput
              label="Email Address"
              type="email"
              placeholder="Enter your email address"
              required
            />
            <TextInput
              label="Phone Number"
              type="tel"
              placeholder="Enter your phone number"
              required
            />
            <TextInput label="Password" type="password" placeholder="Create a password" required />
            <TextInput
              label="Confirm Password"
              type="password"
              placeholder="Confirm your password"
              required
            />
            {formMessage && <p className="customer-form-message" role="alert">{formMessage}</p>}
            <label className="customer-checkbox">
              <input type="checkbox" required /> I agree to the Privacy Policy and Terms &amp;
              Conditions
            </label>
            <button className="customer-primary-button" type="submit">
              Create Your Account
            </button>
          </form>
          <p className="customer-auth-linkline">
            Already have an account? <button onClick={() => onNavigate("login")}>Sign in</button>
          </p>
        </>
      )}

      {view === "forgot-password" && (
        <>
          <p className="customer-eyebrow customer-red">ACCOUNT RECOVERY</p>
          <h2>Forgot Password?</h2>
          <p className="customer-auth-intro">
            Enter your registered email address and we&apos;ll send you instructions to reset
            your password.
          </p>
          <div className="customer-info-banner">
            <strong>Account Recovery</strong>
            <span>Use the email address linked to your Toyota customer account.</span>
          </div>
          <form className="customer-form" onSubmit={onRecoverAccount}>
            <TextInput
              label="Registered Email Address"
              type="email"
              placeholder="Enter your registered email"
              required
            />
            {formMessage && <p className="customer-form-message" role="alert">{formMessage}</p>}
            <button className="customer-primary-button" type="submit">
              Continue to Password Recovery
            </button>
          </form>
          <p className="customer-auth-linkline">
            Remember your password? <button onClick={() => onNavigate("login")}>Back to Login</button>
          </p>
        </>
      )}

      {view === "reset-password" && (
        <>
          <p className="customer-eyebrow customer-red">PASSWORD RECOVERY</p>
          <h2>Reset Your Password</h2>
          <p className="customer-auth-intro">
            Choose a new password for your Toyota customer account.
          </p>
          <form className="customer-form" onSubmit={onResetPassword}>
            <TextInput
              label="New Password"
              type="password"
              placeholder="Enter a new password"
              required
            />
            <TextInput
              label="Confirm New Password"
              type="password"
              placeholder="Confirm your new password"
              required
            />
            {formMessage && <p className="customer-form-message" role="alert">{formMessage}</p>}
            <button className="customer-primary-button" type="submit">Reset Password</button>
          </form>
          <p className="customer-auth-linkline">
            Remember your password? <button onClick={() => onNavigate("login")}>Back to Login</button>
          </p>
        </>
      )}

      {view === "account-created" && (
        <>
          <p className="customer-eyebrow customer-green">SUCCESS STATE</p>
          <h2>Account Created</h2>
          <p className="customer-auth-intro">
            Your customer registration has been successfully completed.
          </p>
          <div className="customer-success-banner">
            <strong>Registration Successful</strong>
            <span>Your account has been created.</span>
          </div>
          <div className="customer-info-banner">
            <strong>Customer Account</strong>
            <span>Your account is ready.</span>
          </div>
          <button className="customer-primary-button" onClick={() => onNavigate("login")}>
            Continue to Login
          </button>
        </>
      )}

      {view === "unable-to-sign-in" && (
        <>
          <p className="customer-eyebrow customer-red">ACCOUNT ACCESS</p>
          <h2>Unable to Sign In</h2>
          <p className="customer-auth-intro">
            Check your email and password, or reset your password to regain access to your account.
          </p>
          <div className="customer-error-banner">
            <strong>We couldn&apos;t verify your sign-in details.</strong>
            <span>Please try again or recover your account.</span>
          </div>
          <button className="customer-primary-button" onClick={() => onNavigate("login")}>
            Try Again
          </button>
          <p className="customer-auth-linkline">
            Need to reset your password?{" "}
            <button onClick={() => onNavigate("forgot-password")}>Recover account</button>
          </p>
        </>
      )}
    </AuthLayout>
  );
}
