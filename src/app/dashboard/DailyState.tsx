"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useDailyEmails } from "@/components/useDailyEmails";
import type { DailyEnd } from "@/lib/daily-end";

type Daily = Omit<ReturnType<typeof useDailyEmails>, "turn"> & {
  /** When the newest search's emails end. Null without a search. */
  end: DailyEnd | null;
  /** Where it was last pressed, so "Saved" and errors show there. */
  from: "card" | "row";
  press: (from: "card" | "row", forSearch?: string) => ReturnType<ReturnType<typeof useDailyEmails>["turn"]>;
};

const Context = createContext<Daily | null>(null);

type Props = { on: boolean; end: DailyEnd | null; searchId?: string; children: ReactNode };

/** The daily email setting, shared by the newest search's row and the Daily email card so they always agree. */
export function DailyState({ on, end, searchId, children }: Props) {
  const { turn, ...daily } = useDailyEmails(on, searchId);
  const [from, setFrom] = useState<Daily["from"]>("card");
  const press: Daily["press"] = (where, forSearch) => {
    if (daily.state !== "busy") setFrom(where);
    return turn(forSearch);
  };
  return <Context value={{ ...daily, end, from, press }}>{children}</Context>;
}

export function useDaily() {
  const daily = useContext(Context);
  if (!daily) throw new Error("useDaily needs DailyState around it");
  return daily;
}
