-- نسخة مشفّرة (AES-256-GCM على الخادم) من كلمة سر الطالب، حتى يقدر المعلم يعرضها.
-- المفتاح مش بقاعدة البيانات: مشتق من SESSION_SECRET على الخادم، فاللي بيشوف الجدول ما بيقدر يفكّها.
-- الدخول نفسه بيضل على password_hash (bcrypt).
alter table public.students add column if not exists password_enc text;
