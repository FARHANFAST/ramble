"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";

export default function SignUpPage() {
  const router = useRouter();
  const { signUp } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      await signUp({ name, email, password });
      router.push("/command-center");
    } catch (submissionError) {
      setError(
        submissionError instanceof Error ? submissionError.message : "Unable to create account.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(103,232,249,0.18),_transparent_26%),radial-gradient(circle_at_top_right,_rgba(251,191,36,0.20),_transparent_20%),linear-gradient(180deg,_#f5fbff_0%,_#ecf5ff_48%,_#f7fbff_100%)] px-6 py-8 text-slate-900 sm:px-8">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-8 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-[2rem] border border-white/80 bg-white/80 p-8 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur-xl">
          <a href="/" className="inline-flex items-center gap-3">
            <div className="relative h-12 w-12 overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <Image src="/ramble-logo.png" alt="Ramble logo" fill className="object-cover" priority />
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-sky-900">
                Ramble
              </p>
              <p className="text-xs text-slate-500">Create your account</p>
            </div>
          </a>

          <div className="mt-10">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-sky-800">
              Join Ramble
            </p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight text-slate-950">
              Create a modern travel workspace
            </h1>
            <p className="mt-3 max-w-lg text-sm leading-7 text-slate-600">
              Sign up to save trips, participate in traveler messaging, and build an identity across route validation, stays, and community updates.
            </p>
          </div>
        </div>

        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur-xl">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Full name</label>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                placeholder="Farhan Ahmed"
                required
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Email</label>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                placeholder="you@example.com"
                required
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Password</label>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                placeholder="At least 8 characters"
                required
              />
            </div>

            {error ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex w-full items-center justify-center rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isLoading ? "Creating account..." : "Create account"}
            </button>
          </form>

          <p className="mt-6 text-sm text-slate-600">
            Already have an account?{" "}
            <a href="/sign-in" className="font-semibold text-sky-900">
              Sign in
            </a>
          </p>
        </div>
      </div>
    </main>
  );
}
