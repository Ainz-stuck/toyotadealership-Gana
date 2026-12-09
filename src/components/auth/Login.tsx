import { useState } from "react";
import type { FormEvent } from "react";
import {
  DEMO_ROLE_TITLES,
  DEPARTMENTS,
  type Department,
} from "@/lib/config/roles";
import {
  authUnavailable,
  live,
  staffSignIn,
  type StaffUser,
} from "@/lib/supabase/client";

export default function Login({
  onLogin,
  initialError = "",
}: {
  onLogin: (user: StaffUser) => void;
  initialError?: string;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [department, setDepartment] = useState<Department>("Management");
  const [error, setError] = useState(initialError);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and password to continue.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      if (live) {
        onLogin(await staffSignIn(email.trim(), password));
      } else {
        const name = email.split("@")[0].split(/[._-]/)[0];
        onLogin({
          name: name.charAt(0).toUpperCase() + name.slice(1),
          role: DEMO_ROLE_TITLES[department],
          department,
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  if (authUnavailable) {
    return (
      <main className="login-screen">
        <div className="bezel-shell login-bezel">
          <section
            className="bezel-core login-card"
            aria-labelledby="login-unavailable-title"
          >
            <div className="login-brand">
              <span className="toyota-mark">T</span>
              <span>
                TOYOTA <small>DEALER MANAGEMENT SYSTEM</small>
              </span>
            </div>
            <div className="login-heading">
              <span className="eyebrow">Administrator access</span>
              <h1 id="login-unavailable-title">Sign-in unavailable</h1>
              <p className="login-intro">
                Administrator sign-in is not configured for this deployment.
              </p>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="login-screen">
      <div className="bezel-shell login-bezel">
        <form
          className="bezel-core login-card"
          onSubmit={submit}
          aria-busy={submitting}
          aria-labelledby="login-title"
        >
          <div className="login-brand">
            <span className="toyota-mark">T</span>
            <span>
              TOYOTA <small>DEALER MANAGEMENT SYSTEM</small>
            </span>
          </div>
          <div className="login-heading">
            <span className="eyebrow">Administrator access</span>
            <h1 id="login-title">Sign in</h1>
            <p className="login-intro">
              Use your dealership staff account to continue.
            </p>
          </div>
          <label className="form-field">
            <span>Email address</span>
            <input
              autoComplete="email"
              type="email"
              value={email}
              disabled={submitting}
              onChange={(event) => {
                setEmail(event.target.value);
                setError("");
              }}
              placeholder="Enter your email"
              aria-describedby={error ? "login-error" : undefined}
              required
            />
          </label>
          <label className="form-field">
            <span>Password</span>
            <input
              autoComplete="current-password"
              type="password"
              value={password}
              disabled={submitting}
              onChange={(event) => {
                setPassword(event.target.value);
                setError("");
              }}
              placeholder="Enter your password"
              aria-describedby={error ? "login-error" : undefined}
              required
            />
          </label>
          {!live && (
            <label className="form-field">
              <span>Department (demo preview)</span>
              <select
                value={department}
                disabled={submitting}
                onChange={(event) =>
                  setDepartment(event.target.value as Department)
                }
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </label>
          )}
          {error && (
            <p id="login-error" className="form-error" role="alert">
              {error}
            </p>
          )}
          <button
            className="button button-primary cta-pill login-submit"
            type="submit"
            disabled={submitting}
          >
            <span>{submitting ? "Signing in..." : "Sign in"}</span>
            <span
              className="cta-pill-icon login-submit-icon"
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M5 12h14m-6-6 6 6-6 6" />
              </svg>
            </span>
          </button>
        </form>
      </div>
    </main>
  );
}
