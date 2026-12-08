export function messageForPasswordSignInError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid") || lower.includes("credentials")) {
    return "Email or password is incorrect. Try again or use a verification code.";
  }
  if (lower.includes("email not confirmed")) {
    return "Confirm your email before signing in, or use a verification code.";
  }
  return "Could not sign in with password. Try again or use a verification code.";
}

export function messageForPasswordResetError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Too many reset emails sent. Wait a few minutes and try again.";
  }
  return "Could not send reset instructions. Try again later.";
}