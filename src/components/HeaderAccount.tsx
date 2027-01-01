import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { AccountMenu } from "@/components/AccountMenu";
import { focusOnDark } from "@/components/landing/shared";
import { getAccount } from "@/lib/session";

/** The end of a header: the account menu, or "Sign in" (and what goes beside it). Put it behind <Suspense>. */
export async function HeaderAccount({ signedOutExtra }: { signedOutExtra?: React.ReactNode }) {
  const account = await getAccount().catch((error) => {
    unstable_rethrow(error);
    console.error("reading the session failed", error);
    return null;
  });
  if (account) return <AccountMenu name={account.name} email={account.email} />;
  return (
    <>
      <Link href="/sign-in" className={`rounded py-2 text-[15px] font-semibold text-white underline-offset-[6px] hover:underline ${focusOnDark}`}>
        Sign in
      </Link>
      {signedOutExtra}
    </>
  );
}

/** Keeps the header's height while the account loads. */
export function HeaderAccountLoading() {
  return <span aria-hidden className="h-10 w-16 sm:w-28" />;
}
