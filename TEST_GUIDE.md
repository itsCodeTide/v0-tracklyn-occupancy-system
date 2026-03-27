# Testing the Authentication System

## Pre-Test Checklist

- [ ] All environment variables are set in Vercel project settings
- [ ] You've redeployed the application after setting environment variables
- [ ] Your Supabase project is active (not paused)
- [ ] You have internet connectivity

## Test Scenarios

### Test 1: Signup with New Account

**Steps:**
1. Navigate to `/auth/signup`
2. Fill in:
   - Name: "Test User"
   - Email: "testuser-[timestamp]@example.com" (use a unique email each time)
   - Password: "TestPassword123"
   - Confirm Password: "TestPassword123"
3. Click "Sign up"

**Expected Result:**
- Should redirect to `/auth/signup-success` page
- Should see confirmation message
- User should be created in Supabase auth

**If Failed:**
- Check browser console for error messages
- Verify email format is valid
- If "user already registered", use a different email
- If "fetch failed", check environment variables

### Test 2: Signup with Invalid Inputs

**Steps:**
1. Navigate to `/auth/signup`
2. Try submitting with:
   - Empty fields
   - Password too short (less than 6 chars)
   - Non-matching passwords

**Expected Result:**
- Should show validation error messages
- Should NOT submit the form

### Test 3: Login with Valid Credentials

**Steps:**
1. Use the email from Test 1
2. Navigate to `/auth/login`
3. Enter:
   - Email: (from Test 1)
   - Password: "TestPassword123"
4. Click "Sign in"

**Expected Result:**
- Should redirect to `/dashboard`
- Should be able to see dashboard content
- Session cookie should be set

**If Failed:**
- Check if user account was created in Test 1
- Verify exact email and password match
- Check for "email not confirmed" message (if email confirmation required)

### Test 4: Login with Invalid Credentials

**Steps:**
1. Navigate to `/auth/login`
2. Try:
   - Wrong password with correct email
   - Non-existent email

**Expected Result:**
- Should see "Invalid email or password" message
- Should NOT redirect to dashboard
- Should stay on login page

### Test 5: Protected Routes

**Steps:**
1. Open an incognito/private browser window
2. Try to navigate to `/dashboard` without logging in

**Expected Result:**
- Should redirect to `/auth/login`
- Should NOT be able to access dashboard without authentication

### Test 6: Session Persistence

**Steps:**
1. Login with valid credentials (Test 3)
2. Refresh the page while on dashboard
3. Close and reopen the browser (same session)

**Expected Result:**
- Should remain logged in after refresh
- Should remain logged in after reopening browser
- Session cookie should be maintained

### Test 7: Logout

**Steps:**
1. Login with valid credentials
2. Click logout button (if available on navbar)
3. Try to access `/dashboard`

**Expected Result:**
- Should redirect to `/auth/login`
- Session should be cleared
- Should not be able to access protected routes

### Test 8: Signup Success Page

**Steps:**
1. Complete signup successfully
2. Verify you're on `/auth/signup-success`

**Expected Result:**
- Page should display success message
- Should have a link to login page
- Should clearly explain next steps (check email if confirmation required)

## Browser Console Debugging

To get more detailed error information:

1. Open browser Developer Tools (F12)
2. Go to Console tab
3. Look for messages starting with `[v0]`
4. These messages include:
   - Email being attempted
   - Error details
   - Password validation issues
   - Network errors

Example console output:
```
[v0] Attempting signup with email: test@example.com
[v0] Signup returned error: user already registered
```

## API Health Check

To verify Supabase connection:

1. Navigate to `/api/health`
2. You should see a JSON response with:
   - `hasSupabaseUrl`: true/false
   - `hasSupabaseKey`: true/false
   - `supabaseUrlLength`: (should be > 0)

Example response:
```json
{
  "timestamp": "2026-03-27T10:30:00.000Z",
  "environment": {
    "nodeEnv": "production",
    "hasSupabaseUrl": true,
    "hasSupabaseKey": true,
    "supabaseUrlLength": 45,
    "supabaseKeyLength": 40
  },
  "supabaseCheck": {
    "url": "Set (hidden)",
    "key": "Set (hidden)"
  }
}
```

If you see `false` for `hasSupabaseUrl` or `hasSupabaseKey`, your environment variables are not set correctly.

## Performance Notes

- First signup may take slightly longer as it creates auth user and profile
- Login should be instant if credentials are correct
- Network latency will affect response times (slower on slower connections)

## Error Messages Reference

| Error Message | Meaning | Solution |
|---|---|---|
| "Invalid email or password" | Wrong credentials | Verify email/password are correct |
| "An account with this email already exists" | Email already registered | Use different email or try login |
| "Please confirm your email address" | Email confirmation required | Check email and click confirmation link |
| "Password must be at least 6 characters" | Password too short | Use longer password |
| "Passwords do not match" | Confirm password doesn't match | Ensure both passwords are identical |
| "Unable to connect to authentication service" | Network error | Check internet, retry or check Supabase status |
| "Invalid redirect URL" | Environment variable issue | Verify NEXT_PUBLIC_APP_URL is set correctly |

## Cleanup After Testing

1. Delete test users from Supabase dashboard if needed
2. Clear browser cookies if you want to simulate fresh login
3. Test in incognito mode to avoid cached sessions

## Success Criteria

All tests pass when:
- ✅ Can signup with new account
- ✅ Can login with valid credentials
- ✅ Cannot login with invalid credentials
- ✅ Protected routes redirect to login when not authenticated
- ✅ Session persists after refresh
- ✅ Can logout successfully
- ✅ No fetch/ENOTFOUND errors in console
- ✅ All error messages are clear and helpful
