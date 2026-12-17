-- The daily board: one board per day, the same for everyone, one attempt per player.
-- Apply with (from the relay folder):
--   npx wrangler@4 d1 migrations apply minesweeper-leaderboard --remote   (the real database)
--   npx wrangler@4 d1 migrations apply minesweeper-leaderboard --local    (for wrangler dev)

-- How each day's board was made. The seed comes from DAILY_SECRET and the date;
-- attempts is how many boards the no-guessing generator tried.
CREATE TABLE daily_boards (
  day INTEGER PRIMARY KEY,
  seed INTEGER NOT NULL,
  attempts INTEGER NOT NULL,
  no_guess INTEGER NOT NULL
);

-- One row per player and day, written when the run starts. A run that is never
-- finished stays 'playing' and still used up the day's attempt.
CREATE TABLE daily_results (
  day INTEGER NOT NULL,
  player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  started_at INTEGER NOT NULL,
  result TEXT NOT NULL CHECK (result IN ('playing', 'won', 'lost')),
  ms INTEGER,
  finished_at INTEGER,
  PRIMARY KEY (day, player_id)
);

-- The ranking of one day: fastest first, earlier finish first on a tie.
CREATE INDEX daily_rank ON daily_results (day, result, ms, finished_at);
-- A player's streak.
CREATE INDEX daily_player ON daily_results (player_id, day);
