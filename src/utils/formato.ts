/** Formatação de valores exibidos ao usuário, sempre em pt-BR. */

const MOEDA = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const DATA_LONGA = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
});

const DATA_CURTA = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const DATA_HORA = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatarPreco(valor: number | null | undefined): string {
  return MOEDA.format(valor ?? 0);
}

/** Aceita `Date`, ISO string ou `YYYY-MM-DD` sem fuso (data pura). */
function paraData(valor: Date | string): Date {
  if (valor instanceof Date) return valor;

  // "2026-08-18" vira meia-noite LOCAL, e não UTC — evita o clássico erro de
  // a data aparecer um dia antes para quem está a oeste de Greenwich.
  const soData = /^\d{4}-\d{2}-\d{2}$/.exec(valor);
  if (soData) {
    const [ano, mes, dia] = valor.split('-').map(Number);
    return new Date(ano!, mes! - 1, dia!);
  }

  return new Date(valor);
}

export function formatarData(valor: Date | string): string {
  return DATA_CURTA.format(paraData(valor));
}

export function formatarDataLonga(valor: Date | string): string {
  return DATA_LONGA.format(paraData(valor));
}

export function formatarDataHora(valor: Date | string): string {
  return DATA_HORA.format(paraData(valor));
}

/** "há 5 minutos", "há 2 dias" */
export function tempoRelativo(valor: Date | string): string {
  const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });
  const diff = paraData(valor).getTime() - Date.now();
  const minutos = Math.round(diff / 60000);

  if (Math.abs(minutos) < 60) return rtf.format(minutos, 'minute');
  const horas = Math.round(minutos / 60);
  if (Math.abs(horas) < 24) return rtf.format(horas, 'hour');
  const dias = Math.round(horas / 24);
  if (Math.abs(dias) < 30) return rtf.format(dias, 'day');
  return formatarData(valor);
}

/** Gera slug amigável para URL: "Copo da Felicidade" → "copo-da-felicidade" */
export function gerarSlug(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove os acentos separados pelo NFD
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Primeiro e último nome, para saudações. */
export function nomeCurto(nomeCompleto: string): string {
  const partes = nomeCompleto.trim().split(/\s+/);
  return partes[0] ?? '';
}
