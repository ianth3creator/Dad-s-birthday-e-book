import { Suspense } from "react";
import type { Metadata } from "next";
import { adminConfigured, isAdmin } from "@/lib/auth";
import { storeConfigured } from "@/lib/memory-store";
import { getAllMemoriesForAdmin } from "@/lib/memories";
import { SignIn } from "@/components/admin/sign-in";
import { MemoryList } from "@/components/admin/memory-list";
import { UnlockScroll } from "@/components/admin/unlock-scroll";

export const metadata: Metadata = { title: "Memories · Admin", robots: { index: false, follow: false } };

/** BRIEF.md §8: Ian (ADMIN_PASSCODE) can reorder, edit captions, hide or delete. */
export default function AdminPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 pt-14 pb-24">
      <UnlockScroll />
      <h1 className="m-0 font-serif text-[2.5rem] leading-none font-normal">Memories</h1>
      <p className="mt-3 text-[0.9375rem] text-sand">Changes show on the wall as soon as you save.</p>
      <Suspense fallback={<p className="mt-10 text-sm text-sand/70">Checking who you are…</p>}>
        <AdminGate />
      </Suspense>
    </main>
  );
}

async function AdminGate() {
  if (!storeConfigured || !adminConfigured()) {
    return (
      <p className="mt-10 text-[0.9375rem] text-sand">
        Not set up yet: add the Cloudinary keys, ADMIN_PASSCODE and SESSION_SECRET from .env.example.
      </p>
    );
  }
  if (!(await isAdmin())) return <SignIn />;
  const memories = await getAllMemoriesForAdmin();
  return <MemoryList memories={memories} />;
}
