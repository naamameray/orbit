/** A practical email check: something@something.something, no spaces. */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

/**
 * Password rule for new passwords: at least 8 characters with at least one
 * letter (any alphabet, Hebrew included) and one digit. Returns a Hebrew
 * message, or null when the password is fine.
 */
export function passwordProblem(password: string): string | null {
  if (password.length < 8) return 'הסיסמה צריכה להיות לפחות 8 תווים';
  if (!/\p{L}/u.test(password)) return 'הסיסמה צריכה לכלול לפחות אות אחת';
  if (!/\d/.test(password)) return 'הסיסמה צריכה לכלול לפחות ספרה אחת';
  return null;
}
