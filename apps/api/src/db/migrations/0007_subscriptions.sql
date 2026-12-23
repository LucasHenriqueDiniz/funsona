-- Who pays, as Stripe last told it. Before this, the webhooks switched profiles.is_premium on and off without
-- knowing which subscription they were about.
-- Only saveSubscription() in apps/api/src/db/client.ts writes here, and it works out is_premium in the same batch.
CREATE TABLE subscriptions (
  id TEXT PRIMARY KEY,          -- Stripe's id, 'sub_...'
  customer_id TEXT NOT NULL,    -- Stripe's id, 'cus_...'
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL,         -- Stripe's word for it: 'active', 'past_due', 'canceled'...
  current_period_end TEXT,
  canceled_at TEXT,
  created_at TEXT NOT NULL,
  synced_at TEXT NOT NULL       -- when we asked Stripe, so that an answer that arrives late does not win
);

CREATE INDEX idx_subscriptions_profile_id ON subscriptions(profile_id);

-- The customer exists before the first subscription, from the moment someone opens the checkout.
ALTER TABLE profiles ADD COLUMN stripe_customer_id TEXT;
