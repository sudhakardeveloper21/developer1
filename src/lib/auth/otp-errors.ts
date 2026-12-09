/** Map Supabase Auth errors to user-safe messages (no account enumeration). */
export function messageForOtpSendError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("signups not allowed") || lower.includes("user not found")) {
    return "This email is not registered. Contact Urban Nexus to request access.";
  }
  if (
    lower.includes("rate limit") ||
    lower.includes("too many") ||
    lower.includes("security purposes") ||
    lower.includes("over_email_send_rate_limit")
  ) {
    return "Please wait about a minute before requesting another code or reset email.";
  }
  if (lower.includes("invalid email")) {
    return "Enter a valid email address.";
  }
  return "We could not send a verification code. Try again or contact support.";
}

export function messageForOtpVerifyError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("expired") || lower.includes("otp_expired")) {
    return "This code has expired. Request a new code.";
  }
  if (lower.includes("invalid") || lower.includes("token") || lower.includes("otp")) {
    return "That code is wrong or expired. Tap Resend code, wait 60 seconds, then enter only the newest email’s 6 digits.";
  }
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Too many attempts. Wait a moment, then request a new code.";
  }
  return "Verification failed. Try again or request a new code.";
}