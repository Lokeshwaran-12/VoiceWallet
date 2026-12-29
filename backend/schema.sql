-- VoiceWallet Database Schema
-- Run once on Supabase to create all tables

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transactions (
    id VARCHAR(50) PRIMARY KEY,
    user_name VARCHAR(100) NOT NULL DEFAULT 'default',
    type VARCHAR(20) NOT NULL,
    item VARCHAR(200) NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    category VARCHAR(100),
    payment_method VARCHAR(50) DEFAULT 'Cash',
    party VARCHAR(100),
    status VARCHAR(20) DEFAULT 'unpaid',
    disputed BOOLEAN DEFAULT FALSE,
    timestamp TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS parties (
    id VARCHAR(50) PRIMARY KEY,
    user_name VARCHAR(100) NOT NULL DEFAULT 'default',
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tracks (
    id VARCHAR(50) PRIMARY KEY,
    user_name VARCHAR(100) NOT NULL DEFAULT 'default',
    kind VARCHAR(20) NOT NULL,
    title VARCHAR(200) NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    paid DECIMAL(12,2) DEFAULT 0,
    due_date VARCHAR(20),
    done BOOLEAN DEFAULT FALSE,
    direction VARCHAR(20) DEFAULT 'pay',
    party VARCHAR(100),
    months INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS call_log (
    id SERIAL PRIMARY KEY,
    user_name VARCHAR(100) NOT NULL DEFAULT 'default',
    party_name VARCHAR(100),
    phone VARCHAR(20),
    total_amount DECIMAL(12,2),
    call_id VARCHAR(100),
    result VARCHAR(50),
    call_status VARCHAR(50),
    debtor_response TEXT,
    promise_date VARCHAR(20),
    transaction_ids TEXT,
    called_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS followups (
    id SERIAL PRIMARY KEY,
    user_name VARCHAR(100) NOT NULL DEFAULT 'default',
    party_name VARCHAR(100),
    promise_date VARCHAR(20),
    amount DECIMAL(12,2),
    done BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS voice_clone (
    id SERIAL PRIMARY KEY,
    user_name VARCHAR(100) UNIQUE NOT NULL DEFAULT 'default',
    voice_id VARCHAR(200),
    owner_name VARCHAR(100),
    language VARCHAR(20),
    reference_text TEXT,
    filename VARCHAR(200),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reminder_settings (
    id SERIAL PRIMARY KEY,
    user_name VARCHAR(100) UNIQUE NOT NULL DEFAULT 'default',
    min_amount DECIMAL(12,2) DEFAULT 500,
    days_before_call INTEGER DEFAULT 7,
    max_retries INTEGER DEFAULT 3,
    call_hour INTEGER DEFAULT 10,
    enabled BOOLEAN DEFAULT TRUE,
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for fast user-scoped queries
CREATE INDEX IF NOT EXISTS idx_transactions_user ON transactions(user_name);
CREATE INDEX IF NOT EXISTS idx_transactions_timestamp ON transactions(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_parties_user ON parties(user_name);
CREATE INDEX IF NOT EXISTS idx_tracks_user ON tracks(user_name);
CREATE INDEX IF NOT EXISTS idx_call_log_user ON call_log(user_name);
CREATE INDEX IF NOT EXISTS idx_call_log_party ON call_log(party_name);
