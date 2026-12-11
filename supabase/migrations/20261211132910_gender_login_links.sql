-- رابط دخول منفصل للطلاب ورابط للطالبات.
-- كل رابط فيه رمز عشوائي، فما حدا بيقدر يخمّن رابط الجنس الثاني ويشوف الأسماء.

alter table public.settings
  add column male_link_code text not null
    default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)
    check (male_link_code ~ '^[a-z0-9]{8,32}$'),
  add column female_link_code text not null
    default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)
    check (female_link_code ~ '^[a-z0-9]{8,32}$');

alter table public.settings
  add constraint settings_link_codes_differ check (male_link_code <> female_link_code);
