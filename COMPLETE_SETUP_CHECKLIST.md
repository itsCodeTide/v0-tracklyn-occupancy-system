# Complete Setup Checklist for Tracklyn Occupancy System

Follow this checklist to get your application fully working with login and signup.

## Phase 1: Verify Supabase Project (5 minutes)

- [ ] Go to https://app.supabase.com
- [ ] Log in with your account
- [ ] Select the project: **v0-tracklyn-occupancy-system**
- [ ] Check project status is **ACTIVE** (green indicator)
- [ ] Go to **Settings** → **Project** → **Status**
- [ ] Verify database is running

## Phase 2: Set Up Database Schema (10 minutes)

### Using Supabase SQL Editor (Recommended)

1. [ ] In Supabase dashboard, click **SQL Editor** in left sidebar
2. [ ] Click **+ New query**
3. [ ] Copy entire SQL script below and paste
4. [ ] Click **Run**

**SQL Script to Execute:**

```sql
-- Create profiles table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  checked_in BOOLEAN NOT NULL DEFAULT FALSE,
  check_in_time TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create occupancy table
CREATE TABLE IF NOT EXISTS public.occupancy (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  total_seats INTEGER NOT NULL DEFAULT 30,
  occupied_seats INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.occupancy ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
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

-- Create trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
```

5. [ ] Confirm execution succeeds (no error messages)

### Verify Schema Created

1. [ ] Click **Table Editor** in left sidebar
2. [ ] Confirm you see two tables:
   - [ ] `profiles` table
   - [ ] `occupancy` table
3. [ ] Click on `occupancy` table
4. [ ] Confirm it has 1 row with `total_seats: 30`, `occupied_seats: 0`

## Phase 3: Configure Environment Variables (5 minutes)

All environment variables should already be set from Supabase integration.

### Verify in Vercel

1. [ ] Go to https://vercel.com/dashboard
2. [ ] Select your project
3. [ ] Go to **Settings** → **Environment Variables** (or **Vars**)
4. [ ] Verify these are present and have values:
   - [ ] `NEXT_PUBLIC_SUPABASE_URL` (should look like `https://qfxncrkrlyowevoduqwg.supabase.co`)
   - [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY` (should start with `eyJ...`)
   - [ ] `SUPABASE_SERVICE_ROLE_KEY` (long string)
   - [ ] `POSTGRES_URL` (connection string)
   - [ ] `POSTGRES_URL_NON_POOLING` (alternative connection string)

### Set Missing Variables

If any are missing:

1. [ ] Go to Supabase Settings → **API**
2. [ ] Copy the required keys
3. [ ] Paste into Vercel environment variables
4. [ ] Save/Redeploy

### Add Application URL

1. [ ] Add `NEXT_PUBLIC_APP_URL`:
   - For local: `http://localhost:3000`
   - For production: `https://your-domain.com`

## Phase 4: Test Signup (2 minutes)

1. [ ] Open your app in browser
2. [ ] Go to `/auth/signup` or click "Sign Up"
3. [ ] Fill in:
   - [ ] Name: `Test User`
   - [ ] Email: `test@example.com`
   - [ ] Password: `password123`
   - [ ] Confirm Password: `password123`
4. [ ] Click "Sign Up"
5. [ ] Should see success message
6. [ ] Should redirect to success page

### Verify in Supabase

1. [ ] Go to Supabase → **Authentication** → **Users**
2. [ ] Confirm `test@example.com` appears in users list
3. [ ] Go to **Table Editor** → **profiles**
4. [ ] Confirm profile was created with your test user data

## Phase 5: Test Login (2 minutes)

1. [ ] Go to `/auth/login` or click "Log In"
2. [ ] Enter:
   - [ ] Email: `test@example.com`
   - [ ] Password: `password123`
3. [ ] Click "Sign In"
4. [ ] Should redirect to `/dashboard`
5. [ ] Should see dashboard content

## Phase 6: Test Dashboard Features (3 minutes)

1. [ ] Check dashboard loads without errors
2. [ ] Check occupancy display shows 0/30 occupied
3. [ ] Check any admin features (if applicable)
4. [ ] Check logout button works
5. [ ] After logout, should redirect to `/auth/login`

## Phase 7: Verify Error Handling

Test various error scenarios to ensure proper error messages:

1. [ ] Try signup with existing email
   - Should show "An account with this email already exists"
2. [ ] Try login with wrong password
   - Should show "Invalid email or password"
3. [ ] Try signup with password < 6 characters
   - Should show "Password must be at least 6 characters"
4. [ ] Try signup with mismatched passwords
   - Should show "Passwords do not match"

## Phase 8: Performance Check

1. [ ] Load `/api/health` endpoint
2. [ ] Should return configuration status
3. [ ] Check browser console for any errors
4. [ ] Check Network tab for failed requests
5. [ ] Check response times are < 1 second

## Phase 9: Final Deployment

1. [ ] Push code to GitHub
2. [ ] Verify Vercel deployment succeeds
3. [ ] Test all features on production URL
4. [ ] Check error logs in Vercel
5. [ ] Monitor for any issues

## Troubleshooting

If you encounter any issues:

### "Tenant or user not found"
- [ ] Verify SQL scripts were executed
- [ ] Check POSTGRES_URL is correct
- [ ] Verify tables exist in Supabase

### "Invalid login credentials"
- [ ] Make sure you signed up first
- [ ] Check email and password are correct
- [ ] Check user exists in auth.users

### "Failed to fetch"
- [ ] Check network connection
- [ ] Verify NEXT_PUBLIC_SUPABASE_URL is correct
- [ ] Check CORS settings in Supabase

### "Email not confirmed"
- [ ] Go to Supabase auth settings
- [ ] Disable email confirmation requirement (or set up email provider)

## Support Resources

- **Supabase Docs**: https://supabase.com/docs
- **v0 Documentation**: https://v0.app
- **Vercel Help**: https://vercel.com/help
- **SQL Migration Guide**: See `SUPABASE_SETUP_INSTRUCTIONS.md`
- **Troubleshooting**: See `DATABASE_TROUBLESHOOTING.md`

## Success Criteria

✓ Signup works and creates user and profile
✓ Login works and redirects to dashboard
✓ Logout works and clears session
✓ Error messages are helpful and clear
✓ No console errors or warnings
✓ Database schema matches requirements
✓ RLS policies are working
✓ All environment variables configured

---

**Timeline**: Total setup should take ~30 minutes start to finish

Once all checkboxes are complete, your Tracklyn Occupancy System is ready for use!
