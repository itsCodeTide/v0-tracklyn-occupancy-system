# Tracklyn Occupancy System - Setup Guide

## Environment Variables

The application requires the following environment variables to be set in your Vercel project:

### Required Supabase Variables
- **NEXT_PUBLIC_SUPABASE_URL**: Your Supabase project URL (e.g., `https://qfxncrkrlyowevoduqwg.supabase.co`)
- **NEXT_PUBLIC_SUPABASE_ANON_KEY**: Your Supabase anonymous/public API key
- **SUPABASE_URL**: Same as NEXT_PUBLIC_SUPABASE_URL
- **SUPABASE_ANON_KEY**: Same as NEXT_PUBLIC_SUPABASE_ANON_KEY
- **SUPABASE_SERVICE_ROLE_KEY**: Your Supabase service role key
- **SUPABASE_JWT_SECRET**: Your Supabase JWT secret

### Optional Variables
- **NEXT_PUBLIC_APP_URL**: The URL of your application (e.g., `https://your-domain.com`). This is used for email confirmation links. If not set, it defaults to `http://localhost:3000` for development.

## How to Set Environment Variables in Vercel

1. Go to your Vercel project settings
2. Click on the **Settings** tab
3. Go to **Environment Variables**
4. Add each variable with its corresponding value

## Troubleshooting

### "fetch failed" or "ENOTFOUND" Errors

This error occurs when the application cannot reach the Supabase server. This can happen for several reasons:

#### 1. Missing or Incorrect Environment Variables
- Verify that all required Supabase variables are set in Vercel project settings
- Ensure the values are exactly as provided by Supabase (no extra spaces or quotes)
- The NEXT_PUBLIC_SUPABASE_URL should start with `https://`

#### 2. Supabase Project Status
- Make sure your Supabase project is active and not paused
- Check Supabase status page for any ongoing issues

#### 3. Network/Connectivity Issues
- If you're testing locally, ensure you have internet connectivity
- If deploying to Vercel, the application requires outbound HTTPS access to Supabase

#### 4. Redeploy After Setting Variables
- After adding environment variables, redeploy your application
- New environment variables are only loaded during the build process

## Testing the Setup

1. **Check Environment Variables** (if you have access to logs):
   ```bash
   curl https://your-domain.com/api/health
   ```
   This endpoint will show whether your Supabase configuration is detected.

2. **Test Login**:
   - Navigate to `https://your-domain.com/auth/login`
   - Enter a test email and password
   - You should see either a login success or a clear error message

3. **Test Signup**:
   - Navigate to `https://your-domain.com/auth/signup`
   - Fill in the form and submit
   - You should be redirected to a signup success page or see an error

## Architecture

### Authentication Flow
1. User submits login/signup form
2. Form data is sent to server action (`signIn` or `signUp`)
3. Server action uses Supabase SDK to authenticate
4. On success, user is redirected to dashboard
5. Session is maintained via cookies (managed by Supabase SSR)

### Protected Routes
- `/dashboard` - Protected by middleware, redirects to login if not authenticated
- `/admin` - Protected by middleware, redirects to login if not authenticated
- `/auth/*` - Redirects to dashboard if already authenticated

### Error Handling
- Client-side validation before submission
- Server-side error messages with user-friendly descriptions
- Network error detection and graceful fallbacks
- Debug logging in console for troubleshooting

## Common Issues and Solutions

### Issue: "Invalid email or password" on every attempt
**Solution**: Verify the email and password are correct. Make sure the user account exists in your Supabase auth.

### Issue: Email confirmation required but email never sent
**Solution**: Check your Supabase email settings and ensure email confirmations are enabled in your project settings.

### Issue: Redirects not working after successful login
**Solution**: Ensure `NEXT_PUBLIC_APP_URL` is correctly set if your domain has changed. Clear browser cookies and try again.

## Support

If you encounter issues:
1. Check the browser console for error messages (F12 → Console tab)
2. Verify all environment variables are set correctly
3. Check Supabase project status and settings
4. Review the debug logs in the browser console for more details

For more information on Supabase authentication, visit: https://supabase.com/docs/guides/auth
