export type AuthMode = "live" | "demo" | "unavailable";

export function resolveAuthMode(
  hasSupabaseConfig: boolean,
  environment: string | undefined,
): AuthMode {
  if (hasSupabaseConfig) return "live";
  return environment === "production" ? "unavailable" : "demo";
}
