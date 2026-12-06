import { NextResponse } from "next/server";
import { resolveAccountSession } from "@/lib/auth";

export async function GET() {
  const session = await resolveAccountSession();
  if (!session.ok) return NextResponse.json({ error: "Account session is not configured. Set SESSION_SECRET and try again." }, { status: 503 });
  return NextResponse.json({
    account: session.account
      ? { userId: session.account.userId, email: session.account.email }
      : null,
  });
}
