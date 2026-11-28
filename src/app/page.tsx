import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Globe,
  Layers,
  LayoutDashboard,
  Receipt,
  RefreshCw,
  Shield,
  Sparkles,
  Star,
  TrendingUp,
  Zap,
} from "lucide-react";
import { getSessionFromCookies } from "@/lib/auth";

const STATS = [
  { value: "50K+", label: "Active Users" },
  { value: "$2B+", label: "Transactions Tracked" },
  { value: "99.9%", label: "Uptime Guarantee" },
  { value: "4.9/5", label: "User Rating" },
];

const FEATURES = [
  {
    icon: BarChart3,
    title: "Advanced Analytics",
    description:
      "Get detailed insights into your spending patterns with AI-powered analytics and beautiful visualizations.",
  },
  {
    icon: Receipt,
    title: "Smart Receipt Scanner",
    description:
      "Snap a photo of any receipt and our AI instantly extracts and categorizes the transaction details.",
  },
  {
    icon: TrendingUp,
    title: "Budget Intelligence",
    description:
      "Set smart budgets that learn from your habits. Get real-time alerts when you're approaching limits.",
  },
  {
    icon: Globe,
    title: "Multi-Account Support",
    description:
      "Connect all your bank accounts, credit cards, and investments in one unified dashboard.",
  },
  {
    icon: RefreshCw,
    title: "Automated Workflows",
    description:
      "Recurring transactions, monthly reports, and budget alerts — all handled automatically in the background.",
  },
  {
    icon: Shield,
    title: "Bank-Grade Security",
    description:
      "AES-256-GCM encryption, secure token storage, and enterprise-level infrastructure to protect your data.",
  },
];

const HOW_IT_WORKS = [
  {
    step: "1",
    title: "Create Your Account",
    description:
      "Sign up in seconds and connect your bank accounts securely through Plaid integration.",
  },
  {
    step: "2",
    title: "Track & Categorize",
    description:
      "Our AI automatically categorizes your transactions and scans receipts to keep everything organized.",
  },
  {
    step: "3",
    title: "Get Smart Insights",
    description:
      "Receive personalized financial insights, budget recommendations, and spending alerts powered by AI.",
  },
];

const TESTIMONIALS = [
  {
    name: "Sarah Chen",
    role: "Startup Founder",
    avatar: "SC",
    rating: 5,
    text: "Welth has completely transformed how I manage my business and personal finances. The AI insights are incredibly accurate.",
  },
  {
    name: "Alex Rivera",
    role: "Freelance Designer",
    avatar: "AR",
    rating: 5,
    text: "The receipt scanning feature saves me hours every month. I just snap a photo and everything is categorized automatically.",
  },
  {
    name: "Michael Park",
    role: "Software Engineer",
    avatar: "MP",
    rating: 5,
    text: "I love the multi-account view. Seeing all my accounts in one place with real-time insights is a game changer.",
  },
  {
    name: "Emily Watson",
    role: "Marketing Director",
    avatar: "EW",
    rating: 5,
    text: "The automated budget alerts have helped me save over $500/month. This app pays for itself many times over.",
  },
  {
    name: "David Kim",
    role: "Financial Analyst",
    avatar: "DK",
    rating: 5,
    text: "As someone who works in finance, I'm impressed by the depth of analytics. The AI-powered categorization is spot on.",
  },
  {
    name: "Lisa Thompson",
    role: "Small Business Owner",
    avatar: "LT",
    rating: 5,
    text: "Managing business expenses used to be a nightmare. Welth made it effortless with smart automation and clear reports.",
  },
];

