// The dashboard's tip of the day: one a day, the same for everyone, in this order and then from the start again.

export type Tip = { about: string; text: string };

export const TIPS: Tip[] = [
  { about: "Job hunting", text: "Search for more than one job title. The same work can be called Data Analyst at one company and BI Analyst at another." },
  { about: "Job hunting", text: "Make a list of companies you’d like to work for and check their careers pages. Some jobs are posted there before they reach a job board." },
  { about: "Job hunting", text: "Keep a simple list of every job you apply for: company, title, date and link. It tells you when to follow up and stops you applying twice." },
  { about: "Job hunting", text: "Save a copy of the job ad when you apply. Ads are often taken down before interviews start, and you’ll want to read it again." },
  { about: "Job hunting", text: "Never pay to apply for a job or get an offer. If someone asks for a fee, find the company’s own website and contact them there." },
  { about: "CVs", text: "Start each bullet with what you did: “Built”, “Led”, “Fixed”. “Responsible for” only says what your job was." },
  { about: "CVs", text: "Add a number where you have a real one, such as team size, customers served or hours saved. If you don’t know it, describe the result in words." },
  { about: "CVs", text: "Use the ad’s own words for skills you really have. If it says “PostgreSQL” and your CV says “databases”, name PostgreSQL." },
  { about: "CVs", text: "Put your most relevant work on the first page. Older or unrelated jobs can be cut to one line each." },
  { about: "CVs", text: "Save your CV as a PDF, then try to select its text. If you can’t, screening software may not be able to read it either." },
  { about: "LinkedIn", text: "Use your headline for the job you want and your main skills, not only your current title. It shows next to your name in search results." },
  { about: "LinkedIn", text: "LinkedIn’s Open to Work setting can be shown to recruiters only. LinkedIn tries to hide it from your own company, but doesn’t promise to." },
  { about: "LinkedIn", text: "Change your public profile link to your name in LinkedIn’s settings. It looks tidier on a CV than the one you are given." },
  { about: "LinkedIn", text: "Free LinkedIn accounts can add only a few notes a month, so save them for the people you most want to reach. Say how you know them or why you’re writing." },
  { about: "LinkedIn", text: "Check that job titles and dates on LinkedIn match your CV. Employers may compare the two, and differences raise questions." },
  { about: "Applying", text: "Read the whole ad before you apply. Some ask for a certain subject line, a work sample or an answer to a question." },
  { about: "Applying", text: "You don’t need to match every line of an ad. If you can do the main work, apply, and be honest about what you’re still learning." },
  { about: "Applying", text: "Open a cover letter with why this job fits you, not “I am writing to apply for”. The reader already knows that part." },
  { about: "Applying", text: "Name your files clearly, such as “Ada-Okafor-CV.pdf”. “CV-final-2.pdf” is hard to find in a full downloads folder." },
  { about: "Applying", text: "For remote jobs, check which countries and working hours the ad accepts. “Remote” can still mean one country or one time zone." },
  { about: "Following up", text: "If the ad gives a closing date, wait until it has passed before you ask for news. If it doesn’t, a week or so is reasonable." },
  { about: "Following up", text: "Keep a follow-up short: the job title, the date you applied, one line on why you fit, and a question about next steps." },
  { about: "Following up", text: "Reply in the same email thread when you follow up. The person can then see your application without searching for it." },
  { about: "Following up", text: "After an interview, send a short thank-you the same day or the next. Mention one thing you talked about." },
  { about: "Following up", text: "If you’re turned down after an interview, thank them and ask for one thing to improve. Not everyone answers, but it costs little to ask." },
  { about: "Interviews", text: "Prepare a few real stories from your work: the situation, what you did and how it ended. One good story can answer several questions." },
  { about: "Interviews", text: "Go through the ad line by line and think of an example for each main requirement. Many questions come straight from it." },
  { about: "Interviews", text: "Have two or three questions ready, such as “What would you want done in the first three months?” It also helps you judge the job." },
  { about: "Interviews", text: "For a video call, test your camera, sound and link beforehand. Keep a phone number or email nearby in case the connection drops." },
  { about: "Interviews", text: "Check the time zone in the invitation. Lagos is one hour ahead of UTC all year, but London and New York change their clocks." },
];

/** The cookie "Hide tips" sets on this device. */
export const HIDE_TIPS = "hide-tips";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The place in TIPS for the day that starts at `dayStart` (lagosDay in limits.ts), so it changes at midnight in Lagos. */
export const tipOfDay = (dayStart: Date) => Math.round(dayStart.getTime() / DAY_MS) % TIPS.length;
