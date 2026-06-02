-- 
-- AI Document Analytics SaaS - Supabase PostgreSQL Database Schema
-- 

-- Enable UUID generation extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. USERS TABLE
-- Tracks user status, selected subscriptions, and analysis limit usage.
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    plan VARCHAR(50) DEFAULT 'FREE' CHECK (plan IN ('FREE', 'PRO')),
    usage_count INTEGER DEFAULT 0 CHECK (usage_count >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index for fast user retrieval by email during logins
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);

-- 2. FILES TABLE
-- Stores metadatas and plain text contents parsed from uploaded documents.
CREATE TABLE IF NOT EXISTS public.files (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(100) NOT NULL,
    url TEXT, -- Pointing to Supabase bucket file storage if required
    size INTEGER NOT NULL,
    content TEXT, -- Parsed text content from CSV, Excel worksheets, PDFs, or docx
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index for filtering uploaded files by historical users
CREATE INDEX IF NOT EXISTS idx_files_user ON public.files(user_id);

-- 3. ANALYSES TABLE
-- Caches generated AI summary metrics, key points, and corresponding visual charts layout coordinates.
CREATE TABLE IF NOT EXISTS public.analyses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    file_ids UUID[] NOT NULL, -- Array of files correlating together
    summary TEXT NOT NULL,
    insights JSONB DEFAULT '[]'::jsonb, -- Array list of key points and anomalies
    recommendations JSONB DEFAULT '[]'::jsonb, -- Array of strategy action steps
    charts_data JSONB DEFAULT '[]'::jsonb, -- Serialized custom SVG charts config
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index for retrieving analysis history for dashboards
CREATE INDEX IF NOT EXISTS idx_analyses_user ON public.analyses(user_id);

-- 4. CHATS TABLE
-- Manages interactive Q&A discussion rows relating to an analyzed document.
CREATE TABLE IF NOT EXISTS public.chats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    analysis_id UUID REFERENCES public.analyses(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    messages JSONB DEFAULT '[]'::jsonb, -- Complete array of user and assistant responses
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index to query active Q&A threads
CREATE INDEX IF NOT EXISTS idx_chats_analysis ON public.chats(analysis_id);


--
-- TRIGGER: Auto-update timestamps helper
--
CREATE OR REPLACE FUNCTION update_timestamp_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_users_update
    BEFORE UPDATE ON public.users
    FOR EACH ROW
    EXECUTE FUNCTION update_timestamp_column();

CREATE TRIGGER tr_chats_update
    BEFORE UPDATE ON public.chats
    FOR EACH ROW
    EXECUTE FUNCTION update_timestamp_column();
