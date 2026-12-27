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
// A paid plan's assistant allowance is per day and starts again every midnight (UTC). Each of the two
// counters gets this number on its own: one for building a new app, one for updating an app (renaming a
// site counts as an update), so a day that spends every build still has its updates.
export const AI_DAILY = { week: 5, month: 10, year: 15 };

/** The window a user's assistant allowance lives in: a day for a paid plan, a week for the free one. */
export function aiWindow(now, daily) {
  const d = new Date(now);
  if (daily) {
    const start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    return { key: 'd' + new Date(start).toISOString().slice(0, 10), resets: start + 86400000, daily: true };
  }
  const sinceMonday = (d.getUTCDay() + 6) % 7;
  const monday = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - sinceMonday);
  return { key: 'w' + new Date(monday).toISOString().slice(0, 10), resets: monday + 7 * 86400000, daily: false };
}
