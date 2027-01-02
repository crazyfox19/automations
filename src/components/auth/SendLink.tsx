"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { RESET_SENT, authPost, rememberSentTo, sentTo } from "@/lib/auth-client";
import { FormError, SubmitButton, TextField } from "./fields";

const never = () => () => {};

/**
 * "Send the link again", to confirm an email or set a new password. On the page right after a sign-up the address is
 * known; on "link expired" the person types it.
 */
export function SendLink({ kind, known = false }: { kind: "confirm" | "reset"; known?: boolean }) {
  const remembered = useSyncExternalStore(never, sentTo, () => null);
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  // Null until the page's script has looked.
  if (known && remembered === null) return null;
  const address = known ? remembered : "";

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (state === "busy") return;
    const email = address || String(new FormData(e.currentTarget).get("email") ?? "").trim();
    setState("busy");
    setError(null);
    const answer = await authPost(kind === "reset" ? "request-password-reset" : "send-verification-email", { email });
    if (answer.ok && kind === "confirm") rememberSentTo(email);
    setError(answer.ok ? null : answer.error);
    setState(answer.ok ? "sent" : "idle");
  };

  return (
    <form onSubmit={submit} className="mt-6 flex max-w-[29.375rem] flex-col gap-4">
      {address ? (
        <p className="rounded-xl bg-navy-2 px-[18px] py-3.5 text-[15px] text-glacier">
          Sent to
          <strong className="block text-[17px] font-semibold text-white [overflow-wrap:anywhere]">{address}</strong>
        </p>
      ) : (
        <TextField label="Email" name="email" type="email" autoComplete="email" maxLength={254} />
      )}
      <FormError>{error}</FormError>
      {state === "sent" && (
        <p role="status" className="font-medium">
          {kind === "reset" ? RESET_SENT : address ? "Sent again. Use the newest email." : "If that email is waiting to be confirmed, we’ve sent a link."}
        </p>
      )}
      <SubmitButton busy={state === "busy"}>{state === "busy" ? "Sending…" : known ? "Send the link again" : "Send a new link"}</SubmitButton>
    </form>
  );
}
