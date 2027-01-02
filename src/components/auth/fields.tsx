"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { focusOnDark, focusOnLight, lemonButton } from "@/components/landing/shared";

export const textLink = `inline-flex min-h-11 items-center rounded font-semibold text-white underline underline-offset-4 hover:text-lemon ${focusOnDark}`;

const input = "h-[3.25rem] w-full min-w-0 rounded-2xl px-4 text-base font-medium text-ink placeholder:text-steel-deep";

type FieldProps = Omit<ComponentProps<"input">, "id" | "className"> & {
  label: string;
  hint?: string;
  error?: string | null;
  /** On a white card instead of the navy side. */
  onLight?: boolean;
};

function Field({ label, hint, error, onLight, end, ...props }: FieldProps & { end?: ReactNode }) {
  const id = useId();
  const about = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ");
  return (
    <div>
      <label htmlFor={id} className={`mb-1.5 block text-[15px] font-semibold ${onLight ? "text-navy" : "text-white"}`}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={about || undefined}
          className={`${input} ${onLight ? `bg-field ${focusOnLight}` : `bg-white ${focusOnDark}`} ${end ? "pr-[4.75rem]" : ""}`}
          {...props}
        />
        {end}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className={`mt-1.5 text-[15px] font-medium ${onLight ? "text-danger" : "text-lemon"}`}>
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={`${id}-hint`} className={`mt-1.5 text-sm ${onLight ? "text-steel-deep" : "text-glacier-3"}`}>
          {hint}
        </p>
      )}
    </div>
  );
}

export const TextField = (props: FieldProps) => <Field {...props} />;

export function PasswordField({ isNew = false, ...props }: FieldProps & { isNew?: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <Field
      {...props}
      type={shown ? "text" : "password"}
      autoComplete={isNew ? "new-password" : "current-password"}
      autoCapitalize="none"
      spellCheck={false}
      end={
        <button
          type="button"
          aria-pressed={shown}
          aria-label={`Show ${props.label.toLowerCase()}`}
          onClick={() => setShown((v) => !v)}
          className={`absolute inset-y-1 right-1 min-w-[3.75rem] rounded-xl px-3 text-[15px] font-semibold text-navy hover:bg-glacier ${focusOnLight}`}
        >
          {shown ? "Hide" : "Show"}
        </button>
      }
    />
  );
}

export function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button type="submit" disabled={busy} className={`${lemonButton} w-full disabled:cursor-wait disabled:bg-lemon-dark ${focusOnDark}`}>
      {children}
    </button>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return children ? (
    <p role="alert" className="font-medium text-lemon">
      {children}
    </p>
  ) : null;
}
