# Quick Fix Reference - Signup/Login Fetch Failed Issues

## If You're Seeing "fetch failed" Errors

### Immediate Checklist (5 minutes)

1. **Check Environment Variables** 
   - Go to Vercel Project Settings → Environment Variables
   - Verify these exist and are not empty:
     - [ ] NEXT_PUBLIC_SUPABASE_URL (should start with https://)
     - [ ] NEXT_PUBLIC_SUPABASE_ANON_KEY
     - [ ] SUPABASE_URL
     - [ ] SUPABASE_ANON_KEY
     - [ ] SUPABASE_SERVICE_ROLE_KEY
     - [ ] SUPABASE_JWT_SECRET

2. **Redeploy Application**
   - Click "Deploy" or "Redeploy" in Vercel
   - Environment variables only load during build

3. **Clear Browser Cache**
   - Open Developer Tools (F12)
   - Hard refresh (Ctrl+Shift+R or Cmd+Shift+R)
   - Check Application → Cookies and delete all

4. **Test Again**
   - Try signup at `/auth/signup`
   - Try login at `/auth/login`
   - Check console (F12 → Console) for `[v0]` messages

### Health Check (1 minute)

Visit: `https://your-domain.com/api/health`

Expected response:
```json
{
  "supabaseCheck": {
    "url": "Set (hidden)",
    "key": "Set (hidden)"
  }
}
```

If you see:
```json
{
  "supabaseCheck": {
    "url": "NOT SET",
    "key": "NOT SET"
  }
}
```

→ **Your environment variables are not set!** Go back to step 1.

## Common Error Messages & Solutions

| Error | Cause | Fix |
|-------|-------|-----|
| "Unable to connect to auth service" | Supabase unreachable or env vars not set | Check `/api/health`, verify env vars |
| "Invalid email or password" | Wrong credentials | Verify email/password are correct |
| "An account with this email already exists" | Email already registered | Use different email or try login |
| "Please confirm your email address" | Email confirmation required | Check email for confirmation link |
| "fetch failed" / "ENOTFOUND" | Network or env var issue | Redeploy + check env vars |

## Step-by-Step Fix Process

### Step 1: Verify Environment Variables (Vercel)
```
Settings → Environment Variables
Check that ALL of these are present:
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY
- SUPABASE_URL
- SUPABASE_ANON_KEY
- SUPABASE_SERVICE_ROLE_KEY
- SUPABASE_JWT_SECRET
```

### Step 2: Redeploy
```
Click "Deploy" or "Redeploy" button in Vercel
Wait for deployment to complete
```

### Step 3: Test Health Endpoint
```
Visit: https://your-domain.com/api/health
Should see: "url": "Set (hidden)", "key": "Set (hidden)"
If NOT set: Go back to Step 1
```

### Step 4: Test Signup
```
1. Go to https://your-domain.com/auth/signup
2. Fill form with unique test email
3. Click "Sign up"
4. Watch browser console for [v0] messages
```

### Step 5: Test Login
```
1. Go to https://your-domain.com/auth/login
2. Use email/password from signup
3. Click "Sign in"
4. Should redirect to /dashboard
```

## Browser Console Debugging

Open Developer Tools: **F12**

### Good Signs
```
[v0] Attempting signup with email: test@example.com
[v0] Attempting login with email: test@example.com
(No errors, then redirect to success/dashboard)
```

### Bad Signs
```
[v0] Signup exception in action: Error: fetch failed
[v0] Auth error details: { error: TypeError... }
[v0] Missing Supabase environment variables
```

## Environment Variable Sources

Your environment variables should come from:
- **NEXT_PUBLIC_SUPABASE_URL** → Copy from Supabase project settings
- **NEXT_PUBLIC_SUPABASE_ANON_KEY** → Copy from Supabase API section
- **SUPABASE_SERVICE_ROLE_KEY** → Copy from Supabase API section (hidden)
- **SUPABASE_JWT_SECRET** → Copy from Supabase project settings

All from: https://app.supabase.com → Your Project → Settings

## File Changes Summary

Files that were fixed:
- ✅ `lib/supabase/server.ts` - Now validates env vars
- ✅ `lib/supabase/client.ts` - Now validates env vars
- ✅ `lib/supabase/proxy.ts` - Now handles errors gracefully
- ✅ `app/auth/actions.ts` - Enhanced error handling
- ✅ `app/auth/login/page.tsx` - Better error display
- ✅ `app/auth/signup/page.tsx` - Better error display
- ✨ `app/api/health/route.ts` - New diagnostics endpoint

## Before & After

**Before Fix:**
- ❌ Cryptic "fetch failed" errors
- ❌ No way to diagnose the issue
- ❌ Users left confused
- ❌ No helpful error messages

**After Fix:**
- ✅ Clear error messages
- ✅ `/api/health` endpoint for diagnostics
- ✅ Console logging with `[v0]` prefix
- ✅ Friendly error messages for users
- ✅ Graceful handling of network issues

## Still Having Issues?

1. **Check `/api/health` endpoint first**
   - If env vars are NOT set: Go to Vercel Settings → Environment Variables
   - If env vars ARE set: Continue to step 2

2. **Check Supabase Project Status**
   - Visit https://app.supabase.com
   - Make sure project isn't paused
   - Check status page for outages

3. **Check Browser Console**
   - Press F12
   - Go to Console tab
   - Look for `[v0]` messages
   - Copy any error messages

4. **Verify Internet Connectivity**
   - Make sure you have internet
   - Try accessing other websites

5. **Try Incognito Window**
   - Open in private/incognito mode
   - This avoids browser cache issues

## Support Resources

- **Setup Help**: Read `SETUP_GUIDE.md`
- **Testing Steps**: Follow `TEST_GUIDE.md`
- **Technical Details**: See `IMPLEMENTATION_NOTES.md`
- **Fix Summary**: Review `FIXES_SUMMARY.md`

## Key Points to Remember

1. Environment variables MUST be set in Vercel (not .env.local)
2. Changes to env vars require a REDEPLOY
3. Health check `/api/health` is your first diagnostic tool
4. Console logs with `[v0]` prefix are your friend
5. Check Supabase status before assuming the worst

---

**TL;DR**: Set env vars in Vercel → Redeploy → Check `/api/health` → Test signup/login
