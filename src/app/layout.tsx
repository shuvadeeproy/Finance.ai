import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Welth — AI Personal Finance Platform",
  description:
    "An AI-powered financial management platform that helps you track, analyze, and optimize your spending with real-time insights, automated budgeting, and smart receipt scanning.",
  openGraph: {
    title: "Welth — AI Personal Finance Platform",
    description:
      "Track, analyze, and optimize your spending with AI-powered insights and automated budgeting.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#09090b] text-zinc-100 antialiased">
        {children}
      </body>
    </html>
  );
}
