CREATE TABLE IF NOT EXISTS seating_tables (
  id INTEGER PRIMARY KEY,
  number INTEGER NOT NULL UNIQUE CHECK (number BETWEEN 1 AND 999),
  capacity INTEGER NOT NULL CHECK (capacity BETWEEN 1 AND 100)
);

CREATE TABLE IF NOT EXISTS seating_assignments (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL UNIQUE,
  table_id INTEGER NOT NULL REFERENCES seating_tables(id)
);

CREATE INDEX IF NOT EXISTS seating_assignments_table ON seating_assignments (table_id);
