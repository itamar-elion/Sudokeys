-- A run is asked for when its first digit goes in, and handed in once.
CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,
  player TEXT NOT NULL,
  mode TEXT NOT NULL,
  day TEXT NOT NULL,
  created INTEGER NOT NULL,
  used INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS runs_player ON runs (player, created);
CREATE INDEX IF NOT EXISTS runs_created ON runs (created);

-- player is a hash of a random number made on the player's device. name is a made-up nickname's number.
CREATE TABLE IF NOT EXISTS endless (
  player TEXT PRIMARY KEY,
  name INTEGER NOT NULL,
  keys INTEGER NOT NULL,
  mistakes INTEGER NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS endless_order ON endless (keys DESC, mistakes, at);

CREATE TABLE IF NOT EXISTS daily (
  day TEXT NOT NULL,
  player TEXT NOT NULL,
  name INTEGER NOT NULL,
  keys INTEGER NOT NULL,
  mistakes INTEGER NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (day, player)
);
CREATE INDEX IF NOT EXISTS daily_order ON daily (day, keys DESC, mistakes, at);
CREATE INDEX IF NOT EXISTS daily_player ON daily (player);

-- Totals only: no player, device or address.
CREATE TABLE IF NOT EXISTS counts (
  day TEXT NOT NULL,
  name TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (day, name)
);
