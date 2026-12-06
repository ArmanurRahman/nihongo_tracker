"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Account = { email: string };

export default function AccountNav() {
  const [account, setAccount] = useState<Account | null>(null);

  useEffect(() => {
    fetch("/api/auth/session")
      .then(async (response) => {
        if (!response.ok) return;
        const result = await response.json();
        setAccount(result.account);
      })
      .catch((error: unknown) => console.error("Unable to load account details.", error));
  }, []);

  async function signOut() {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (!response.ok) {
      console.error("Unable to sign out.", await response.text());
      return;
    }
    window.location.assign("/login");
  }

  return account ? (
    <div className="account-nav">
      <span className="account-email">{account.email}</span>
      <button type="button" onClick={signOut}>Sign out</button>
    </div>
  ) : (
    <Link className="topbar-link" href="/login">Sign in</Link>
  );
}
