export default () => ({
  port: parseInt(process.env.PORT || "4000", 10),
  nodeEnv: process.env.NODE_ENV || "development",
  corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  maxBodySize: process.env.MAX_BODY_SIZE || "2mb",
  supabase: {
    url: process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    publishableKey:
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      "",
    secretKey: process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  },
  payments: {
    provider: process.env.PAYMENTS_PROVIDER || "razorpay",
    mode: process.env.PAYMENTS_MODE || "test",
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "",
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || "",
    razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || "",
  },
  iotSensorApiKey: process.env.IOT_SENSOR_API_KEY || "",
  throttle: {
    ttlMs: parseInt(process.env.THROTTLE_TTL_MS || "60000", 10),
    limit: parseInt(process.env.THROTTLE_LIMIT || "120", 10),
  },
});

