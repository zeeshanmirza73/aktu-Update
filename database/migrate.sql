-- ============================================================
-- Portfolio Backend - ALTER Statements for Existing Tables
-- Run this if tables already exist and need updates
-- ============================================================

-- Enable pg_trgm for fuzzy search (run as superuser if needed)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ============================================================
-- 1. ALTER USERS TABLE
-- ============================================================

-- Add is_active column if missing
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

-- Add constraints if missing
DO $$
BEGIN
    -- Email format check
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_email_format') THEN
        ALTER TABLE users ADD CONSTRAINT users_email_format 
            CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$');
    END IF;
    
    -- Role check
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_role_check') THEN
        ALTER TABLE users ADD CONSTRAINT users_role_check 
            CHECK (role IN ('user', 'admin', 'moderator'));
    END IF;
    
    -- Name length check
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_name_length') THEN
        ALTER TABLE users ADD CONSTRAINT users_name_length 
            CHECK (LENGTH(name) >= 2 AND LENGTH(name) <= 100);
    END IF;
END $$;

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_users_is_active ON users (is_active) WHERE is_active = true;

-- Change column types if needed
ALTER TABLE users ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';
ALTER TABLE users ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE users ALTER COLUMN role SET DEFAULT 'user';
ALTER TABLE users ALTER COLUMN role SET NOT NULL;

-- ============================================================
-- 2. ALTER REFRESH_TOKENS TABLE
-- ============================================================

-- Add optional tracking columns
ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS device_info VARCHAR(255);
ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS ip_address INET;

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token ON refresh_tokens (token);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens (user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_active ON refresh_tokens (user_id, revoked_at) 
    WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_cleanup ON refresh_tokens (expires_at) 
    WHERE revoked_at IS NULL;

-- Change column types
ALTER TABLE refresh_tokens ALTER COLUMN expires_at TYPE TIMESTAMPTZ USING expires_at AT TIME ZONE 'UTC';
ALTER TABLE refresh_tokens ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';
ALTER TABLE refresh_tokens ALTER COLUMN revoked_at TYPE TIMESTAMPTZ USING revoked_at AT TIME ZONE 'UTC';

-- ============================================================
-- 3. ALTER NOTICES TABLE
-- ============================================================

-- Add optional columns
ALTER TABLE notices ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ;
ALTER TABLE notices ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
ALTER TABLE notices ADD COLUMN IF NOT EXISTS created_by INTEGER REFERENCES users(id) ON DELETE SET NULL;

-- Add constraints
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notices_title_length') THEN
        ALTER TABLE notices ADD CONSTRAINT notices_title_length 
            CHECK (LENGTH(title) >= 3 AND LENGTH(title) <= 255);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notices_priority_range') THEN
        ALTER TABLE notices ADD CONSTRAINT notices_priority_range 
            CHECK (priority >= 0 AND priority <= 100);
    END IF;
END $$;

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_notices_active ON notices (is_active, priority DESC, created_at DESC) 
    WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_notices_created_at ON notices (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notices_priority ON notices (priority DESC);

-- Change column types
ALTER TABLE notices ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';
ALTER TABLE notices ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE notices ALTER COLUMN is_active SET NOT NULL;
ALTER TABLE notices ALTER COLUMN is_active SET DEFAULT true;
ALTER TABLE notices ALTER COLUMN priority SET NOT NULL;
ALTER TABLE notices ALTER COLUMN priority SET DEFAULT 0;

-- ============================================================
-- 4. ALTER RESULTS TABLE
-- ============================================================

-- Add optional columns
ALTER TABLE results ADD COLUMN IF NOT EXISTS exam_code VARCHAR(50);
ALTER TABLE results ADD COLUMN IF NOT EXISTS grade VARCHAR(5);
ALTER TABLE results ADD COLUMN IF NOT EXISTS exam_date DATE;

-- Add constraints
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'results_score_positive') THEN
        ALTER TABLE results ADD CONSTRAINT results_score_positive CHECK (score >= 0);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'results_total_marks_positive') THEN
        ALTER TABLE results ADD CONSTRAINT results_total_marks_positive CHECK (total_marks > 0);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'results_score_valid') THEN
        ALTER TABLE results ADD CONSTRAINT results_score_valid CHECK (score <= total_marks);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'results_status_check') THEN
        ALTER TABLE results ADD CONSTRAINT results_status_check 
            CHECK (status IN ('pending', 'published', 'archived', 'draft'));
    END IF;
END $$;

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_results_user_id ON results (user_id);
CREATE INDEX IF NOT EXISTS idx_results_user_status ON results (user_id, status);
CREATE INDEX IF NOT EXISTS idx_results_status ON results (status);
CREATE INDEX IF NOT EXISTS idx_results_created_at ON results (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_results_published ON results (published_at DESC) 
    WHERE status = 'published';
CREATE INDEX IF NOT EXISTS idx_results_user_created ON results (user_id, created_at DESC);

-- For fuzzy search on exam_name (requires pg_trgm extension)
CREATE INDEX IF NOT EXISTS idx_results_exam_name ON results USING gin (exam_name gin_trgm_ops);

-- Change column types
ALTER TABLE results ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';
ALTER TABLE results ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE results ALTER COLUMN published_at TYPE TIMESTAMPTZ USING published_at AT TIME ZONE 'UTC';
ALTER TABLE results ALTER COLUMN status SET NOT NULL;
ALTER TABLE results ALTER COLUMN status SET DEFAULT 'pending';

-- ============================================================
-- 5. CREATE TRIGGERS FOR AUTO-UPDATE
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_users_updated_at ON users;
CREATE TRIGGER trigger_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_notices_updated_at ON notices;
CREATE TRIGGER trigger_notices_updated_at
    BEFORE UPDATE ON notices
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_results_updated_at ON results;
CREATE TRIGGER trigger_results_updated_at
    BEFORE UPDATE ON results
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- 6. CLEANUP FUNCTION
-- ============================================================
CREATE OR REPLACE FUNCTION cleanup_expired_tokens()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM refresh_tokens 
    WHERE expires_at < NOW() - INTERVAL '7 days'
       OR revoked_at < NOW() - INTERVAL '7 days';
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- 7. ANALYZE TABLES FOR QUERY OPTIMIZER
-- ============================================================
ANALYZE users;
ANALYZE refresh_tokens;
ANALYZE notices;
ANALYZE results;
