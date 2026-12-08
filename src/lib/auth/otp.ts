/** Must match Supabase Auth → Email → OTP length (default 6). */
export const EMAIL_OTP_LENGTH = 6;

/** Client-side resend cooldown; align with Supabase Auth rate limits (typically 60s). */
export const OTP_RESEND_SECONDS = 60;