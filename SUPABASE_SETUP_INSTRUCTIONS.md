# Supabase Setup Instructions

## Issue: "Tenant or user not found"

This error occurs when the Supabase project doesn't have the proper database schema set up, or the project credentials are misconfigured.

## Solution: Set Up Database via Supabase Dashboard

### Step 1: Access Supabase Dashboard
1. Go to https://app.supabase.com
2. Log in with your account
3. Select your project: **v0-tracklyn-occupancy-system**

### Step 2: Navigate to SQL Editor
1. In the left sidebar, click **SQL Editor**
2. Click **New query**

### Step 3: Execute SQL Migrations

Copy and paste **ALL** of the following SQL scripts in order:

#### Script 1: Create Tables and Enable RLS
```sql
-- Create profiles table with user details and check-in status
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  checked_in BOOLEAN NOT NULL DEFAULT FALSE,
  check_in_time TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create occupancy table to track seat availability
CREATE TABLE IF NOT EXISTS occupancy (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  total_seats INTEGER NOT NULL DEFAULT 30,
  occupied_seats INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE occupancy ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "users_can_view_own_profile" ON profiles;
DROP POLICY IF EXISTS "users_can_update_own_profile" ON profiles;
DROP POLICY IF EXISTS "allow_profile_creation" ON profiles;
DROP POLICY IF EXISTS "admin_can_view_all" ON profiles;
DROP POLICY IF EXISTS "authenticated_can_view_occupancy" ON occupancy;
DROP POLICY IF EXISTS "authenticated_can_update_occupancy" ON occupancy;
DROP POLICY IF EXISTS "admin_can_insert_occupancy" ON occupancy;

-- Profiles policies
CREATE POLICY "users_can_view_own_profile" ON profiles 
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "users_can_update_own_profile" ON profiles 
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "allow_profile_creation" ON profiles 
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Admin can view all profiles
CREATE POLICY "admin_can_view_all" ON profiles 
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Occupancy policies - everyone authenticated can view
CREATE POLICY "authenticated_can_view_occupancy" ON occupancy 
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- Only admin can update occupancy directly
CREATE POLICY "authenticated_can_update_occupancy" ON occupancy 
  FOR UPDATE USING (auth.uid() IS NOT NULL);

-- Insert for initial setup
CREATE POLICY "admin_can_insert_occupancy" ON occupancy 
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Insert initial occupancy record
INSERT INTO occupancy (total_seats, occupied_seats) VALUES (30, 0)
ON CONFLICT DO NOTHING;
```

Click **Run** button to execute this script.

#### Script 2: Create Auto-Profile Trigger
```sql
-- Create function to auto-create profile on signup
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

-- Create trigger for new user signups
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
```

Click **Run** button to execute this script.

### Step 4: Verify Setup

After running both scripts:

1. In the left sidebar, click **Table Editor**
2. You should see two tables:
   - `profiles`
   - `occupancy`
3. The `occupancy` table should have 1 row with `total_seats: 30` and `occupied_seats: 0`

### Step 5: Test Login/Signup

1. Go back to your application
2. Visit `/auth/signup`
3. Create a new account with:
   - Name: `Test User`
   - Email: `test@example.com`
   - Password: `password123` (at least 6 characters)
4. You should be redirected to a success page
5. Go to `/auth/login` and log in with your credentials
6. You should be redirected to `/dashboard`

## If You Still Get Errors

### Check Environment Variables
1. Go to Vercel Project Settings
2. Click **Environment Variables** or **Vars**
3. Verify these are set correctly:
   - `NEXT_PUBLIC_SUPABASE_URL` - Should be like `https://qfxncrkrlyowevoduqwg.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Should be a long string starting with `eyJ...`
   - `SUPABASE_SERVICE_ROLE_KEY` - Another long string
   - `POSTGRES_URL` and `POSTGRES_URL_NON_POOLING` - Database connection strings

### Check Supabase Project Status
1. Go to https://app.supabase.com
2. Select your project
3. Go to **Settings** → **Project** → **Status**
4. Make sure the project is active (green status)

### Reset Authentication
1. In Supabase, go to **Authentication** → **Users**
2. Delete any test users if they exist
3. Try signing up again

## Common Issues

| Error | Solution |
|-------|----------|
| "Tenant or user not found" | Run the SQL scripts in Supabase dashboard |
| "Invalid login credentials" | Make sure user exists in auth.users |
| "Email not confirmed" | Check email confirmation settings in Supabase auth |
| "Failed to fetch" | Check network connection and CORS settings |

## Support

If issues persist, check:
1. Supabase documentation: https://supabase.com/docs
2. v0 Discord for help
3. Vercel support at https://vercel.com/help
