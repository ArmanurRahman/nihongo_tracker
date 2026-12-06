import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { ObjectId } from "mongodb";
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
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (password.length < 12 || password.length > 128) {
    return NextResponse.json({ error: "Use a password between 12 and 128 characters." }, { status: 400 });
  }

  try {
    const session = await getAccountSession();
    const accounts = await getAccountsCollection();
    await accounts.createIndex({ email: 1 }, { unique: true });
    const userId = new ObjectId().toHexString();
    const passwordHash = await hash(password, 12);
    await accounts.insertOne({ _id: userId, email, passwordHash, createdAt: new Date() });
    session.userId = userId;
    session.email = email;
    await session.save();
    return NextResponse.json({ account: { email } }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }
    console.error("Unable to create account.", error);
    return NextResponse.json(
      { error: "Unable to create your account. Check the MongoDB and session configuration." },
      { status: 503 },
    );
  }
}
