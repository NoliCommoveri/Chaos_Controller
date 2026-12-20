// API requests per day, for the free-tier line on /ops. Counts only.
export default `
CREATE TABLE IF NOT EXISTS api_usage (
  day TEXT PRIMARY KEY,                    -- 'YYYY-MM-DD', UTC, the day Cloudflare's free limits reset on
  requests INTEGER NOT NULL DEFAULT 0
);
`;
