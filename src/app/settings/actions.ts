"use server";

import { parseSetCookieHeader, toCookieOptions } from "better-auth/cookies";
import { refresh } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { deviceName } from "@/lib/device";
import { getAccount } from "@/lib/session";

// The sign-out forms of the Settings page. They are plain forms, so they work before the page's script loads.

/** `at` tells one result from the next, so the same words are announced again. */
export type Result = { message: string; failed?: boolean; at: number } | null;

const said = (message: string): Result => ({ message, at: Date.now() });
const failed = (): Result => ({ message: "That didn’t work. Check your connection and try again.", failed: true, at: Date.now() });

export async function signOutHere(): Promise<Result> {
  try {
    const { headers: answer } = await auth().api.signOut({ headers: await headers(), returnHeaders: true });
    const jar = await cookies();
    for (const line of answer.getSetCookie()) {
      for (const [name, cookie] of parseSetCookieHeader(line)) jar.set(name, cookie.value, toCookieOptions(cookie));
    }
  } catch (error) {
    console.error("sign out failed", error);
    return failed();
  }
  redirect("/");
}

export async function signOutDevice(_before: Result, form: FormData): Promise<Result> {
  const account = await getAccount();
  if (!account) redirect("/sign-in");
  const id = z.uuid().safeParse(form.get("device"));
  if (!id.success) return failed();
  let name: string;
  try {
    const session = await db().session.findFirst({
      where: { id: id.data, userId: account.id },
      select: { token: true, userAgent: true },
    });
    name = deviceName(session?.userAgent ?? null).name;
    if (session) {
      const { status } = await auth().api.revokeSession({ headers: await headers(), body: { token: session.token } });
      if (!status) return failed();
    }
  } catch (error) {
    console.error("signing out a device failed", error);
    return failed();
  }
  refresh();
  return said(`Signed out of ${name}.`);
}

export async function signOutOthers(): Promise<Result> {
  const account = await getAccount();
  if (!account) redirect("/sign-in");
  let count: number;
  try {
    count = await db().session.count({
      where: { userId: account.id, id: { not: account.sessionId }, expiresAt: { gt: new Date() } },
    });
    await auth().api.revokeOtherSessions({ headers: await headers() });
  } catch (error) {
    console.error("signing out the other devices failed", error);
    return failed();
  }
  refresh();
  return said(`Signed out of ${count} other ${count === 1 ? "device" : "devices"}.`);
}
