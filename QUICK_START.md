# 🚀 Quick Start - Get Your App Working in 5 Minutes

## The Problem
Database schema doesn't exist → Can't sign up → Can't log in

## The Solution
Run SQL scripts in Supabase → Database created → App works!

---

## 5-Minute Setup

### Step 1: Open Supabase (1 min)
```
1. Go to https://app.supabase.com
2. Log in
3. Click your project: v0-tracklyn-occupancy-system
```

### Step 2: Open SQL Editor (1 min)
```
1. Click "SQL Editor" in left sidebar
2. Click "+ New query"
```

### Step 3: Copy SQL Script (2 min)

Copy and paste this entire script, then click **Run**:

```sql
-- Create tables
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

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.occupancy ENABLE ROW LEVEL SECURITY;

-- Drop old policies
DROP POLICY IF EXISTS "users_can_view_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "users_can_update_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "allow_profile_creation" ON public.profiles;
DROP POLICY IF EXISTS "admin_can_view_all" ON public.profiles;
DROP POLICY IF EXISTS "authenticated_can_view_occupancy" ON public.occupancy;
DROP POLICY IF EXISTS "authenticated_can_update_occupancy" ON public.occupancy;
DROP POLICY IF EXISTS "admin_can_insert_occupancy" ON public.occupancy;

-- Create policies
CREATE POLICY "users_can_view_own_profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "users_can_update_own_profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "allow_profile_creation" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "admin_can_view_all" ON public.profiles FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY "authenticated_can_view_occupancy" ON public.occupancy FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "authenticated_can_update_occupancy" ON public.occupancy FOR UPDATE USING (auth.uid() IS NOT NULL);
CREATE POLICY "admin_can_insert_occupancy" ON public.occupancy FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Insert initial data
INSERT INTO public.occupancy (total_seats, occupied_seats) VALUES (30, 0) ON CONFLICT DO NOTHING;

-- Create trigger function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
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

-- Create trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
```

✅ **Success if no red errors appear!**

### Step 4: Verify (1 min)
```
1. Click "Table Editor" in sidebar
2. Look for "profiles" and "occupancy" tables
3. Click "occupancy" → should see 1 row with total_seats=30
```

---

## Done! Now Test It

### Test Signup
1. Go to http://localhost:3000/auth/signup
2. Fill in:
   - Name: Test User
   - Email: test@example.com
   - Password: password123
3. Click "Sign Up" → Should work!

### Test Login
1. Go to http://localhost:3000/auth/login
2. Enter:
   - Email: test@example.com
   - Password: password123
3. Click "Sign In" → Should redirect to dashboard!

---

## If Something Goes Wrong

### ❌ "Tenant or user not found"
→ SQL script didn't run, try again

### ❌ "Invalid login credentials"
→ Your account doesn't exist, signup first

### ❌ Still having issues?
→ See `COMPLETE_SETUP_CHECKLIST.md` for detailed steps
→ See `DATABASE_TROUBLESHOOTING.md` for solutions

---

## All Set! 🎉

Your app is now fully functional with:
- ✅ User signup
- ✅ User login
- ✅ Session management
- ✅ Dashboard access
- ✅ Error handling

For more details, see the other documentation files in the root directory.
