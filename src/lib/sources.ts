/** Names of the job boards, as the jobs table stores them. */
const SOURCE_NAMES: Record<string, string> = {
  himalayas: "Himalayas",
  weworkremotely: "We Work Remotely",
  remoteok: "RemoteOK",
  arbeitnow: "Arbeitnow",
  remotive: "Remotive",
  jobicy: "Jobicy",
  workingnomads: "Working Nomads",
  jsearch: "JSearch",
};

export const sourceName = (source: string | null) => (source ? (SOURCE_NAMES[source] ?? source) : null);
