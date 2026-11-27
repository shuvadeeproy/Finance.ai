import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Welth — AI Personal Finance Platform",
  description:
    "Full-stack AI finance platform powered by Next.js, Prisma, PostgreSQL, Plaid, Groq Llama 3, OCR, per-user Edge caching, and serverless cron workflows.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#070b14] text-slate-100 antialiased">{children}</body>
    </html>
  );
}
