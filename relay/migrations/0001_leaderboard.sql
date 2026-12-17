-- The online leaderboard. Apply with (from the relay folder):
--   npx wrangler@4 d1 migrations apply minesweeper-leaderboard --remote   (the real database)
--   npx wrangler@4 d1 migrations apply minesweeper-leaderboard --local    (for wrangler dev)

-- A player is a nickname and the hash of a secret key. No email, no password.
CREATE TABLE players (
  id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);
-- "Anna" and "anna" can't both exist.
CREATE UNIQUE INDEX players_nickname ON players (nickname COLLATE NOCASE);

-- A ranked game that has started but not been reported yet: its seed and when it was given out.
-- Deleted when the game is reported, or after a day.
CREATE TABLE games (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  difficulty TEXT NOT NULL,
  seed INTEGER NOT NULL,
  issued_at INTEGER NOT NULL
);
CREATE INDEX games_issued ON games (issued_at);

-- Only each player's best time per board is kept.
CREATE TABLE best_times (
  player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  board TEXT NOT NULL,
  ms INTEGER NOT NULL,
  achieved_at INTEGER NOT NULL,
  PRIMARY KEY (player_id, board)
);
CREATE INDEX best_times_rank ON best_times (board, ms, achieved_at);
