// Shared id helper (existing stores carry local copies; new code uses this one).
export function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}
