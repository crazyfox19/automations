"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { NO_MATCH, RESET_SENT, authPost, rememberSentTo } from "@/lib/auth-client";
import { MIN_PASSWORD, passwordProblem } from "@/lib/validation";
import { FormError, PasswordField, SubmitButton, TextField, textLink } from "./fields";

export type Mode = "sign-in" | "create" | "forgot";

const HEADINGS: Record<Mode, string> = {
  "sign-in": "Or use your email",
  create: "Create an account",
  forgot: "Forgot your password?",
};

/** The form under the Google button: sign in, create an account, or ask for a new password. */
export function EmailSignIn({ start = "sign-in", focus = false, returnTo = "/#search" }: { start?: Mode; focus?: boolean; returnTo?: string }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState(start);
  // Kept when switching between the three, so nobody types their email twice.
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  // "Use email instead" on the home page comes straight here; so does switching form.
  const wantsFocus = useRef(focus);
  useEffect(() => {
    if (wantsFocus.current) box.current?.querySelector("input")?.focus();
    wantsFocus.current = true;
  }, [mode]);

  const go = (next: Mode) => {
    setMode(next);
    setError(null);
    setPasswordError(null);
    setSent(false);
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    const address = email.trim();
    setError(null);
    setSent(false);
    const problem = mode === "create" ? passwordProblem(password) : null;
    setPasswordError(problem);
    if (problem) return;

    setBusy(true);
    if (mode === "forgot") {
      const answer = await authPost("request-password-reset", { email: address });
      if (answer.ok) setSent(true);
      else setError(answer.error);
    } else if (mode === "create") {
      const answer = await authPost("sign-up/email", { name: String(form.get("name") ?? "").trim(), email: address, password });
      if (answer.ok) {
        rememberSentTo(address);
        return router.push("/check-email");
      }
      setError(answer.error);
    } else {
      const answer = await authPost("sign-in/email", { email: address, password });
      // A full load, so every part of the page knows who is signed in.
      if (answer.ok) return window.location.assign(returnTo);
      if (answer.code === "EMAIL_NOT_VERIFIED") {
        rememberSentTo(address);
        return router.push("/check-email?from=sign-in");
      }
      setError(["INVALID_EMAIL_OR_PASSWORD", "INVALID_EMAIL", "PASSWORD_TOO_LONG"].includes(answer.code) ? NO_MATCH : answer.error);
    }
    setBusy(false);
  };

  return (
    <div ref={box} className="mt-6 max-w-[29.375rem]">
      <h2 className="flex items-center gap-4 text-[17px] font-semibold after:h-px after:flex-1 after:bg-navy-3">{HEADINGS[mode]}</h2>
      {/* A new form for each, so the browser's password manager sees what it is for. */}
      <form key={mode} onSubmit={submit} className="mt-4 flex flex-col gap-3.5">
        {mode === "forgot" && <p className="text-[15px] leading-relaxed text-glacier">Type your email, and we’ll send you a link to set a new one.</p>}
        {mode === "create" && <TextField label="Name" name="name" autoComplete="name" maxLength={120} />}
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete={mode === "sign-in" ? "username" : "email"}
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {mode !== "forgot" && (
          <PasswordField
            label="Password"
            name="password"
            isNew={mode === "create"}
            hint={mode === "create" ? `At least ${MIN_PASSWORD} characters.` : undefined}
            error={passwordError}
          />
        )}
        <FormError>{error}</FormError>
        {sent && (
          <p role="status" className="rounded-xl bg-navy-2 px-[18px] py-3.5 text-[15px] leading-relaxed">
            {RESET_SENT} It works for 1 hour.
          </p>
        )}
        <div className="mt-1">
          <SubmitButton busy={busy}>
            {mode === "sign-in" ? (busy ? "Signing in…" : "Sign in") : mode === "create" ? (busy ? "Creating…" : "Create account") : busy ? "Sending…" : sent ? "Send it again" : "Send the link"}
          </SubmitButton>
        </div>
      </form>
      <div className="mt-2 flex flex-wrap justify-between gap-x-6">
        {mode === "sign-in" ? (
          <>
            <button type="button" onClick={() => go("create")} className={textLink}>
              Create an account
            </button>
            <button type="button" onClick={() => go("forgot")} className={textLink}>
              Forgot password?
            </button>
          </>
        ) : (
          <button type="button" onClick={() => go("sign-in")} className={textLink}>
            {mode === "create" ? "I have an account: sign in" : "Back to sign in"}
          </button>
        )}
      </div>
    </div>
  );
}
