# Database Troubleshooting Guide

## Current Issue

The application is experiencing a "Tenant or user not found" error from Supabase, which means the database tables and structure haven't been created yet.

## Root Cause Analysis

1. **Missing Database Schema** - The `profiles` and `occupancy` tables don't exist in your Supabase database
2. **Missing RLS Policies** - Row Level Security policies are not configured
3. **Missing Triggers** - The auto-profile creation trigger on signup doesn't exist

## Quick Fix (5 Minutes)

### Option 1: Use Supabase SQL Editor (Easiest)

1. **Go to Supabase Dashboard**
   - Open https://app.supabase.com
   - Log in
   - Select your project

2. **Open SQL Editor**
   - Click "SQL Editor" in left sidebar
   - Click "New query"

3. **Copy & Paste SQL**
   - See `SUPABASE_SETUP_INSTRUCTIONS.md` for complete SQL scripts
   - Run each script

4. **Test**
   - Go to your app's `/auth/signup` page
   - Create an account
   - Should redirect to dashboard

### Option 2: Use Supabase CLI (Programmatic)

```bash
# Install Supabase CLI
npm install -g supabase

# Link your project
supabase link --project-ref your_project_ref

# Run migrations
supabase db push

# Or manually run SQL
supabase db execute < scripts/001_create_tables.sql
```

### Option 3: Use Database GUI

1. In Supabase, go to **Table Editor**
2. Click **+ Create a new table**
3. Create `profiles` table with columns:
   - `id` (UUID, Primary Key)
   - `name` (Text)
   - `email` (Text)
   - `role` (Text, Default: 'user')
   - `checked_in` (Boolean, Default: false)
   - `check_in_time` (Timestamp)
   - `created_at` (Timestamp)

4. Create `occupancy` table with columns:
   - `id` (UUID, Primary Key)
   - `total_seats` (Integer, Default: 30)
   - `occupied_seats` (Integer, Default: 0)
   - `updated_at` (Timestamp)

5. Enable RLS on both tables
6. Create RLS policies (see SQL scripts)

## Detailed Setup Instructions

### Step 1: Verify Supabase Project Exists

```bash
# Check if project is created
curl -i https://your_supabase_url/rest/v1/
```

Should return a response, not "Tenant or user not found"

### Step 2: Check Database Connection

```bash
# Test database connection string
psql "your_postgres_url"
```

If this fails, your POSTGRES_URL is invalid

### Step 3: Run Schema Setup

**Complete SQL Script:**

```sql
-- ============================================
-- 1. CREATE TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  checked_in BOOLEAN NOT NULL DEFAULT FALSE,
  check_in_time TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.occupancy (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  total_seats INTEGER NOT NULL DEFAULT 30,
  occupied_seats INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- 2. ENABLE ROW LEVEL SECURITY
-- ============================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.occupancy ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 3. CREATE RLS POLICIES
-- ============================================

-- Profiles - Users can view/edit their own profile
CREATE POLICY "users_can_view_own_profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "users_can_update_own_profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "allow_profile_creation" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Admin policies
CREATE POLICY "admin_can_view_all" ON public.profiles
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Occupancy - All authenticated users can view and update
CREATE POLICY "authenticated_can_view_occupancy" ON public.occupancy
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "authenticated_can_update_occupancy" ON public.occupancy
  FOR UPDATE USING (auth.uid() IS NOT NULL);

CREATE POLICY "admin_can_insert_occupancy" ON public.occupancy
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- ============================================
-- 4. INSERT INITIAL DATA
-- ============================================

INSERT INTO public.occupancy (total_seats, occupied_seats) 
VALUES (30, 0)
ON CONFLICT DO NOTHING;

-- ============================================
-- 5. CREATE TRIGGER FUNCTION
-- ============================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email, role, checked_in)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'name', 'User'),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'role', 'user'),
    FALSE
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- ============================================
-- 6. CREATE TRIGGER
-- ============================================

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
```

## Verifying Setup

### Check Tables Exist

In Supabase SQL Editor:
```sql
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
```

Should return: `occupancy`, `profiles`

### Check RLS Enabled

```sql
SELECT schemaname, tablename, rowsecurity
FROM pg_tables 
WHERE schemaname = 'public';
```

Should show `rowsecurity = TRUE` for both tables

### Check Initial Data

```sql
SELECT * FROM public.occupancy;
```

Should return 1 row with total_seats=30, occupied_seats=0

## Testing After Setup

1. **Create Account:**
   - Go to http://localhost:3000/auth/signup
   - Fill in name, email, password
   - Click "Sign Up"
   - Should see success message

2. **Check Profile Created:**
   - In Supabase, go to Table Editor → profiles
   - You should see your profile with your email

3. **Login:**
   - Go to http://localhost:3000/auth/login
   - Enter email and password
   - Should redirect to dashboard

## Common Errors & Fixes

| Error | Cause | Fix |
|-------|-------|-----|
| "Tenant or user not found" | Tables don't exist | Run SQL scripts |
| "Invalid login credentials" | User doesn't exist in auth | Sign up first |
| "Email not confirmed" | Email verification enabled | Disable or verify email |
| "Permission denied" | RLS policies incorrect | Check policy syntax |
| "column \"X\" does not exist" | Wrong table structure | Recreate table |
| "FATAL: Tenant or user not found" | Invalid project/user | Check POSTGRES_URL |

## Environment Variables Checklist

Make sure these are set in Vercel:

- ✓ `NEXT_PUBLIC_SUPABASE_URL` - Your Supabase project URL
- ✓ `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Your anon key
- ✓ `SUPABASE_SERVICE_ROLE_KEY` - Your service role key
- ✓ `POSTGRES_URL` - Database connection string
- ✓ `POSTGRES_URL_NON_POOLING` - Non-pooling connection string
- ✓ `NEXT_PUBLIC_APP_URL` - Your app URL (http://localhost:3000 or https://your-domain.com)

All should be filled in from your Supabase project settings.

## Debug Endpoints

Check health status:
```
http://localhost:3000/api/health
```

Should show all environment variables are present.

## Still Having Issues?

1. **Verify Supabase Project**
   - Go to https://app.supabase.com
   - Check project status is ACTIVE (green)

2. **Test Database Connection**
   - Try connecting with psql using your POSTGRES_URL

3. **Check Logs**
   - In Vercel Deployments, check the build and runtime logs

4. **Contact Support**
   - Supabase: https://supabase.com/support
   - Vercel: https://vercel.com/help
   - v0: Open an issue or contact support
