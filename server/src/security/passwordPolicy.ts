const COMMON = new Set([
  "password", "password123", "password1234", "123456789012", "qwertyuiopas",
  "adminadmin12", "letmein12345", "welcome12345", "changeme1234", "contentclub1",
]);

export function assertStrongPassword(password: string) {
  if (password.length < 12) throw new Error("Use a password with at least 12 characters.");
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error("Use a password with upper and lower case letters and a number.");
  }
  if (COMMON.has(password.toLowerCase())) throw new Error("Choose a less common password.");
}
