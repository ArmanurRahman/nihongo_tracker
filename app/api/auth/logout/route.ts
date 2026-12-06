import { NextResponse } from "next/server";
import { getAccountSession, isSameOriginMutation } from "@/lib/auth";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  try {
    const session = await getAccountSession();
    session.destroy();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Unable to sign out.", error);
    return NextResponse.json({ error: "Unable to sign out." }, { status: 503 });
  }
}
