import { useState } from "react";
import type { FormEvent } from "react";
import { live, staffSignIn, type StaffUser } from "@/app/_lib/dealership-live";

export default function Login({
  onLogin,
}: {
  onLogin: (user: StaffUser) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and password to continue.");
      return;
    }

    if (live) {
      try {
        onLogin(await staffSignIn(email.trim(), password));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not sign in.");
      }
      return;
    }

    const name = email.split("@")[0].split(/[._-]/)[0];
    onLogin({ name: name.charAt(0).toUpperCase() + name.slice(1), role: "Demo user" });
  }

  return (
    <main className="login-screen">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand">
          <span className="toyota-mark">T</span>
          <span>
            TOYOTA <small>DEALER MANAGEMENT SYSTEM</small>
          </span>
        </div>
        <h1>Sign in</h1>
        <p className="login-intro">Enter your account details to continue.</p>
        <label className="form-field">
          <span>Email address</span>
          <input
            autoComplete="username"
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError("");
            }}
            placeholder="Enter your email"
            required
          />
        </label>
        <label className="form-field">
          <span>Password</span>
          <input
            autoComplete="current-password"
            type="password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setError("");
            }}
            placeholder="Enter your password"
            required
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button button-primary login-submit" type="submit">
          Sign in
        </button>
      </form>
    </main>
  );
}
