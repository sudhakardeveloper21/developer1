import { redirect } from "next/navigation";
import { LoginForm } from "@/app/login/login-form";
import { ResumeSessionOnLogin } from "@/components/auth/resume-session-on-login";
import { getSessionProfile } from "@/lib/auth/session";
import { safeRedirectPathAfterLogin, sanitizeLoginNextPath } from "@/lib/auth/routing";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next: rawNext } = await searchParams;
  const next = sanitizeLoginNextPath(rawNext);

  const profile = await getSessionProfile();
  if (profile) {
    redirect(safeRedirectPathAfterLogin(next, profile.role));
  }

  return (
    <>
      <ResumeSessionOnLogin nextPath={next} />
      <LoginForm errorCode={error} nextPath={next} />
    </>
  );
}