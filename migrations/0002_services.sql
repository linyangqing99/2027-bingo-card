CREATE TABLE shares (
  id TEXT PRIMARY KEY,
  secret TEXT NOT NULL,
  owner TEXT REFERENCES accounts(id) ON DELETE SET NULL,
  card_id TEXT NOT NULL,
  content TEXT NOT NULL,
  created INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE INDEX owned ON shares(owner,card_id);
CREATE TABLE calls (
  share TEXT NOT NULL REFERENCES shares(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  picks TEXT NOT NULL,
  color INTEGER NOT NULL,
  created INTEGER NOT NULL DEFAULT(unixepoch()),
  PRIMARY KEY(share,name)
);
CREATE TABLE limits (
  id TEXT PRIMARY KEY,
  hits INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX limiter ON limits(expires);
CREATE TABLE authorizations (
  state TEXT PRIMARY KEY, verifier TEXT NOT NULL,
  nonce TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE sessions (
  id TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX expiry ON sessions(expires);
CREATE TABLE checkouts (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(id),
  provider TEXT NOT NULL, created INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE TABLE events (
  provider TEXT NOT NULL, event_id TEXT NOT NULL,
  payment TEXT NOT NULL, kind TEXT NOT NULL, received INTEGER NOT NULL DEFAULT(unixepoch()),
  PRIMARY KEY(provider,event_id)
);
CREATE TABLE receipts (
  provider TEXT NOT NULL, payment TEXT NOT NULL,
  checkout TEXT UNIQUE REFERENCES checkouts(id),
  revoked INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL DEFAULT(unixepoch()),
  PRIMARY KEY(provider,payment)
);
CREATE VIEW entitlements AS SELECT c.owner, r.payment,r.provider,r.created FROM receipts r
 JOIN checkouts c ON c.id=r.checkout AND r.provider=c.provider WHERE r.revoked=0;

