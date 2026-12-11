-- دخول المعلم بالإيميل وكلمة السر
-- الإيميل يُخزَّن بحروف صغيرة حتى تكون المقارنة ثابتة
alter table public.settings
  add column teacher_email text not null default 'admin@admin.com'
    constraint settings_teacher_email_format
      check (teacher_email = lower(teacher_email) and teacher_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');
