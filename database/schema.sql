-- ============================================================
-- Portfolio Backend - PostgreSQL Database Schema
-- Optimized for 500K+ users (mobile app)
-- ============================================================

-- Enable UUID extension (optional, for future use)
-- CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- 1. USERS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'user',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ,
    
    -- Constraints
    CONSTRAINT users_email_unique UNIQUE (email),
    CONSTRAINT users_email_format CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    CONSTRAINT users_role_check CHECK (role IN ('user', 'admin', 'moderator')),
    CONSTRAINT users_name_length CHECK (LENGTH(name) >= 2 AND LENGTH(name) <= 100)
);

-- Indexes for users
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_users_is_active ON users (is_active) WHERE is_active = true;

COMMENT ON TABLE users IS 'User accounts for the portfolio application';
COMMENT ON COLUMN users.role IS 'User role: user, admin, moderator';

-- ============================================================
-- 2. REFRESH TOKENS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    token VARCHAR(500) NOT NULL,
    device_info VARCHAR(255),
    ip_address INET,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ,
    
    -- Foreign Key
    CONSTRAINT fk_refresh_tokens_user 
        FOREIGN KEY (user_id) 
        REFERENCES users(id) 
        ON DELETE CASCADE,
    
    -- Constraints
    CONSTRAINT refresh_tokens_expires_future CHECK (expires_at > created_at)
);

-- Indexes for refresh_tokens
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token ON refresh_tokens (token);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens (user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_active ON refresh_tokens (user_id, revoked_at) 
    WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_cleanup ON refresh_tokens (expires_at) 
    WHERE revoked_at IS NULL;

COMMENT ON TABLE refresh_tokens IS 'JWT refresh tokens for mobile app authentication';

-- ============================================================
-- 3. NOTICES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS notices (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    priority INTEGER NOT NULL DEFAULT 0,
    starts_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_by INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ,
    
    -- Foreign Key
    CONSTRAINT fk_notices_created_by 
        FOREIGN KEY (created_by) 
        REFERENCES users(id) 
        ON DELETE SET NULL,
    
    -- Constraints
    CONSTRAINT notices_title_length CHECK (LENGTH(title) >= 3 AND LENGTH(title) <= 255),
    CONSTRAINT notices_priority_range CHECK (priority >= 0 AND priority <= 100),
    CONSTRAINT notices_dates_valid CHECK (expires_at IS NULL OR starts_at IS NULL OR expires_at > starts_at)
);

-- Indexes for notices
CREATE INDEX IF NOT EXISTS idx_notices_active ON notices (is_active, priority DESC, created_at DESC) 
    WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_notices_created_at ON notices (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notices_priority ON notices (priority DESC);
CREATE INDEX IF NOT EXISTS idx_notices_expires ON notices (expires_at) 
    WHERE expires_at IS NOT NULL AND is_active = true;

COMMENT ON TABLE notices IS 'Public notices and announcements';
COMMENT ON COLUMN notices.priority IS 'Higher value = higher priority (0-100)';

-- ============================================================
-- 4. RESULTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS results (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    exam_name VARCHAR(255) NOT NULL,
    exam_code VARCHAR(50),
    score DECIMAL(10, 2) NOT NULL,
    total_marks DECIMAL(10, 2) NOT NULL,
    percentage DECIMAL(5, 2) GENERATED ALWAYS AS (
        CASE WHEN total_marks > 0 THEN ROUND((score / total_marks) * 100, 2) ELSE 0 END
    ) STORED,
    grade VARCHAR(5),
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    remarks TEXT,
    exam_date DATE,
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ,
    
    -- Foreign Key
    CONSTRAINT fk_results_user 
        FOREIGN KEY (user_id) 
        REFERENCES users(id) 
        ON DELETE CASCADE,
    
    -- Constraints
    CONSTRAINT results_score_positive CHECK (score >= 0),
    CONSTRAINT results_total_marks_positive CHECK (total_marks > 0),
    CONSTRAINT results_score_valid CHECK (score <= total_marks),
    CONSTRAINT results_status_check CHECK (status IN ('pending', 'published', 'archived', 'draft')),
    CONSTRAINT results_exam_name_length CHECK (LENGTH(exam_name) >= 2)
);

-- Indexes for results
CREATE INDEX IF NOT EXISTS idx_results_user_id ON results (user_id);
CREATE INDEX IF NOT EXISTS idx_results_user_status ON results (user_id, status);
CREATE INDEX IF NOT EXISTS idx_results_status ON results (status);
CREATE INDEX IF NOT EXISTS idx_results_created_at ON results (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_results_published ON results (published_at DESC) 
    WHERE status = 'published';
CREATE INDEX IF NOT EXISTS idx_results_exam_name ON results USING gin (exam_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_results_user_created ON results (user_id, created_at DESC);

COMMENT ON TABLE results IS 'Exam results for users';
COMMENT ON COLUMN results.percentage IS 'Auto-calculated: (score/total_marks)*100';
COMMENT ON COLUMN results.status IS 'pending, published, archived, draft';

-- ============================================================
-- 5. HELPER FUNCTIONS
-- ============================================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to all tables with updated_at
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
-- 6. CLEANUP FUNCTION FOR EXPIRED TOKENS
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

COMMENT ON FUNCTION cleanup_expired_tokens IS 'Remove expired/revoked tokens older than 7 days';

-- ============================================================
-- NOTES FOR PRODUCTION
-- ============================================================
-- 1. Enable pg_trgm extension for fuzzy search on exam_name:
--    CREATE EXTENSION IF NOT EXISTS pg_trgm;
--
-- 2. Consider partitioning results table by year if > 10M rows:
--    CREATE TABLE results (...) PARTITION BY RANGE (created_at);
--
-- 3. Set up regular VACUUM and ANALYZE jobs
--
-- 4. Configure connection pooling (PgBouncer recommended)
--
-- 5. Add read replicas for high-traffic mobile queries
-- ============================================================
