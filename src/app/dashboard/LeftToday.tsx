"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { Meter } from "@/components/Meter";
import { useTimeLeft } from "@/components/useTimeLeft";
import type { Quota } from "@/lib/limits";
import { card } from "./styles";

function Row({ quota, what }: { quota: Quota; what: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl bg-glacier px-3.5 py-3 sm:px-[18px]">
      <p className="text-[15px] font-semibold">
        {quota.left} of {quota.limit} {what}
      </p>
      <Meter left={quota.left} limit={quota.limit} />
    </div>
  );
}

export function LeftToday({ searches, letters, checks }: { searches: Quota; letters: Quota; checks: Quota }) {
  const router = useRouter();
  const timeLeft = useTimeLeft(searches, useCallback(() => router.refresh(), [router]));
  return (
    <section aria-labelledby="left-heading" className={`${card} p-5 sm:p-7`}>
      <h2 id="left-heading" className="text-lg font-semibold sm:text-xl">
        Left today
      </h2>
      <div className="mt-3 flex flex-col gap-3 sm:mt-4 sm:gap-4">
        <Row quota={searches} what="searches" />
        <Row quota={letters} what="letters" />
        <Row quota={checks} what="CV checks" />
      </div>
      <p className="mt-3 text-sm text-steel-deep sm:mt-4">
        Resets at midnight, Lagos time, in {timeLeft}.
      </p>
    </section>
  );
}
