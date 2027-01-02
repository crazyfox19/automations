import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthPage } from "@/components/auth/AuthPage";
import { SendLink } from "@/components/auth/SendLink";
import { textLink } from "@/components/auth/fields";

export const metadata: Metadata = {
  title: "Link expired · Job Search",
  robots: { index: false },
};

async function Again({ searchParams }: { searchParams: PageProps<"/link-expired">["searchParams"] }) {
  const reset = (await searchParams).for === "reset";
  return (
    <>
      <p className="mt-5 max-w-[29.375rem] text-lg leading-[1.55] text-glacier">
        {reset
          ? "A link to set a new password works for 1 hour, and once. Type your email to get a new one."
          : "A link to confirm your email works for 24 hours, and only the newest one works. Type your email to get a new one."}
      </p>
      <SendLink kind={reset ? "reset" : "confirm"} />
    </>
  );
}

export default function LinkExpiredPage({ searchParams }: PageProps<"/link-expired">) {
  return (
    <AuthPage title="That link has expired.">
      <Suspense fallback={null}>
        <Again searchParams={searchParams} />
      </Suspense>
      <p className="mt-2">
        <Link href="/sign-in" className={textLink}>
          Back to sign in
        </Link>
      </p>
    </AuthPage>
  );
}
