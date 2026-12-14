CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  created INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE TABLE cards (
  owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  content TEXT NOT NULL,
  version INTEGER NOT NULL,
  updated INTEGER NOT NULL DEFAULT(unixepoch()),
  PRIMARY KEY(owner,id)
);

