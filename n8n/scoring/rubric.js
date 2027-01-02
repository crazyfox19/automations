// The fixed rubric: every weight of a job's score, in one place. After a change here, run `npm run scoring:build`,
// then import the workflow. Change VERSION with every change that can move a score: stored scores of an older version
// are never used again.
const RUBRIC = {
  VERSION: '1',
  // Times the model is asked about each job. Only what most answers agree on counts.
  ANSWERS: 3,
  // With a CV. The four parts add up to 100.
  withCv: { skills: 60, level: 20, title: 10, place: 10 },
  // Without a CV only these two are known.
  withoutCv: { title: 60, place: 40 },
  // The share of a part's points each checked fact gives.
  skill: { shown: 1, related: 0.5, missing: 0 }, // related: the CV has a real quote for it, in other words
  // An ad that names fewer than 3 skills says little: the places left over count as half shown.
  fewSkills: { upTo: 3, each: 0.5 },
  level: { same: 1, notStated: 0.7, oneAway: 0.4, further: 0 },
  title: { exact: 1, within: 0.8, fromCv: 0.5 }, // the chosen title itself, a title with it inside, one added from the CV
  place: { named: 1, anyone: 0.8, closed: 0 },
  // Whatever the rest says.
  caps: { closedPlace: 20, levelFurther: 49 }
};
