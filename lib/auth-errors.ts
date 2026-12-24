type AuthErrorLike = { name?: string; status?: number; code?: string; message?: string };

export const SERVICE_DOWN = "The clinic’s sign-in service can’t be reached right now. Your password is not the problem. Check your internet connection, then contact the clinic administrator if this continues.";

/** True when the request never got a usable answer from Supabase (DNS, network, paused project, 5xx). */
export function isServiceError(error: AuthErrorLike) {
  return error.name === "AuthRetryableFetchError" || error.status === 0 || (error.status ?? 0) >= 500 || /failed to fetch|load failed|networkerror/i.test(error.message ?? "");
}

export function signInMessage(error: AuthErrorLike) {
  if (isServiceError(error)) return SERVICE_DOWN;
  if (error.status === 429) return "Too many attempts. Wait a minute, then try again.";
  if (error.code === "email_not_confirmed") return "This email address has not been confirmed yet. Contact the clinic administrator.";
  if (error.code === "invalid_credentials") return "The email or password is incorrect. Check both, or reset your password.";
  return "We couldn’t sign you in. Try again, or contact the clinic administrator.";
}
