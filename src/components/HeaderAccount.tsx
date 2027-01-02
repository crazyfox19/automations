import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { AccountMenu } from "@/components/AccountMenu";
import { focusOnDark } from "@/components/landing/shared";
import { getAccount } from "@/lib/session";

/**
 * The end of a header: the account menu, or "Sign in" (and what goes beside it). Put it behind <Suspense>.
 * `onPale`: on wide screens this part of the header is pale instead of navy, as on the landing page.
 */
export async function HeaderAccount({ signedOutExtra, onPale = false }: { signedOutExtra?: React.ReactNode; onPale?: boolean }) {
  const account = await getAccount().catch((error) => {
    unstable_rethrow(error);
    console.error("reading the session failed", error);
    return null;
  });
  if (account) return <AccountMenu name={account.name} email={account.email} onPale={onPale} />;
  return (
    <>
      <Link
        href="/sign-in"
        className={`rounded py-2 text-[15px] whitespace-nowrap text-white underline-offset-[6px] hover:underline ${focusOnDark} ${onPale ? "font-medium wide:text-[1.0625rem] wide:text-navy wide:focus-visible:outline-navy" : "font-semibold"}`}
      >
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
