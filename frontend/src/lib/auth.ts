import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";

const SESSION_COOKIE = "lumi_beauty_session";
const GUEST_COOKIE = "lumi_guest";

type SessionPayload = {
  userId: string;
  role: string;
  email: string;
  name: string;
};

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "AUTH_SECRET environment variable is not set. " +
        "Set it to a random 32+ character string in Railway Variables or .env.local for production."
      );
    }
    // Warn once in development — do not use this string in production.
    if (!process.env._WARNED_AUTH_SECRET) {
      console.warn(
        "[Lumi Beauty] AUTH_SECRET is not set. " +
        "Add it to .env.local to avoid security risk in production.\n" +
        "Example: AUTH_SECRET=$(openssl rand -base64 32)"
      );
      process.env._WARNED_AUTH_SECRET = "1";
    }
    return new TextEncoder().encode("dev-only-lumi-beauty-fallback-do-not-use-in-production");
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(getSecret());
}

export async function readSessionToken() {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE)?.value;
  if (!raw) return null;

  try {
    const verified = await jwtVerify(raw, getSecret());
    return verified.payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export async function getCurrentUser() {
  const session = await readSessionToken();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: BigInt(session.userId) },
  });

  if (!user || !user.isActive) return null;

  return user;
}

/**
 * Guard for authenticated pages and actions.
 *
 * SECURITY: always re-fetches the user from the DB, so account deactivation
 * (isActive=false) takes effect immediately — no session invalidation needed.
 *
 * @throws Redirects to /login if unauthenticated or inactive.
 */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * Guard for admin-only pages and actions.
 *
 * SECURITY MODEL:
 *  This function ALWAYS re-queries the database — it does NOT trust the
 *  role stored in the JWT cookie. If an admin's role is changed to "customer"
 *  in the DB (or their account is deactivated), they lose admin access
 *  immediately on the next request — no session invalidation needed.
 *
 *  JWT role is used only as an optimization to avoid a DB round-trip for the
 *  common case (the JWT passes `readSessionToken` validation), but the DB
 *  is always the source of truth for authorization decisions.
 *
 * @throws Redirects to /login?redirect=/admin if unauthenticated or not an admin.
 */
export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/login?redirect=/admin");
  return user;
}

export async function persistSession(payload: SessionPayload) {
  const token = await createSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function readGuestToken() {
  const cookieStore = await cookies();
  return cookieStore.get(GUEST_COOKIE)?.value ?? null;
}

export async function ensureGuestToken() {
  const cookieStore = await cookies();
  const existing = cookieStore.get(GUEST_COOKIE)?.value;
  if (existing) return existing;

  const guestToken = crypto.randomUUID();
  cookieStore.set(GUEST_COOKIE, guestToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return guestToken;
}

export async function getAuthContext() {
  const [user, guestToken] = await Promise.all([
    getCurrentUser(),
    readGuestToken(),
  ]);

  return {
    user,
    guestToken,
  };
}

export type UserAddress = {
  id: bigint;
  label: string | null;
  firstName: string;
  lastName: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  state: string | null;
  addressLine1: string;
  addressLine2: string | null;
};

export async function getUserWithAddress(userId: bigint) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });
  if (!user) return null;

  const addresses = await prisma.address.findMany({
    where: { userId, isDefault: true },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });

  const defaultAddr = addresses[0] ?? null;

  return { user, defaultAddr };
}
