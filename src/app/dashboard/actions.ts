"use server";

import { cookies } from "next/headers";
import { HIDE_TIPS } from "@/lib/tips";

// "Hide tips" and "Show tips". The server sets the cookie: Safari keeps one set by a page's script for only 7 days.
// Changing a cookie here also sends the page's new data back.

const YEAR_S = 365 * 24 * 60 * 60;

export async function hideTips() {
  (await cookies()).set(HIDE_TIPS, "1", {
    maxAge: YEAR_S,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}

export async function showTips() {
  (await cookies()).delete(HIDE_TIPS);
}
