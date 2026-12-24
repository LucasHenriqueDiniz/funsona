-- What only the demonstration has, over the migrations of the real API.
CREATE TABLE IF NOT EXISTS demo_state (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS demo_files (key TEXT PRIMARY KEY, type TEXT NOT NULL, body BLOB NOT NULL);
-- The published quizzes of the site, each as the public API gives it: catalogue.mjs writes them.
CREATE TABLE IF NOT EXISTS demo_catalogue (id TEXT PRIMARY KEY, row TEXT NOT NULL);
