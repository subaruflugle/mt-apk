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
// The assistant on the free plan: builds and updates per week.
export const AI_LIMITS = { free: 1, week: 2, month: 4, year: 6 };
// A paid plan's assistant allowance is per day and starts again every midnight (UTC).
export const AI_DAILY = { week: 5, month: 10, year: 15 };
