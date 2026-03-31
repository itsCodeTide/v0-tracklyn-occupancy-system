export const isRazorpayConfigured = () =>
  Boolean(
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID &&
      process.env.RAZORPAY_KEY_SECRET &&
      process.env.NEXT_PUBLIC_COMPANY_NAME
  );

export const getPublicPaymentConfig = () => ({
  keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "",
  companyName: process.env.NEXT_PUBLIC_COMPANY_NAME || "Tracklyn",
  companyDescription:
    process.env.NEXT_PUBLIC_COMPANY_DESCRIPTION || "Gaming bookings, events, and payments",
});

export const getDirectUpiConfig = () => ({
  upiId: process.env.NEXT_PUBLIC_PAYMENT_UPI_ID || "tracklyn@upi",
  payeeName: process.env.NEXT_PUBLIC_COMPANY_NAME || "Tracklyn",
});
