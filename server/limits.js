// What each plan allows. Shared by the app server (main.js) and the sites worker, so the two
// cannot drift apart.
export const PLANS = {
  week: { days: 7, limit: 10 },
  month: { days: 30, limit: 15 },
  year: { days: 365, limit: 300 },
};
export const FREE_LIMIT = 5;
// Websites each plan can keep, counted the same way as builds: free for the life of the account,
// a paid plan since it was last activated.
export const SITE_LIMITS = { free: 2, week: 4, month: 8, year: 14 };
// Assistant builds per week, by plan.
export const AI_LIMITS = { free: 1, week: 2, month: 4, year: 6 };
