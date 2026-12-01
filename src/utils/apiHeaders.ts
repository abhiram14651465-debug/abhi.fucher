export const USER_GEMINI_KEY_STORAGE = "abhi_fucher_user_gemini_key";
export const ADMIN_PIN_STORAGE = "abhi_fucher_admin_pin";

export function getStoredUserGeminiKey(): string {
  try {
    const raw = window.localStorage.getItem(USER_GEMINI_KEY_STORAGE);
    if (!raw) return "";
    // Support both raw string and JSON-stringified values safely
    if (raw.startsWith('"') && raw.endsWith('"')) {
      return (JSON.parse(raw) as string).trim();
    }
    return raw.trim();
  } catch {
    return "";
  }
}
