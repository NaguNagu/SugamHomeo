/** Up to two initials, tolerant of extra spaces and "Dr." style prefixes. */
export function initials(name: string) {
  const parts = name.replace(/^dr\.?\s+/i, "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "–";
  return parts.slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

/** Completed years, or null when no date of birth is recorded. */
export function ageFrom(dob: string | null | undefined) {
  if (!dob) return null;
  const [year, month, day] = dob.slice(0, 10).split("-").map(Number);
  const now = new Date();
  const beforeBirthday = now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day);
  return Math.max(0, now.getFullYear() - year - (beforeBirthday ? 1 : 0));
}

export function ageGender(dob: string | null | undefined, gender: string | null | undefined) {
  const age = ageFrom(dob);
  return [age === null ? null : `${age} yrs`, gender].filter(Boolean).join(" · ") || "Not recorded";
}

/** "no_show" -> "No show" */
export function label(value: string) {
  const text = value.replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function rupees(value: number) {
  return `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export function shortDate(value: string) {
  return new Date(value.length === 10 ? `${value}T00:00:00` : value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

/** Supabase returns an object for one-to-one relations and an array for one-to-many. */
export function firstOf<T>(value: T | T[] | null | undefined): T | undefined {
  return (Array.isArray(value) ? value[0] : value) ?? undefined;
}

export const tones = ["blue", "maroon", "green", "gold"];

export const LOAD_ERROR = "We couldn’t load the latest records. Check your connection and refresh the page.";
