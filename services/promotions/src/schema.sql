CREATE SCHEMA IF NOT EXISTS promotion;
CREATE TABLE IF NOT EXISTS promotion.campaigns (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 name VARCHAR(100) NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 campaign_type TEXT NOT NULL CHECK (campaign_type IN ('seasonal','member','event','other')),
 starts_at TIMESTAMPTZ NOT NULL,
 ends_at TIMESTAMPTZ NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','paused','ended')),
 created_by UUID,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 CHECK (ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS campaigns_status_dates ON promotion.campaigns(status,starts_at,ends_at);
