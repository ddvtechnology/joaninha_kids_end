-- Tabela de comunicação de Feedback da Joaninha IA entre Operador e Desenvolvedor
create table if not exists public.ai_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  user_email text not null,
  category text not null default 'SUGESTAO' check (category in ('SUGESTAO', 'ERRO', 'DUVIDA', 'ELOGIO')),
  rating smallint check (rating is null or (rating >= 1 and rating <= 5)),
  message text not null,
  dev_reply text,
  status text not null default 'PENDENTE' check (status in ('PENDENTE', 'EM_ANALISE', 'RESOLVIDO')),
  created_at timestamptz not null default now(),
  replied_at timestamptz
);

-- Índice para listar rapidamente do mais recente ao mais antigo
create index if not exists idx_ai_feedback_created_at on public.ai_feedback (created_at desc);

-- Habilita RLS
alter table public.ai_feedback enable row level security;

-- Operadores autenticados podem enviar feedback
create policy "Operadores autenticados podem criar feedback"
  on public.ai_feedback
  for insert
  to authenticated
  with check (auth.uid() = user_id);

-- Operadores autenticados podem visualizar os feedbacks e respostas do desenvolvedor
create policy "Operadores autenticados podem ler feedbacks"
  on public.ai_feedback
  for select
  to authenticated
  using (true);
