-- خيار المعلم: إظهار لوحة الشرف (أعلى معدل وأعلى علامة) للطلاب
alter table public.settings
  add column if not exists show_leaderboard boolean not null default true;
