/**
 * Consulta de CEP.
 *
 * ViaCEP é a fonte principal (é o padrão de fato no Brasil); se ela falhar ou
 * sair do ar, caímos para a BrasilAPI antes de desistir. Nenhuma chave é
 * necessária — ambas são públicas e gratuitas.
 */

export interface EnderecoPorCep {
  logradouro: string;
  bairro: string;
  cidade: string;
  uf: string;
}

interface RespostaViaCep {
  erro?: boolean;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
}

interface RespostaBrasilApi {
  street?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
}

/** Busca com timeout, para não deixar o formulário preso numa rede lenta. */
async function buscarComTimeout(url: string, ms: number): Promise<Response> {
  const controlador = new AbortController();
  const cronometro = setTimeout(() => controlador.abort(), ms);
  try {
    return await fetch(url, { signal: controlador.signal });
  } finally {
    clearTimeout(cronometro);
  }
}

async function porViaCep(cep: string): Promise<EnderecoPorCep | null> {
  const resposta = await buscarComTimeout(`https://viacep.com.br/ws/${cep}/json/`, 5000);
  if (!resposta.ok) return null;

  const dados = (await resposta.json()) as RespostaViaCep;
  if (dados.erro) return null;

  return {
    logradouro: dados.logradouro ?? '',
    bairro: dados.bairro ?? '',
    cidade: dados.localidade ?? '',
    uf: dados.uf ?? '',
  };
}

async function porBrasilApi(cep: string): Promise<EnderecoPorCep | null> {
  const resposta = await buscarComTimeout(`https://brasilapi.com.br/api/cep/v1/${cep}`, 5000);
  if (!resposta.ok) return null;

  const dados = (await resposta.json()) as RespostaBrasilApi;
  return {
    logradouro: dados.street ?? '',
    bairro: dados.neighborhood ?? '',
    cidade: dados.city ?? '',
    uf: dados.state ?? '',
  };
}

/**
 * Consulta o endereço de um CEP. Devolve `null` quando o CEP não existe ou
 * quando as duas fontes estão indisponíveis — nesse caso o cliente preenche
 * os campos à mão, sem ficar travado.
 */
export async function buscarEnderecoPorCep(cepComOuSemMascara: string): Promise<EnderecoPorCep | null> {
  const cep = cepComOuSemMascara.replace(/\D/g, '');
  if (cep.length !== 8) return null;

  try {
    const viaCep = await porViaCep(cep);
    if (viaCep) return viaCep;
  } catch {
    // segue para o fallback
  }

  try {
    return await porBrasilApi(cep);
  } catch {
    return null;
  }
}
