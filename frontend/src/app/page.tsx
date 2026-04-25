import Image from "next/image";
import { ThemeToggle } from "@/components/theme-toggle";

const navItems = [
  { label: "Product", href: "#product" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Why Ramble", href: "#why-ramble" },
  { label: "FAQ", href: "#faq" },
];

const workflowSteps = [
  {
    title: "Bring your existing plan",
    description:
      "Paste a rough itinerary and select your current location and destination. Ramble is optimized for the trip you are already trying to take.",
  },
  {
    title: "Stress-test it live",
    description:
      "The engine evaluates route validity, travel timing, forecast windows, and disruption signals instead of treating the plan like a static itinerary.",
  },
  {
    title: "Act with receipts",
    description:
      "When risk appears, Ramble surfaces evidence, confidence, and the next best move so the user can decide fast without blind trust.",
  },
];

const productPillars = [
  {
    title: "Command Center UX",
    description:
      "A premium decision layer that feels like a travel operations console, not a generic chatbot or crowded booking site.",
  },
  {
    title: "Evidence-backed pivots",
    description:
      "Every pivot is designed to show why the current plan is risky and what the safer next move looks like.",
  },
  {
    title: "Value before friction",
    description:
      "Users enter through a public product experience first. Sign in comes later for saved trips, preferences, and premium workflows.",
  },
];

const dashboardCards = [
  {
    eyebrow: "Live route",
    title: "Route path and travel time",
    body: "See the route Ramble can validate between where you are and where you want to go.",
    tone: "from-cyan-500/16 to-slate-900/40",
  },
  {
    eyebrow: "Weather grounding",
    title: "Forecast at the decision point",
    body: "Ground exposed movement against real forecast windows instead of generic daily summaries.",
    tone: "from-amber-400/18 to-slate-900/40",
  },
  {
    eyebrow: "Decision layer",
    title: "Proceed, wait, or pivot",
    body: "Move from raw data to an actionable recommendation with clear confidence and visible limitations.",
    tone: "from-emerald-500/16 to-slate-900/40",
  },
];

const trustPoints = [
  "Live routing and destination-grounded weather matter more than static itinerary generation.",
  "The UI should make uncertainty visible instead of hiding it behind polished copy.",
  "The default public flow should push users into the product, not block them with auth.",
];

const faqs = [
  {
    question: "Should Ramble start with sign up or with the product?",
    answer:
      "With the product. A public landing page should lead directly into the stress-test experience. Sign in should remain optional until Ramble needs saved trips, synced history, or premium workflows.",
  },
  {
    question: "Why not use a left sidebar on the landing page?",
    answer:
      "A left sidebar is better inside the product once users are navigating tools and saved views. For a public homepage, a premium top navigation is more standard, cleaner, and better for conversion.",
  },
  {
    question: "How should navigation flow later?",
    answer:
      "Landing page to stress test for first-use value, then optional sign in for persistence. Once auth exists, the signed-in home can evolve into an app dashboard with sidebar navigation.",
  },
];

const metrics = [
  { value: "1", label: "Core job to be done" },
  { value: "3", label: "Primary decision states" },
  { value: "Real-time", label: "Validation approach" },
];

export default function Home() {
  return (
    <main className="min-h-screen text-slate-900 dark:text-slate-100">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6 pb-16 pt-6 sm:px-8 lg:px-10">
        <header className="sticky top-4 z-30 rounded-full border border-white/70 bg-white/75 px-4 py-3 shadow-[0_20px_60px_rgba(15,23,42,0.10)] backdrop-blur-xl dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.72),rgba(2,6,23,0.62))]">
          <div className="flex items-center justify-between gap-4">
            <a className="flex items-center gap-3" href="#">
              <div className="relative h-10 w-10 overflow-hidden rounded-full border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-950/40">
                <Image
                  src="/ramble-logo.png"
                  alt="Ramble logo"
                  fill
                  className="object-cover"
                  priority
                />
              </div>
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-sky-900 dark:text-cyan-100">
                  Ramble
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-300">
                  Real-time travel pivot engine
                </p>
              </div>
            </a>

            <nav className="hidden items-center gap-7 text-sm text-slate-600 dark:text-slate-300 md:flex">
              {navItems.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  className="transition duration-300 hover:text-slate-950 dark:hover:text-white"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="flex items-center gap-3">
              <ThemeToggle className="hidden sm:inline-flex" />
              <a
                href="/sign-in"
                className="hidden rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 transition duration-300 hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-950/55 dark:text-slate-100 dark:hover:bg-slate-950/65 sm:inline-flex"
              >
                Sign in
              </a>
              <a
                href="/command-center"
                className="inline-flex rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-slate-800"
              >
                Open Command Center
              </a>
            </div>
          </div>
        </header>

        <section className="relative grid flex-1 items-center gap-12 py-16 lg:grid-cols-[1.02fr_0.98fr] lg:py-24">
          <div className="max-w-3xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-cyan-50 px-4 py-2 text-sm text-cyan-900 dark:border-cyan-200/30 dark:bg-cyan-200/10 dark:text-cyan-50">
              <span className="h-2 w-2 rounded-full bg-cyan-500" />
              Real-time travel validation and rerouting for uncertain trips
            </div>

            <h1 className="text-balance text-5xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-6xl lg:text-7xl">
              Catch route failure,
              <span className="block bg-gradient-to-r from-slate-950 via-sky-900 to-cyan-700 bg-clip-text text-transparent dark:from-white dark:via-cyan-100 dark:to-amber-200">
                then pivot with proof.
              </span>
            </h1>

            <p className="text-balance mt-6 max-w-2xl text-lg leading-8 text-slate-600 dark:text-slate-300 sm:text-xl">
              Ramble is a premium travel command center that stress-tests an actual trip
              against live route and forecast constraints, then returns a clear next move
              with confidence and receipts.
            </p>

            <div className="mt-8 flex flex-col gap-4 sm:flex-row">
              <a
                href="/command-center"
                className="inline-flex items-center justify-center rounded-full bg-slate-900 px-6 py-3.5 text-base font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-slate-800"
              >
                Enter the app
              </a>
              <a
                href="/stress-test"
                className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-6 py-3.5 text-base font-semibold text-slate-700 transition duration-300 hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-950/55 dark:text-slate-100 dark:hover:bg-slate-950/65"
              >
                Run a stress test
              </a>
              <a
                href="#product"
                className="inline-flex items-center justify-center rounded-full px-6 py-3.5 text-base font-semibold text-slate-600 transition duration-300 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
              >
                Explore the product
              </a>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-3">
              {metrics.map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-2xl border border-white/80 bg-white/75 p-4 shadow-[0_18px_50px_rgba(15,23,42,0.05)] dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.68),rgba(2,6,23,0.48))]"
                >
                  <p className="text-3xl font-semibold text-slate-950 dark:text-white">{metric.value}</p>
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-300">{metric.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative">
            <div className="rounded-[2rem] border border-white/80 bg-white/82 p-4 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur-xl dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.70),rgba(2,6,23,0.54))] sm:p-5">
              <div className="rounded-[1.6rem] border border-slate-200 bg-[linear-gradient(180deg,_rgba(15,23,42,0.96),_rgba(30,41,59,0.96))] p-4 dark:border-white/10 sm:p-5">
                <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-4">
                  <div>
                    <p className="text-sm font-medium text-slate-400">
                      Ramble Live Decision Surface
                    </p>
                    <p className="mt-1 text-xl font-semibold text-white">
                      Current route health and pivot recommendation
                    </p>
                  </div>
                  <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-medium text-amber-200">
                    2 conflicts detected
                  </span>
                </div>

                <div className="grid gap-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    {dashboardCards.map((card) => (
                      <div
                        key={card.title}
                        className={`rounded-2xl border border-white/10 bg-gradient-to-br ${card.tone} p-4`}
                      >
                        <p className="text-xs uppercase tracking-[0.22em] text-slate-300">
                          {card.eyebrow}
                        </p>
                        <p className="mt-3 text-lg font-semibold text-white">{card.title}</p>
                        <p className="mt-2 text-sm leading-6 text-slate-300">{card.body}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold text-white">Trip timeline</p>
                        <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300">
                          Mixed itinerary
                        </span>
                      </div>
                      <div className="mt-4 space-y-3 text-sm text-slate-300">
                        <div className="rounded-xl border border-white/8 bg-slate-900/60 p-3">
                          <p className="text-xs uppercase tracking-[0.25em] text-slate-500">8:00 AM</p>
                          <p className="mt-2 font-medium text-white">Depart from Raikot Bridge</p>
                        </div>
                        <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/10 p-3">
                          <p className="text-xs uppercase tracking-[0.25em] text-cyan-100/80">10:00 AM</p>
                          <p className="mt-2 font-medium text-white">Route validated, traffic exposure moderate</p>
                        </div>
                        <div className="rounded-xl border border-red-400/20 bg-red-400/10 p-3">
                          <p className="text-xs uppercase tracking-[0.25em] text-red-200/80">1:30 PM</p>
                          <p className="mt-2 font-medium text-white">Exposed movement flagged due to storm window</p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-brand/50 to-slate-900 p-4">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-semibold text-white">Decision card</p>
                          <p className="text-xs text-emerald-300">Moderate confidence</p>
                        </div>
                        <p className="mt-3 text-xl font-semibold text-white">
                          Wait and reroute the exposed segment after the peak weather window.
                        </p>
                        <p className="mt-3 text-sm leading-6 text-slate-300">
                          Ramble should not just describe the risk. It should convert that risk into
                          a next step the traveler can actually use.
                        </p>
                        <div className="mt-4 flex flex-wrap gap-3">
                          <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-white">
                            Proceed
                          </span>
                          <span className="rounded-full border border-brand-accent/30 bg-brand-accent/10 px-3 py-1 text-xs text-amber-200">
                            Wait
                          </span>
                          <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-white">
                            Reroute
                          </span>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-brand-accent/25 bg-brand-accent/10 p-4">
                        <p className="text-sm font-semibold text-amber-200">Trust receipts</p>
                        <div className="mt-3 space-y-2 text-sm text-slate-200">
                          <div className="rounded-xl border border-white/10 bg-slate-950/30 px-3 py-2">
                            Official weather bulletin
                          </div>
                          <div className="rounded-xl border border-white/10 bg-slate-950/30 px-3 py-2">
                            Route timing and movement window
                          </div>
                          <div className="rounded-xl border border-white/10 bg-slate-950/30 px-3 py-2">
                            Alternate path comparison
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="absolute -bottom-6 -left-8 hidden rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-300 shadow-glow lg:block">
              <p className="font-medium text-white">Navigation model</p>
              <p className="mt-1">Public landing first, app dashboard second, auth only when needed.</p>
            </div>
          </div>
        </section>

        <section id="product" className="grid gap-6 py-6 lg:grid-cols-[0.94fr_1.06fr]">
          <div className="rounded-[2rem] border border-white/80 bg-white/85 p-7 shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.68),rgba(2,6,23,0.50))]">
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-cyan-800">
              Product architecture
            </p>
            <h2 className="mt-4 text-3xl font-semibold text-slate-950 dark:text-white sm:text-4xl">
              A premium landing page now, a richer app shell later.
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600 dark:text-slate-300">
              The cleanest industry-standard flow for Ramble is a public homepage that sells
              the product clearly, then sends users into the stress-test flow immediately.
              Once persistence matters, the signed-in experience can evolve into a true app
              dashboard with a left sidebar for saved trips, history, alerts, and settings.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="/command-center"
                className="inline-flex items-center justify-center rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-slate-800"
              >
                Open the command center
              </a>
              <a
                href="#faq"
                className="inline-flex items-center justify-center rounded-full border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition duration-300 hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:text-slate-100 dark:hover:bg-slate-950/65"
              >
                See the navigation logic
              </a>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {productPillars.map((point) => (
              <div
                key={point.title}
                className="rounded-3xl border border-white/80 bg-white/80 p-6 dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.66),rgba(2,6,23,0.44))]"
              >
                <h3 className="text-xl font-semibold text-slate-950 dark:text-white">{point.title}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {point.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="grid gap-6 py-12 md:grid-cols-3">
          {workflowSteps.map((step, index) => (
            <div
              key={step.title}
              className="rounded-3xl border border-white/80 bg-white/85 p-6 transition duration-300 hover:-translate-y-1 dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.66),rgba(2,6,23,0.44))]"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-sm font-semibold text-slate-900 dark:border-white/10 dark:bg-slate-950/60 dark:text-white">
                0{index + 1}
              </span>
              <p className="mt-5 text-xl font-semibold text-slate-950 dark:text-white">{step.title}</p>
              <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">{step.description}</p>
            </div>
          ))}
        </section>

        <section id="why-ramble" className="grid gap-6 py-14 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="rounded-[2rem] border border-white/80 bg-white/85 p-7 dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.68),rgba(2,6,23,0.50))]">
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-amber-700">
              Why Ramble
            </p>
            <h2 className="mt-4 text-3xl font-semibold text-slate-950 dark:text-white sm:text-4xl">
              Designed as a decision layer, not a generic planner.
            </h2>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-600 dark:text-slate-300">
              The strongest version of Ramble is not a homepage that looks flashy for a demo.
              It is a product entrance that feels trustworthy, a stress-test flow that delivers
              value fast, and an information design system that makes live decisions easier.
            </p>
          </div>

          <div className="grid gap-4">
            {trustPoints.map((point) => (
              <div
                key={point}
                className="rounded-3xl border border-white/80 bg-white/80 p-6 dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.66),rgba(2,6,23,0.44))]"
              >
                <p className="text-base leading-7 text-slate-600 dark:text-slate-300">{point}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="relative overflow-hidden rounded-[2rem] border border-white/80 bg-white/85 px-6 py-8 shadow-[0_24px_70px_rgba(15,23,42,0.06)] dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.68),rgba(2,6,23,0.50))] sm:px-8 sm:py-10">
          <div className="absolute inset-y-0 right-0 hidden w-1/3 bg-gradient-to-l from-amber-400/10 to-transparent lg:block" />
          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.28em] text-slate-500">
                Primary navigation flow
              </p>
              <h2 className="mt-4 text-3xl font-semibold text-slate-950 dark:text-white sm:text-4xl">
                The landing page should not compete with the product. It should lead into it.
              </h2>
              <p className="mt-4 text-base leading-7 text-slate-600 dark:text-slate-300">
                Ramble&apos;s public homepage should act as the premium front door. The main CTA
                sends users into the stress-test flow immediately. A secondary sign-in path stays
                visible but not dominant. Later, signed-in users can land on a richer app home with
                sidebar navigation without breaking the current UX model.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <a
                href="/command-center"
                className="inline-flex items-center justify-center rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-slate-800"
              >
                Get Started
              </a>
              <a
                href="/sign-up"
                className="inline-flex items-center justify-center rounded-full border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition duration-300 hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:text-slate-100 dark:hover:bg-slate-950/65"
              >
                Create account
              </a>
            </div>
          </div>
        </section>

        <section id="faq" className="grid gap-5 py-14 lg:grid-cols-[0.82fr_1.18fr]">
          <div className="rounded-[2rem] border border-white/80 bg-white/85 p-7 dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.68),rgba(2,6,23,0.50))]">
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-cyan-800">
              FAQ and flow
            </p>
            <h2 className="mt-4 text-3xl font-semibold text-slate-950 dark:text-white sm:text-4xl">
              What happens next in the product journey?
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-600 dark:text-slate-300">
              First-time users should understand Ramble on the landing page, then immediately try
              the live flow. Authentication should be introduced only when it supports saved value.
            </p>
          </div>

          <div className="space-y-4">
            {faqs.map((item) => (
              <div
                key={item.question}
                className="rounded-[1.7rem] border border-white/80 bg-white/80 p-6 dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.66),rgba(2,6,23,0.44))]"
              >
                <h3 className="text-lg font-semibold text-slate-950 dark:text-white">{item.question}</h3>
                <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">{item.answer}</p>
              </div>
            ))}
          </div>
        </section>

        <footer className="flex flex-col gap-4 border-t border-slate-200 py-10 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-medium text-slate-950">Ramble</p>
            <p className="mt-1">
              Stress-test your trip. Get receipts. Pivot with confidence.
            </p>
          </div>
          <div className="flex flex-wrap gap-4">
            <a href="/">Landing</a>
            <a href="/command-center">Command Center</a>
            <a href="/stress-test">Stress Test</a>
            <a href="#faq">Sign in strategy</a>
          </div>
        </footer>
      </div>
    </main>
  );
}
