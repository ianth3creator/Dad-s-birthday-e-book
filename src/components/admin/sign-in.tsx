"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "@/app/admin/actions";

export function SignIn() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (form: FormData) =>
    start(async () => {
      setError(null);
      const res = await signIn(String(form.get("password") ?? ""));
      if (!res.ok) setError(res.error);
      else router.refresh();
    });

  return (
    <form action={submit} className="mt-10 rounded-xl border border-bone/10 bg-umber/60 p-6">
      <label className="text-xs font-semibold tracking-[0.12em] text-sand uppercase" htmlFor="admin-password">
        Password
      </label>
      <input
        id="admin-password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        className="mt-2 min-h-11 w-full rounded-lg border border-bone/15 bg-soot/60 px-3 text-base text-bone"
      />
      <button
        type="submit"
        disabled={pending}
        className="mt-5 min-h-11 rounded-full border border-brass bg-brass/15 px-5 text-[0.9375rem] font-medium text-bone transition-transform active:scale-[0.97] disabled:opacity-50"
      >
        {pending ? "Checking…" : "Sign in"}
      </button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-[#f0b39a]">
          {error}
        </p>
      )}
    </form>
  );
}
