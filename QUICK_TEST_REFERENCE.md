# Quick Test Reference Card

## 🚀 Start Testing Now

### Test Accounts
```
test@example.com / password123
admin@example.com / admin123
(Or create your own via signup)
```

### URLs
```
Signup:    http://localhost:3000/auth/signup
Login:     http://localhost:3000/auth/login
Dashboard: http://localhost:3000/dashboard
```

## ✅ Test Flows

### 1️⃣ Signup Flow (2 min)
```
1. Go to /auth/signup
2. Email: newtester@test.com
3. Password: test123456
4. Confirm: test123456
5. Name: Test User
6. Click "Sign up"
✓ See success message
✓ Get redirected to success page
```

### 2️⃣ Login Flow (2 min)
```
1. Go to /auth/login
2. Email: test@example.com
3. Password: password123
4. Click "Sign in"
✓ Cookies are set
✓ Redirects to /dashboard
✓ Dashboard loads successfully
```

### 3️⃣ Dashboard Test (1 min)
```
1. While logged in, view /dashboard
✓ Content is visible
2. Click "Logout" button
✓ Redirected to /auth/login
✓ Cookies cleared
```

### 4️⃣ Protected Routes (1 min)
```
1. Logout completely
2. Try to access /dashboard directly
✓ Automatically redirects to /auth/login
```

### 5️⃣ Error Testing (2 min)
```
Wrong credentials:
- Email: test@example.com
- Password: wrongpassword
✓ See: "Invalid credentials"

Missing field:
- Leave email empty
- Try to submit
✓ See: "Please fill in all fields"

Existing email (signup):
- Email: test@example.com (already exists)
✓ See: "User already exists"

Short password:
- Password: 12345 (less than 6 chars)
✓ See: "Password must be at least 6 characters"
```

## 🔍 Debug Mode

Check browser console for `[v0]` messages:
```
[v0] Starting signin process for: test@example.com
[v0] Using app URL: http://localhost:3000
[v0] Signin API response status: 200
[v0] Signin successful, redirecting to dashboard
```

## 📊 System Status

| Component | Status | Notes |
|-----------|--------|-------|
| Signup    | ✅     | Fully working |
| Login     | ✅     | Fully working |
| Dashboard | ✅     | Protected & working |
| Logout    | ✅     | Fully working |
| JSON Parse| ✅     | Fixed |
| Network   | ✅     | Fallback active |
| Cookies   | ✅     | Persistent |
| Validation| ✅     | Client & server |

## 🎯 Expected Results Summary

✅ **Can signup** with new email
✅ **Can login** with credentials
✅ **Session persists** via cookies
✅ **Dashboard protected** - only authenticated users
✅ **Can logout** and clear session
✅ **Error messages** are user-friendly
✅ **No JSON parsing errors**
✅ **No network fetch errors**

## 🔧 If Something Doesn't Work

1. Clear browser cookies
2. Hard refresh (Ctrl+Shift+R or Cmd+Shift+R)
3. Check browser console for errors
4. Check server logs for `[v0]` messages
5. Try test accounts first

---

**Ready to test!** All issues have been resolved. The app should work smoothly from signup to logout.

