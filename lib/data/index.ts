import "server-only";
import type { Repo } from "./repo";
import { mockRepo } from "./mock-repo";
import { supabaseRepo } from "./supabase-repo";

/**
 * مصدر البيانات الفعّال.
 *   DATA_SOURCE=mock      (الافتراضي) ملف JSON محلي للتجربة
 *   DATA_SOURCE=supabase  قاعدة بيانات Supabase الحقيقية
 */
export const repo: Repo = process.env.DATA_SOURCE === "supabase" ? supabaseRepo : mockRepo;

export * from "./types";
export { DataError } from "./errors";
