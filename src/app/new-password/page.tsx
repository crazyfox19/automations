import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthPage } from "@/components/auth/AuthPage";
import { NewPassword } from "@/components/auth/NewPassword";

export const metadata: Metadata = {
  title: "Set a new password · Job Search",
  robots: { index: false },
  // The link's token is in this page's address.
  referrer: "no-referrer",
};

async function Form({ searchParams }: { searchParams: PageProps<"/new-password">["searchParams"] }) {
  const { token } = await searchParams;
  if (typeof token !== "string" || !token) redirect("/link-expired?for=reset");
  return <NewPassword token={token} />;
}

export default function NewPasswordPage({ searchParams }: PageProps<"/new-password">) {
  return (
    <AuthPage title="Set a new password." intro="You’ll be signed out everywhere, then sign in with the new one.">
      <Suspense fallback={null}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthPage>
  );
}
