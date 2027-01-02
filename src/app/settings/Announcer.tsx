"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

const Announce = createContext<(text: string) => void>(() => {});

/** Says a status line to screen readers. The words also show beside the control they are about. */
export const useAnnounce = () => useContext(Announce);

/** Holds the page's one live region. */
export function Announcer({ children }: { children: ReactNode }) {
  const [said, setSaid] = useState({ text: "", turn: 0 });
  const say = useCallback((text: string) => setSaid((last) => ({ text, turn: last.turn + 1 })), []);
  return (
    <Announce value={say}>
      {children}
      <div aria-live="polite" className="sr-only">
        {/* A new element each time, so the same words are read again. */}
        {said.text && <p key={said.turn}>{said.text}</p>}
      </div>
    </Announce>
  );
}
