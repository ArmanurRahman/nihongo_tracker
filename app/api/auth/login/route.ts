import { NextResponse } from "next/server";
import { compare } from "bcryptjs";
import {
  getAccountSession,
  getAccountsCollection,
  isSameOriginMutation,
} from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || !("email" in body) || !("password" in body)) {
    return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password || email.length > 254 || password.length > 128) {
    return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
  }

  try {
    const accounts = await getAccountsCollection();
    const account = await accounts.findOne({ email });
    const passwordMatches = account ? await compare(password, account.passwordHash) : false;
    if (!account || !passwordMatches) {
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }

    const session = await getAccountSession();
    session.userId = account._id;
    session.email = account.email;
    await session.save();
    return NextResponse.json({ account: { email: account.email } });
  } catch (error) {
    console.error("Unable to sign in.", error);
    return NextResponse.json({ error: "Unable to sign in. Check the database and session configuration." }, { status: 503 });
  }
}
