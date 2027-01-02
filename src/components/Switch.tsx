type Props = { on: boolean; onClick: () => void; busy?: boolean; disabled?: boolean; labelledBy: string; describedBy?: string };

/** An on/off switch. While it saves it keeps the keyboard focus, so it is marked busy rather than disabled. */
export function Switch({ on, onClick, busy = false, disabled = false, labelledBy, describedBy }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      aria-busy={busy || undefined}
      disabled={disabled}
      onClick={onClick}
      className={`relative inline-flex h-[1.875rem] w-[3.25rem] shrink-0 items-center rounded-full p-[3px] transition-colors duration-200 before:absolute before:-inset-x-1 before:-inset-y-[7px] before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-navy disabled:cursor-not-allowed ${on ? "bg-navy" : "bg-steel"}`}
    >
      <span
        aria-hidden
        className={`inline-block size-6 rounded-full bg-white transition-transform duration-200 ease-out motion-reduce:transition-none ${on ? "translate-x-[22px]" : "translate-x-0"}`}
      />
    </button>
  );
}
