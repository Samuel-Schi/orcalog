-- Data da aprovação de cada orçamento (Meus Envios + relatório do posto).
-- Rodar no SQL Editor do Supabase dos orçamentos (o mesmo de orcamentos_finalizados). Pode rodar mais de uma vez.
--
-- Até aqui ninguém guardava QUANDO o AT aprovou: atualizado_em muda com qualquer coisa (pagamento, nota...).
-- A partir deste script, o próprio banco carimba aprovado_em quando o status_text passa para APROVADO,
-- não importa qual tela aprovou (AT, contraproposta aceita, reaprovação da retificação).
-- O portal já recebe a coluna sozinho: listar_orcamentos_posto devolve to_jsonb(o) inteiro.
begin;

alter table public.orcamentos_finalizados add column if not exists aprovado_em timestamptz;

create or replace function public.carimbar_aprovado_em() returns trigger
language plpgsql set search_path = '' as $$
begin
  if upper(trim(coalesce(new.status_text, ''))) = 'APROVADO' then
    -- Entrou agora em APROVADO: carimba. Já estava aprovado (ex.: reaprovação com valor novo): mantém a data.
    if tg_op = 'INSERT' or upper(trim(coalesce(old.status_text, ''))) <> 'APROVADO' or new.aprovado_em is null then
      new.aprovado_em := coalesce(case when tg_op = 'UPDATE' and upper(trim(coalesce(old.status_text, ''))) = 'APROVADO' then old.aprovado_em end, now());
    end if;
  else
    -- Reprovado, retificado, devolução...: não está aprovado, então não tem data de aprovação.
    new.aprovado_em := null;
  end if;
  return new;
end;
$$;

drop trigger if exists carimbar_aprovado_em on public.orcamentos_finalizados;
create trigger carimbar_aprovado_em before insert or update of status_text on public.orcamentos_finalizados
for each row execute function public.carimbar_aprovado_em();

-- Itens que já estavam aprovados antes deste script: usa o aviso "Item X: APROVADO" que o posto recebeu
-- (notificacoes_pa, data exata da mudança). Se o aviso já foi limpo, cai no atualizado_em (aproximado:
-- pode ser a data de um pagamento posterior).
update public.orcamentos_finalizados o
   set aprovado_em = coalesce(
     (select min(n.criado_em) from public.notificacoes_pa n
       where n.protocolo = o.protocolo and n.tipo = 'STATUS'
         and n.mensagem = 'Item ' || o.oracle_item_id || ': APROVADO'),
     o.atualizado_em)
 where upper(trim(coalesce(o.status_text, ''))) = 'APROVADO' and o.aprovado_em is null;

commit;

-- Conferência:
-- select protocolo, oracle_item_id, status_text, aprovado_em from public.orcamentos_finalizados
--  where status_text = 'APROVADO' order by aprovado_em desc limit 20;
