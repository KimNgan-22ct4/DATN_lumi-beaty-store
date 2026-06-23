const DEFAULT_DEV_BASE_URL = "http://localhost:3000";
// DATABASE_URL must always be set via .env or .env.local — no hardcoded credentials here.
// Example for local dev: postgresql://postgres:<password>@127.0.0.1:5432/lumi_beauty

function readEnv(name: string) {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function buildMissingEnvMessage(name: string, hint: string) {
  return `${name} environment variable is not set. ${hint}`;
}

export function getDatabaseUrl() {
  const configuredUrl = readEnv("DATABASE_URL");
  if (configuredUrl) return configuredUrl;

  throw new Error(
    buildMissingEnvMessage(
      "DATABASE_URL",
      "Set it in .env (local) or Railway Variables (production). " +
      "Example: postgresql://postgres:<password>@127.0.0.1:5432/lumi_beauty",
    ),
  );
}

export function getBaseUrl() {
  const configuredUrl = readEnv("NEXT_PUBLIC_BASE_URL");
  if (configuredUrl) return configuredUrl.replace(/\/+$/, "");

  if (process.env.NODE_ENV !== "production") {
    return DEFAULT_DEV_BASE_URL;
  }

  throw new Error(
    buildMissingEnvMessage(
      "NEXT_PUBLIC_BASE_URL",
      "Set it to your public Railway domain, for example https://lumi-beauty-store-production.up.railway.app.",
    ),
  );
}
