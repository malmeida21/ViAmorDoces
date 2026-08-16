-- =============================================================================
-- Vi amor doces — 01. Extensões, tipos de domínio e funções utilitárias
-- =============================================================================

-- No Supabase as extensões vivem no schema `extensions`, já presente no search_path.
create schema if not exists extensions;
create extension if not exists "pgcrypto" with schema extensions;  -- gen_random_uuid()
create extension if not exists "pg_trgm"  with schema extensions;  -- busca por similaridade
create extension if not exists "unaccent" with schema extensions;  -- busca ignorando acentos

-- As funções de busca são inlined pelo planejador, então quem consulta o
-- catálogo precisa enxergar o schema das extensões.
grant usage on schema extensions to anon, authenticated;

-- Schema privado: funções internas que NÃO devem ser expostas pela API REST.
create schema if not exists interno;
revoke all on schema interno from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Enums de domínio
-- -----------------------------------------------------------------------------

-- Papéis de acesso.
create type public.papel_usuario as enum (
  'CLIENTE',
  'FUNCIONARIO',
  'ENTREGADOR',
  'ADMIN'
);

-- Status do PEDIDO — nunca misturar com status de pagamento.
create type public.status_pedido as enum (
  'RECEIVED',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'ASSIGNED_FOR_DELIVERY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED'
);

-- Status do PAGAMENTO.
create type public.status_pagamento as enum (
  'NOT_APPLICABLE',
  'PENDING',
  'PAID',
  'AWAITING_MANUAL_CONFIRMATION',
  'FAILED',
  'REFUNDED'
);

-- Formas de pagamento.
create type public.metodo_pagamento as enum (
  'PIX_DIRECT',
  'CARD_ONLINE',
  'ON_DELIVERY'
);

-- Preferência de pagamento quando é na entrega.
create type public.preferencia_na_entrega as enum (
  'DINHEIRO',
  'PIX',
  'CARTAO',
  'NAO_INFORMADO'
);

-- Tipos de entrega.
create type public.tipo_entrega as enum (
  'OWN_DELIVERY',   -- entregador cadastrado
  'OWNER',          -- a própria proprietária entrega
  'THIRD_PARTY',    -- iFood, Uber, 99, motoboy...
  'PICKUP'          -- retirada no local
);

-- Movimentações de estoque.
create type public.tipo_movimento_estoque as enum (
  'ENTRADA',
  'SAIDA',
  'AJUSTE',
  'PERDA'
);

-- Tipos de cupom.
create type public.tipo_cupom as enum (
  'PERCENTUAL',
  'VALOR_FIXO',
  'FRETE_GRATIS',
  'PRIMEIRA_COMPRA',
  'FIDELIDADE'
);

-- Origem de cada lançamento no ledger de pontos.
create type public.origem_pontos as enum (
  'COMPRA',
  'AVALIACAO',
  'CADASTRO',
  'ANIVERSARIO',
  'BONUS',
  'RESGATE',
  'ESTORNO',
  'EXPIRACAO',
  'AJUSTE_MANUAL'
);

-- -----------------------------------------------------------------------------
-- Funções utilitárias
-- -----------------------------------------------------------------------------

-- Mantém `atualizado_em` sempre correto, sem depender do cliente.
create or replace function interno.tocar_atualizado_em()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

-- Remove tudo que não for dígito.
create or replace function public.apenas_digitos(texto text)
returns text
language sql
immutable
parallel safe
as $$
  select regexp_replace(coalesce(texto, ''), '\D', '', 'g');
$$;

-- ---------------------------------------------------------------------------
-- Validação de CPF pelos dígitos verificadores.
-- O frontend também valida, mas a regra de verdade vive aqui: um INSERT feito
-- direto pela API precisa ser rejeitado do mesmo jeito.
-- ---------------------------------------------------------------------------
create or replace function public.cpf_valido(cpf text)
returns boolean
language plpgsql
immutable
parallel safe
as $$
declare
  numeros text;
  soma    int;
  resto   int;
  i       int;
  dig1    int;
  dig2    int;
begin
  numeros := public.apenas_digitos(cpf);

  -- Precisa ter 11 dígitos.
  if length(numeros) <> 11 then
    return false;
  end if;

  -- Rejeita sequências como 111.111.111-11, que passam no cálculo mas são inválidas.
  if numeros ~ '^(\d)\1{10}$' then
    return false;
  end if;

  -- Primeiro dígito verificador.
  soma := 0;
  for i in 1..9 loop
    soma := soma + (substring(numeros from i for 1))::int * (11 - i);
  end loop;
  resto := (soma * 10) % 11;
  dig1  := case when resto >= 10 then 0 else resto end;

  if dig1 <> (substring(numeros from 10 for 1))::int then
    return false;
  end if;

  -- Segundo dígito verificador.
  soma := 0;
  for i in 1..10 loop
    soma := soma + (substring(numeros from i for 1))::int * (12 - i);
  end loop;
  resto := (soma * 10) % 11;
  dig2  := case when resto >= 10 then 0 else resto end;

  return dig2 = (substring(numeros from 11 for 1))::int;
end;
$$;

-- ---------------------------------------------------------------------------
-- Validação de telefone brasileiro: DDD válido (11–99) + 8 dígitos (fixo)
-- ou 9 dígitos começando em 9 (celular).
-- ---------------------------------------------------------------------------
create or replace function public.telefone_valido(telefone text)
returns boolean
language sql
immutable
parallel safe
as $$
  -- POSIX não aceita grupos `(?:...)`, então usamos grupo comum.
  select public.apenas_digitos(telefone) ~ '^[1-9][1-9]([2-8][0-9]{7}|9[0-9]{8})$';
$$;

-- Normaliza texto para busca: minúsculo e sem acento.
create or replace function public.normalizar_busca(texto text)
returns text
language sql
immutable
parallel safe
as $$
  select lower(extensions.unaccent(coalesce(texto, '')));
$$;
