"use client";

import { useState, type FormEvent } from "react";
import { initializeApp } from "firebase/app";
import {
  connectAuthEmulator, initializeAuth, inMemoryPersistence,
  signInWithEmailAndPassword, signOut, type Auth,
} from "firebase/auth";
import { firebaseConfig } from "@/lib/firebase-config";

let auth: Auth | undefined;

function loginClient() {
  if (auth) return auth;
  const host = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST;
  const demo = firebaseConfig.projectId?.startsWith("demo-");
  if ((host || demo) && !(demo && /^127\.0\.0\.1:\d{1,5}$/.test(host ?? ""))) {
    throw new Error("Check local Auth configuration.");
  }
  const client = initializeAuth(initializeApp(firebaseConfig), { persistence: inMemoryPersistence });
  if (host) connectAuthEmulator(client, "http://" + host, { disableWarnings: true });
  auth = client;
  return client;
}

export function SignIn({ onSuccess }: { onSuccess: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const client = loginClient();
      const { user } = await signInWithEmailAndPassword(
        client, String(fields.get("email")).trim(), String(fields.get("password"))
      );
      try {
        const response = await fetch("/api/leads/session", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken: await user.getIdToken() }),
        });
        if (!response.ok) throw new Error();
      } finally {
        // Only the short-lived HttpOnly session survives the exchange.
        await signOut(client);
      }
      onSuccess();
    } catch {
      form.reset();
      setError("Unable to sign in. Use the verified founder account.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-12 max-w-sm space-y-5 rounded-xl border border-gray-200 bg-white p-7 shadow-sm">
      <div>
        <p className="text-xs font-bold tracking-wider text-blue-700 uppercase">Founder access</p>
        <h2 className="mt-2 text-2xl font-semibold">Sign in to Leads</h2>
      </div>
      <label className="block text-sm font-semibold">Email
        <input name="email" type="email" autoComplete="username" required
          className="mt-2 block w-full rounded-lg border border-gray-300 p-3 text-base font-normal" />
      </label>
      <label className="block text-sm font-semibold">Password
        <input name="password" type="password" autoComplete="current-password" required
          className="mt-2 block w-full rounded-lg border border-gray-300 p-3 text-base font-normal" />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="w-full cursor-pointer rounded-lg bg-gray-900 p-3 font-semibold text-white disabled:opacity-60">
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
