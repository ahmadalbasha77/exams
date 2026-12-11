// إيميل دخول المعلم
export const DEFAULT_TEACHER_EMAIL = "admin@admin.com";

export const normalizeEmail = (e: string) => e.trim().toLowerCase();

export const isEmail = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
