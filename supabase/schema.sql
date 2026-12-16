-- Execute este arquivo UMA VEZ no SQL Editor do Supabase.
-- O mesmo projeto atende aos dois cursos.

create table if not exists public.course_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null check (course_id in ('english-path', 'hebraico-biblico')),
  progress jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, course_id)
);

alter table public.course_progress enable row level security;
revoke all on table public.course_progress from anon, authenticated;
grant select, insert, update on table public.course_progress to authenticated;

drop policy if exists "Students read their own course progress" on public.course_progress;
create policy "Students read their own course progress"
on public.course_progress for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Students create their own course progress" on public.course_progress;
create policy "Students create their own course progress"
on public.course_progress for insert to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Students update their own course progress" on public.course_progress;
create policy "Students update their own course progress"
on public.course_progress for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create table if not exists public.course_certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null check (course_id in ('english-path', 'hebraico-biblico')),
  student_name text not null,
  certificate_code text not null unique
    default ('EDU-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  final_score numeric(5,2) not null check (final_score between 0 and 100),
  completed_items integer not null,
  total_items integer not null,
  issued_at timestamptz not null default now(),
  unique (user_id, course_id)
);

alter table public.course_certificates enable row level security;
revoke all on table public.course_certificates from anon, authenticated;
grant select on table public.course_certificates to authenticated;

drop policy if exists "Students read their own certificates" on public.course_certificates;
create policy "Students read their own certificates"
on public.course_certificates for select to authenticated
using ((select auth.uid()) = user_id);

create or replace function public.issue_course_certificate(
  p_course_id text,
  p_student_name text
)
returns setof public.course_certificates
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_progress jsonb;
  v_total integer;
  v_completed integer;
  v_score numeric;
  v_certificate public.course_certificates;
begin
  if v_user_id is null then
    raise exception 'É necessário entrar na conta para emitir o certificado.';
  end if;

  if p_course_id not in ('english-path', 'hebraico-biblico') then
    raise exception 'Curso inválido.';
  end if;

  if length(trim(coalesce(p_student_name, ''))) < 3 then
    raise exception 'Informe seu nome completo para o certificado.';
  end if;

  v_total := case
    when p_course_id = 'english-path' then 182
    else 48
  end;

  select cp.progress
    into v_progress
    from public.course_progress as cp
   where cp.user_id = v_user_id
     and cp.course_id = p_course_id;

  if not found then
    raise exception 'Nenhum progresso foi encontrado para este curso.';
  end if;

  v_completed := case
    when jsonb_typeof(v_progress -> 'completed') = 'array'
      then jsonb_array_length(v_progress -> 'completed')
    else 0
  end;

  v_score := nullif(v_progress ->> 'certificateScore', '')::numeric;

  if v_completed < v_total then
    raise exception 'Conclua todas as atividades do curso antes de solicitar o certificado.';
  end if;

  if v_score is null or v_score < 70 then
    raise exception 'É necessário obter pelo menos 70%% na avaliação final.';
  end if;

  insert into public.course_certificates (
    user_id, course_id, student_name, final_score, completed_items, total_items
  )
  values (
    v_user_id, p_course_id, trim(p_student_name), v_score, v_completed, v_total
  )
  on conflict (user_id, course_id) do update
    set student_name = excluded.student_name,
        final_score = excluded.final_score,
        completed_items = excluded.completed_items,
        total_items = excluded.total_items
  returning * into v_certificate;

  return next v_certificate;
  return;
end;
$function$;

revoke all on function public.issue_course_certificate(text, text) from public, anon;
grant execute on function public.issue_course_certificate(text, text) to authenticated;
