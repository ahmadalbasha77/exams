-- =====================================================================
-- منصة اختبارات التربية الإسلامية – توجيهي
-- المخطط الأولي لقاعدة البيانات (Supabase / Postgres)
--
-- كل الوصول للبيانات يتم من خادم Next.js باستخدام المفتاح السري
-- (secret / service_role). لذلك:
--   * RLS مفعّل على كل الجداول بدون أي سياسة  => anon و authenticated ممنوعين.
--   * سحب الصلاحيات من anon و authenticated كطبقة حماية إضافية.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- الإعدادات العامة (صف واحد فقط)
-- ---------------------------------------------------------------------
create table public.settings (
  id                        smallint primary key default 1 check (id = 1),
  platform_name             text not null default 'منصة الاختبارات',
  teacher_password_hash     text not null,
  default_duration_minutes  integer not null default 40 check (default_duration_minutes between 1 and 600),
  default_questions_per_lesson integer not null default 20 check (default_questions_per_lesson between 1 and 200),
  -- أي محاولة تُحتسب عند السماح بالإعادة
  retake_policy             text not null default 'latest' check (retake_policy in ('first', 'highest', 'latest')),
  updated_at                timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- الطلاب
-- ---------------------------------------------------------------------
create table public.students (
  id             uuid primary key default gen_random_uuid(),
  full_name      text not null check (length(trim(full_name)) > 0),
  gender         text not null check (gender in ('male', 'female')),
  password_hash  text not null,
  active         boolean not null default true,
  notes          text,
  created_at     timestamptz not null default now(),
  -- الاسم لازم يكون مميز ضمن القائمة المنسدلة لنفس الجنس
  unique (gender, full_name)
);

-- ---------------------------------------------------------------------
-- الدروس
-- ---------------------------------------------------------------------
create table public.lessons (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (length(trim(title)) > 0),
  unit        text,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- الأسئلة (اختيار من متعدد – 4 خيارات)
-- ---------------------------------------------------------------------
create table public.questions (
  id             uuid primary key default gen_random_uuid(),
  lesson_id      uuid not null references public.lessons (id) on delete restrict,
  text           text not null check (length(trim(text)) > 0),
  options        text[] not null check (cardinality(options) = 4),
  correct_index  smallint not null check (correct_index between 0 and 3),
  explanation    text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index questions_lesson_id_idx on public.questions (lesson_id);

-- ---------------------------------------------------------------------
-- الاختبارات
-- نفس الأسئلة لكل الطلاب (question_ids) لكن الترتيب يُخلط لكل محاولة.
-- ---------------------------------------------------------------------
create table public.exams (
  id                uuid primary key default gen_random_uuid(),
  title             text not null check (length(trim(title)) > 0),
  starts_at         timestamptz not null,
  ends_at           timestamptz not null,
  duration_minutes  integer not null check (duration_minutes between 1 and 600),
  lesson_ids        uuid[] not null default '{}',
  question_ids      uuid[] not null default '{}',
  shuffle_options   boolean not null default true,
  show_review       boolean not null default true,
  published         boolean not null default false,
  created_at        timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index exams_starts_at_idx on public.exams (starts_at);

-- ---------------------------------------------------------------------
-- محاولات الطلاب
-- answers: {"<question_id>": <رقم الخيار الأصلي 0..3>}
-- option_orders: {"<question_id>": [ترتيب الخيارات المعروض]}
-- answers_seq: رقم تسلسلي للحفظ التلقائي حتى ما يكتب حفظ قديم فوق حفظ أحدث
-- ---------------------------------------------------------------------
create table public.attempts (
  id              uuid primary key default gen_random_uuid(),
  exam_id         uuid not null references public.exams (id) on delete cascade,
  student_id      uuid not null references public.students (id) on delete cascade,
  attempt_no      smallint not null default 1 check (attempt_no >= 1),
  status          text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
  started_at      timestamptz not null default now(),
  deadline_at     timestamptz not null,
  submitted_at    timestamptz,
  question_order  uuid[] not null,
  option_orders   jsonb not null default '{}'::jsonb,
  answers         jsonb not null default '{}'::jsonb,
  answers_seq     integer not null default 0,
  score           integer,
  total           integer not null,
  unique (exam_id, student_id, attempt_no)
);
create index attempts_student_id_idx on public.attempts (student_id);

-- ---------------------------------------------------------------------
-- موافقات إعادة المحاولة (كل صف = محاولة إضافية مسموحة)
-- ---------------------------------------------------------------------
create table public.retakes (
  id          uuid primary key default gen_random_uuid(),
  exam_id     uuid not null references public.exams (id) on delete cascade,
  student_id  uuid not null references public.students (id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index retakes_exam_student_idx on public.retakes (exam_id, student_id);
create index retakes_student_id_idx on public.retakes (student_id);

-- ---------------------------------------------------------------------
-- الحماية: لا وصول مباشر من المتصفح
-- ---------------------------------------------------------------------
alter table public.settings  enable row level security;
alter table public.students  enable row level security;
alter table public.lessons   enable row level security;
alter table public.questions enable row level security;
alter table public.exams     enable row level security;
alter table public.attempts  enable row level security;
alter table public.retakes   enable row level security;

revoke all on public.settings, public.students, public.lessons, public.questions,
              public.exams, public.attempts, public.retakes
  from anon, authenticated;
