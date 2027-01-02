"use client";

import { useActionState, useEffect, useRef } from "react";
import { signOutDevice, signOutHere, signOutOthers, type Result } from "./actions";
import { useAnnounce } from "@/components/Announcer";
import { button, heading } from "./styles";

export type Device = { id: string; name: string; handheld: boolean; signedIn: [day: string, time: string]; here: boolean };

function Status({ result }: { result: Result }) {
  if (!result) return null;
  return <p className={`mt-4 text-[15px] font-medium ${result.failed ? "text-danger" : ""}`}>{result.message}</p>;
}

export function SignOutHere() {
  const [result, action, busy] = useActionState(signOutHere, null);
  const say = useAnnounce();
  useEffect(() => {
    if (result) say(result.message);
  }, [result, say]);
  return (
    <form action={action} className="max-sm:w-full">
      <button type="submit" disabled={busy} className={`${button} max-sm:w-full`}>
        Sign out
      </button>
      <Status result={result} />
    </form>
  );
}

function DeviceIcon({ handheld }: { handheld: boolean }) {
  return (
    <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-glacier text-navy">
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.75">
        {handheld ? <rect x="6" y="2" width="12" height="20" rx="2.5" /> : <rect x="1" y="5" width="22" height="14" rx="1.5" />}
      </svg>
    </span>
  );
}

export function Devices({ devices }: { devices: Device[] }) {
  const [one, signOutOne, oneBusy] = useActionState(signOutDevice, null);
  const [all, signOutAll, allBusy] = useActionState(signOutOthers, null);
  const say = useAnnounce();
  const title = useRef<HTMLHeadingElement>(null);
  const busy = oneBusy || allBusy;
  const result = (one?.at ?? 0) > (all?.at ?? 0) ? one : all;
  const others = devices.length > 1;

  useEffect(() => {
    if (!result) return;
    say(result.message);
    // The button that was pressed is gone with its row.
    if (!result.failed) title.current?.focus();
  }, [result, say]);

  return (
    <>
      <h2 id="devices-heading" ref={title} tabIndex={-1} className={`${heading} outline-none`}>
        Signed-in devices
      </h2>
      <p className="mt-1.5 text-[15px] leading-relaxed">
        You stay signed in on each device while you use it. A device left unused for 7 days is signed out by itself.
      </p>
      <ul className="mt-5 divide-y divide-glacier">
        {devices.map((device) => (
          <li key={device.id} className="flex items-center gap-3.5 py-4 first:pt-2">
            <DeviceIcon handheld={device.handheld} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-semibold">
                <span className="[overflow-wrap:anywhere]">{device.name}</span>
                {device.here && <span className="rounded-full bg-lemon px-2.5 py-0.5 text-[13px] leading-5 text-navy">This device</span>}
              </p>
              <p className="mt-0.5 text-sm text-steel-deep">
                Signed in {device.signedIn[0]}
                <span className="sm:hidden">, </span>
                <span className="hidden sm:inline"> at </span>
                {device.signedIn[1]}
              </p>
            </div>
            {!device.here && (
              <form action={signOutOne}>
                <input type="hidden" name="device" value={device.id} />
                <button type="submit" disabled={busy} aria-label={`Sign out of ${device.name}`} className={`${button} px-4 sm:min-h-9`}>
                  Sign out
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
      {others ? (
        <div className="mt-3 flex flex-col gap-3.5 sm:flex-row sm:items-center sm:gap-5">
          <form action={signOutAll}>
            <button type="submit" disabled={busy} className={`${button} max-sm:w-full`}>
              Sign out of all other devices
            </button>
          </form>
          <p className="text-sm leading-relaxed text-steel-deep">Use this if you signed in on a phone or computer that isn’t yours.</p>
        </div>
      ) : (
        <p className="mt-1 text-[15px]">Only this device is signed in.</p>
      )}
      <Status result={result} />
    </>
  );
}
