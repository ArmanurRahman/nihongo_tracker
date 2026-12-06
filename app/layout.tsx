import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JLPT N2 — Your six-month study roadmap",
  description:
    "A focused, six-month JLPT N2 study plan with daily routines, weekly targets, and a progress tracker.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
