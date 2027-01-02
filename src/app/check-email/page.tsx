import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthPage } from "@/components/auth/AuthPage";
import { SendLink } from "@/components/auth/SendLink";
import { textLink } from "@/components/auth/fields";

export const metadata: Metadata = {
  title: "Check your email · Job Search",
  robots: { index: false },
};

/** From the sign-in form, the link was sent earlier, maybe days ago. */
async function Earlier({ searchParams }: { searchParams: PageProps<"/check-email">["searchParams"] }) {
  if ((await searchParams).from !== "sign-in") return null;
  return (
    <p role="status" className="mt-5 max-w-[29.375rem] font-medium text-lemon">
      Confirm your email first, then you can sign in.
    </p>
  );
}

export default function CheckEmailPage({ searchParams }: PageProps<"/check-email">) {
  return (
    <AuthPage
      title="Check your email."
      intro="Press the link we sent you to confirm your email and sign in. It works for 24 hours. If it isn’t there, look in spam."
    >
      <Suspense fallback={null}>
        <Earlier searchParams={searchParams} />
      </Suspense>
      <SendLink kind="confirm" known />
      <p className="mt-2">
        <Link href="/sign-in?use=create" className={textLink}>
          Use another email
        </Link>
      </p>
    </AuthPage>
  );
}