export default async function HomePage() {
  const session = await getSessionFromCookies();

  return (
    <div className="min-h-screen bg-[#09090b] text-white">
      {/* Decorative grid background */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
          }}
        />
        <div className="absolute left-1/2 top-0 h-[600px] w-[800px] -translate-x-1/2 rounded-full bg-gradient-to-b from-blue-500/20 via-purple-500/10 to-transparent blur-3xl" />
      </div>

      {/* ─── HEADER / NAV ─── */}
      <header className="sticky top-0 z-50 border-b border-white/5 bg-[#09090b]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 font-bold text-white shadow-lg shadow-blue-500/25">
              W
            </div>
            <span className="text-xl font-bold tracking-tight">Welth</span>
          </Link>

          <nav className="hidden items-center gap-8 md:flex">
            <a href="#features" className="text-sm text-zinc-400 transition hover:text-white">
              Features
            </a>
            <a href="#how-it-works" className="text-sm text-zinc-400 transition hover:text-white">
              How It Works
            </a>
            <a href="#testimonials" className="text-sm text-zinc-400 transition hover:text-white">
              Testimonials
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {session ? (
              <Link
                href="/dashboard"
                className="flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-zinc-900 shadow-lg transition hover:bg-zinc-100"
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/dashboard"
                  className="hidden text-sm font-medium text-zinc-400 transition hover:text-white sm:block"
                >
                  Sign In
                </Link>
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-zinc-900 shadow-lg transition hover:bg-zinc-100"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* ─── HERO ─── */}
        <section className="mx-auto max-w-7xl px-4 pb-16 pt-20 text-center sm:px-6 sm:pt-28 lg:pt-36">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-4 py-1.5 text-sm text-blue-300">
            <Sparkles className="h-4 w-4" />
            AI-Powered Financial Intelligence
          </div>

          <h1 className="mx-auto max-w-4xl text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
            Manage Your Finances{" "}
            <span className="bg-gradient-to-r from-blue-400 via-blue-500 to-purple-500 bg-clip-text text-transparent">
              with AI Precision
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-zinc-400 sm:text-lg">
            An AI-powered financial management platform that helps you track, analyze,
            and optimize your spending with real-time insights, automated budgeting,
            and smart receipt scanning.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 rounded-lg bg-white px-8 py-3.5 text-base font-semibold text-zinc-900 shadow-xl shadow-white/10 transition hover:bg-zinc-100"
            >
              Get Started Free
              <ArrowRight className="h-5 w-5" />
            </Link>
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 rounded-lg border border-zinc-700 bg-zinc-900/50 px-8 py-3.5 text-base font-semibold text-zinc-300 backdrop-blur transition hover:border-zinc-600 hover:bg-zinc-800/80"
            >
              <Zap className="h-5 w-5 text-blue-400" />
              Watch Demo
            </Link>
          </div>

          {/* Dashboard preview mockup */}
          <div className="relative mx-auto mt-16 max-w-5xl">
            <div className="absolute -inset-4 rounded-3xl bg-gradient-to-r from-blue-500/20 via-purple-500/15 to-blue-500/20 blur-2xl" />
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/90 p-1 shadow-2xl shadow-blue-500/10">
              <div className="rounded-xl bg-gradient-to-b from-zinc-800/90 to-zinc-900/90">
                {/* Mock dashboard top bar */}
                <div className="flex items-center gap-2 border-b border-white/5 px-4 py-3">
                  <div className="h-3 w-3 rounded-full bg-red-400/80" />
                  <div className="h-3 w-3 rounded-full bg-yellow-400/80" />
                  <div className="h-3 w-3 rounded-full bg-green-400/80" />
                  <div className="ml-4 flex-1 rounded-md bg-zinc-700/50 py-1.5 text-center text-xs text-zinc-500">
                    welth.ai/dashboard
                  </div>
                </div>
                {/* Mock dashboard content */}
                <div className="grid gap-4 p-6 md:grid-cols-4">
                  <div className="rounded-xl border border-white/5 bg-zinc-800/50 p-4">
                    <div className="text-xs text-zinc-500">Total Balance</div>
                    <div className="mt-1 text-xl font-bold text-white">$52,730.45</div>
                    <div className="mt-1 text-xs text-emerald-400">↑ +12.4% this month</div>
                  </div>
                  <div className="rounded-xl border border-white/5 bg-zinc-800/50 p-4">
                    <div className="text-xs text-zinc-500">Monthly Income</div>
                    <div className="mt-1 text-xl font-bold text-emerald-400">+$10,548.00</div>
                    <div className="mt-1 text-xs text-zinc-500">From 3 sources</div>
                  </div>
                  <div className="rounded-xl border border-white/5 bg-zinc-800/50 p-4">
                    <div className="text-xs text-zinc-500">Monthly Expenses</div>
                    <div className="mt-1 text-xl font-bold text-rose-400">-$3,071.36</div>
                    <div className="mt-1 text-xs text-zinc-500">12 categories</div>
                  </div>
                  <div className="rounded-xl border border-white/5 bg-zinc-800/50 p-4">
                    <div className="text-xs text-zinc-500">Budget Status</div>
                    <div className="mt-1 text-xl font-bold text-amber-400">72%</div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-700">
                      <div className="h-full w-[72%] rounded-full bg-gradient-to-r from-amber-500 to-amber-400" />
                    </div>
                  </div>
                </div>
                <div className="grid gap-4 px-6 pb-6 md:grid-cols-2">
                  <div className="rounded-xl border border-white/5 bg-zinc-800/50 p-4">
                    <div className="mb-3 text-sm font-medium text-zinc-300">Spending Breakdown</div>
                    <div className="flex items-end gap-1.5 h-28">
                      {[65, 45, 80, 55, 70, 40, 90, 60, 75, 50, 85, 45].map((h, i) => (
                        <div key={i} className="flex-1 rounded-t bg-gradient-to-t from-blue-500/50 to-blue-400/80" style={{ height: `${h}%` }} />
                      ))}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/5 bg-zinc-800/50 p-4">
                    <div className="mb-3 text-sm font-medium text-zinc-300">Recent AI Insights</div>
                    <div className="space-y-2.5">
                      <div className="flex items-start gap-2 rounded-lg bg-zinc-700/30 p-2.5 text-xs">
                        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-400" />
                        <span className="text-zinc-300">Your grocery spending is 15% lower than last month. Great progress!</span>
                      </div>
                      <div className="flex items-start gap-2 rounded-lg bg-zinc-700/30 p-2.5 text-xs">
                        <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span className="text-zinc-300">You could save ~$185/mo by switching streaming plans.</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ─── STATS BAR ─── */}
        <section className="border-y border-white/5 bg-zinc-900/50">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-4 py-12 sm:px-6 md:grid-cols-4">
            {STATS.map((stat) => (
              <div key={stat.label} className="text-center">
                <div className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  {stat.value}
                </div>
                <div className="mt-1 text-sm text-zinc-500">{stat.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* ─── FEATURES ─── */}
        <section id="features" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
          <div className="mb-16 text-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-4 py-1.5 text-sm text-blue-300">
              <Layers className="h-4 w-4" />
              Everything You Need
            </div>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              Powerful Features for{" "}
              <span className="bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                Smart Finance
              </span>
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-base text-zinc-400">
              Everything you need to take control of your finances, powered by cutting-edge AI technology.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="group rounded-2xl border border-white/5 bg-zinc-900/50 p-6 transition duration-300 hover:border-blue-500/30 hover:bg-zinc-800/50"
                >
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400 transition group-hover:bg-blue-500/20">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mb-2 text-lg font-semibold text-white">{feature.title}</h3>
                  <p className="text-sm leading-relaxed text-zinc-400">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ─── HOW IT WORKS ─── */}
        <section id="how-it-works" className="border-t border-white/5 bg-zinc-900/30">
          <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
            <div className="mb-16 text-center">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-4 py-1.5 text-sm text-blue-300">
                <Zap className="h-4 w-4" />
                Simple Setup
              </div>
              <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                How It{" "}
                <span className="bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                  Works
                </span>
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-base text-zinc-400">
                Get started in minutes. No complex setup or configuration required.
              </p>
            </div>

            <div className="grid gap-10 md:grid-cols-3">
              {HOW_IT_WORKS.map((item) => (
                <div key={item.step} className="relative text-center">
                  <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 text-2xl font-bold text-white shadow-lg shadow-blue-500/25">
                    {item.step}
                  </div>
                  <h3 className="mb-3 text-xl font-semibold text-white">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-zinc-400">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ─── TESTIMONIALS ─── */}
        <section id="testimonials" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
          <div className="mb-16 text-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-4 py-1.5 text-sm text-blue-300">
              <Star className="h-4 w-4" />
              Testimonials
            </div>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              Loved by{" "}
              <span className="bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                Thousands
              </span>
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-base text-zinc-400">
              See what our users are saying about their experience with Welth.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <div
                key={t.name}
                className="rounded-2xl border border-white/5 bg-zinc-900/50 p-6 transition hover:border-blue-500/20"
              >
                <div className="mb-4 flex gap-1">
                  {Array.from({ length: t.rating }).map((_, i) => (
                    <Star
                      key={i}
                      className="h-4 w-4 fill-yellow-400 text-yellow-400"
                    />
                  ))}
                </div>
                <p className="mb-6 text-sm leading-relaxed text-zinc-300">
                  &ldquo;{t.text}&rdquo;
                </p>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-purple-600 text-xs font-bold text-white">
                    {t.avatar}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">{t.name}</div>
                    <div className="text-xs text-zinc-500">{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ─── FINAL CTA ─── */}
        <section className="border-t border-white/5">
          <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
            <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-blue-600/20 via-zinc-900 to-purple-600/20 p-12 text-center shadow-2xl sm:p-16">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(59,130,246,0.15),transparent_70%)]" />
              <div className="relative z-10">
                <h2 className="mx-auto max-w-3xl text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                  Ready to Take Control of{" "}
                  <span className="bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                    Your Finances?
                  </span>
                </h2>
                <p className="mx-auto mt-4 max-w-xl text-base text-zinc-400">
                  Join thousands of users who are already managing their finances
                  smarter with Welth&apos;s AI-powered platform.
                </p>
                <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
                  <Link
                    href="/dashboard"
                    className="flex items-center gap-2.5 rounded-lg bg-white px-8 py-3.5 text-base font-semibold text-zinc-900 shadow-xl shadow-white/10 transition hover:bg-zinc-100"
                  >
                    Start Free Trial
                    <ArrowRight className="h-5 w-5" />
                  </Link>
                  <Link
                    href="/dashboard"
                    className="flex items-center gap-2 rounded-lg border border-zinc-700 px-8 py-3.5 text-base font-medium text-zinc-300 transition hover:border-zinc-500 hover:text-white"
                  >
                    Watch Demo
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ─── FOOTER ─── */}
      <footer className="border-t border-white/5 bg-zinc-950">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <div className="grid gap-10 md:grid-cols-4">
            <div>
              <div className="mb-4 flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 text-sm font-bold text-white">
                  W
                </div>
                <span className="text-lg font-bold">Welth</span>
              </div>
              <p className="text-sm leading-relaxed text-zinc-500">
                AI-powered financial management platform that helps you track, analyze,
                and optimize your spending.
              </p>
            </div>

            <div>
              <h4 className="mb-4 text-sm font-semibold text-zinc-300">Product</h4>
              <ul className="space-y-2.5 text-sm text-zinc-500">
                <li><a href="#features" className="transition hover:text-white">Features</a></li>
                <li><a href="#how-it-works" className="transition hover:text-white">How It Works</a></li>
                <li><a href="#testimonials" className="transition hover:text-white">Testimonials</a></li>
                <li><Link href="/dashboard" className="transition hover:text-white">Dashboard</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="mb-4 text-sm font-semibold text-zinc-300">Resources</h4>
              <ul className="space-y-2.5 text-sm text-zinc-500">
                <li><a href="https://github.com/shuvadeeproy/Finance.ai" target="_blank" rel="noopener noreferrer" className="transition hover:text-white">GitHub</a></li>
                <li><a href="#" className="transition hover:text-white">Documentation</a></li>
                <li><a href="#" className="transition hover:text-white">API Reference</a></li>
                <li><a href="#" className="transition hover:text-white">Blog</a></li>
              </ul>
            </div>

            <div>
              <h4 className="mb-4 text-sm font-semibold text-zinc-300">Legal</h4>
              <ul className="space-y-2.5 text-sm text-zinc-500">
                <li><a href="#" className="transition hover:text-white">Privacy Policy</a></li>
                <li><a href="#" className="transition hover:text-white">Terms of Service</a></li>
                <li><a href="#" className="transition hover:text-white">Cookie Policy</a></li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/5 pt-8 sm:flex-row">
            <p className="text-xs text-zinc-500">
              Made with 💙 by Welth. Built with Next.js, Prisma, Plaid & Groq Llama 3.
            </p>
            <p className="text-xs text-zinc-600">
              &copy; {new Date().getFullYear()} Welth Finance. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
