import assert from "node:assert/strict";
import test from "node:test";
import { resolveAuthMode } from "../src/lib/supabase/auth-mode.ts";

test("configured Supabase is used in production", () => {
  assert.equal(resolveAuthMode(true, "production"), "live");
});

test("missing Supabase configuration fails closed in production", () => {
  assert.equal(resolveAuthMode(false, "production"), "unavailable");
});

test("missing Supabase configuration uses demo mode outside production", () => {
  assert.equal(resolveAuthMode(false, "development"), "demo");
});
