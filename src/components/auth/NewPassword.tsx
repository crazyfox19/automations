"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authPost } from "@/lib/auth-client";
import { MIN_PASSWORD, passwordProblem } from "@/lib/validation";
import { FormError, PasswordField, SubmitButton } from "./fields";

export function NewPassword({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const newPassword = String(new FormData(e.currentTarget).get("password") ?? "");
    const wrong = passwordProblem(newPassword);
    setProblem(wrong);
    setError(null);
    if (wrong) return;
    setBusy(true);
    const answer = await authPost("reset-password", { newPassword, token });
    // A full load: this device was signed out with the others.
    if (answer.ok) return window.location.replace("/sign-in?use=email&done=password");
    if (answer.code === "INVALID_TOKEN") return router.replace("/link-expired?for=reset");
    setError(answer.error);
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="mt-6 flex max-w-[29.375rem] flex-col gap-4">
      <PasswordField label="New password" name="password" isNew hint={`At least ${MIN_PASSWORD} characters.`} error={problem} />
      <FormError>{error}</FormError>
      <SubmitButton busy={busy}>{busy ? "Saving…" : "Save my password"}</SubmitButton>
    </form>
  );
}
