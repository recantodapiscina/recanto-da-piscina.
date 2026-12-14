-- Execute este script no SQL Editor do Supabase APÓS conferir a tabela atual.
-- Ele adiciona apenas a função pública que devolve datas aprovadas, sem expor dados pessoais.

create or replace function public.datas_reservadas()
returns table (data_reserva date)
language sql
security definer
set search_path = public
as $$
  select r.data_reserva
  from public.reservas r
  where r.status = 'aprovada'
    and r.data_reserva >= current_date
  order by r.data_reserva;
$$;

revoke all on function public.datas_reservadas() from public;
grant execute on function public.datas_reservadas() to anon, authenticated;

-- Verifique se a tabela está protegida por RLS:
alter table public.reservas enable row level security;
