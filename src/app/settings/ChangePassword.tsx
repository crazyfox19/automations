"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { useAnnounce } from "@/components/Announcer";
import { PasswordField } from "@/components/auth/fields";
import { authPost } from "@/lib/auth-client";
import { MIN_PASSWORD, passwordProblem } from "@/lib/validation";
import { button } from "./styles";

const CHANGED = "Password changed. Your other devices are signed out.";

export function ChangePassword() {
  const router = useRouter();
  const say = useAnnounce();
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [changed, setChanged] = useState(false);
  const [wrong, setWrong] = useState<{ current?: string; next?: string; form?: string }>({});

  const close = () => {
    setOpen(false);
    setWrong({});
    requestAnimationFrame(() => opener.current?.focus());
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const newPassword = String(form.get("new") ?? "");
    const problem = passwordProblem(newPassword);
    setWrong(problem ? { next: problem } : {});
    if (problem) return;
    setBusy(true);
    const answer = await authPost("change-password", {
      currentPassword: String(form.get("current") ?? ""),
      newPassword,
      revokeOtherSessions: true,
    });
    setBusy(false);
    if (answer.ok) {
      setChanged(true);
      say(CHANGED);
      close();
      router.refresh();
    } else if (["INVALID_PASSWORD", "PASSWORD_TOO_LONG"].includes(answer.code)) setWrong({ current: "That isn’t your current password." });
    else setWrong({ form: answer.error });
  };

  if (!open) {
    return (
      <div className="flex flex-col gap-2 sm:items-end">
        <button
          ref={opener}
          type="button"
          onClick={() => {
            setChanged(false);
            setOpen(true);
          }}
          className={`${button} max-sm:w-full`}
        >
          Change password
        </button>
        {changed && <p className="text-[15px] font-medium">{CHANGED}</p>}
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="flex w-full max-w-[26rem] flex-col gap-4">
      <PasswordField label="Current password" name="current" autoFocus error={wrong.current} onLight />
      <PasswordField label="New password" name="new" isNew hint={`At least ${MIN_PASSWORD} characters.`} error={wrong.next} onLight />
      {wrong.form && (
        <p role="alert" className="text-[15px] font-medium text-danger">
          {wrong.form}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={`${button} bg-navy! text-white! hover:bg-navy-2!`}>
          {busy ? "Saving…" : "Save new password"}
        </button>
        <button type="button" disabled={busy} onClick={close} className={button}>
          Cancel
        </button>
      </div>
    </form>
  );
}
