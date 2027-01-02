/**
 * A text's letters and numbers without case, accents, spacing or punctuation, and where its words start and end.
 * "+" and "#" right after a letter stay, so C, C++ and C# differ.
 */
function squash(text: string) {
  const words = text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .match(/[\p{L}\p{N}]+(?:[+#]+(?![\p{L}\p{N}]))?/gu) ?? [];
  const starts = new Set<number>();
  const ends = new Set<number>();
  let all = "";
  for (const word of words) {
    starts.add(all.length);
    all += word;
    ends.add(all.length);
  }
  return { all, starts, ends };
}

/** Whether the ad has this quote, as whole words: "Power BI" is in "power-bi, SQL", but "SQL" is not in "MySQL". */
export function quoted(quote: string, ad: string) {
  const { all: wanted } = squash(quote);
  if (!wanted) return false;
  const { all, starts, ends } = squash(ad);
  for (let at = all.indexOf(wanted); at !== -1; at = all.indexOf(wanted, at + 1)) {
    if (starts.has(at) && ends.has(at + wanted.length)) return true;
  }
  return false;
}
