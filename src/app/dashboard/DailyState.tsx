"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useDailyEmails } from "@/components/useDailyEmails";

type Daily = Omit<ReturnType<typeof useDailyEmails>, "turn"> & {
  /** Where it was last pressed, so "Saved" and errors show there. */
  from: "card" | "row";
  press: (from: "card" | "row", forSearch?: string) => ReturnType<ReturnType<typeof useDailyEmails>["turn"]>;
};

const Context = createContext<Daily | null>(null);

/** The daily email setting, shared by the newest search's row and the Daily email card so they always agree. */
export function DailyState({ on, searchId, children }: { on: boolean; searchId?: string; children: ReactNode }) {
  const { turn, ...daily } = useDailyEmails(on, searchId);
  const [from, setFrom] = useState<Daily["from"]>("card");
  const press: Daily["press"] = (where, forSearch) => {
    if (daily.state !== "busy") setFrom(where);
    return turn(forSearch);
  };
  return <Context value={{ ...daily, from, press }}>{children}</Context>;
}

export function useDaily() {
  const daily = useContext(Context);
  if (!daily) throw new Error("useDaily needs DailyState around it");
  return daily;
}
