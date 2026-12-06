import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import { getCollection } from "@/lib/mongodb";

export type AccountSession = {
  userId?: string;
  email?: string;
};

type AccountDocument = {
  _id: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
};

function getSessionOptions(): SessionOptions {
  const password = process.env.SESSION_SECRET;
  if (!password || password.length < 32) {
    throw new Error("SESSION_SECRET must be set to a random value at least 32 characters long.");
  }
  return {
    password,
    cookieName: "jlpt_n2_session",
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    },
  };
}

export async function getAccountSession() {
  return getIronSession<AccountSession>(await cookies(), getSessionOptions());
}

export async function getAuthenticatedAccount() {
  const session = await getAccountSession();
  if (!session.userId || !session.email) return null;
  return { userId: session.userId, email: session.email };
}

export async function resolveAccountSession() {
  try {
    return { ok: true as const, account: await getAuthenticatedAccount() };
  } catch (error) {
    console.error("Unable to resolve account session.", error);
    return { ok: false as const, account: null };
  }
}

export async function getAccountsCollection() {
  return getCollection<AccountDocument>("accounts");
}

export function isSameOriginMutation(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const originUrl = new URL(origin);
    if (originUrl.protocol !== "http:" && originUrl.protocol !== "https:") return false;

    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const host = forwardedHost || request.headers.get("host") || new URL(request.url).host;
    const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const protocol = forwardedProtocol
      ? `${forwardedProtocol.replace(/:$/, "")}:`
      : new URL(request.url).protocol;

    return originUrl.host === host && originUrl.protocol === protocol;
  } catch {
    return false;
  }
}
