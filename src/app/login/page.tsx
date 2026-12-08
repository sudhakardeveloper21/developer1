import { redirect } from "next/navigation";
import { LoginForm } from "@/app/login/login-form";
import { getSessionProfile } from "@/lib/auth/session";
import { safeRedirectPathAfterLogin } from "@/lib/auth/routing";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;

  const profile = await getSessionProfile();
  if (profile && !error) {
    redirect(safeRedirectPathAfterLogin(next, profile.role));
  }

  return <LoginForm errorCode={error} nextPath={next} />;
}