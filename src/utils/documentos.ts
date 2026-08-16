/**
 * Validação e formatação de CPF e telefone.
 *
 * Estas funções existem para dar retorno imediato ao usuário. A validação que
 * realmente protege os dados está no banco (constraints + `cpf_valido`), então
 * um cadastro forjado por fora da interface continua sendo rejeitado.
 */

export function apenasDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

/** Valida um CPF pelos dois dígitos verificadores. */
export function cpfValido(cpf: string): boolean {
  const numeros = apenasDigitos(cpf);

  if (numeros.length !== 11) return false;

  // Sequências como 111.111.111-11 passam no cálculo, mas não são CPFs reais.
  if (/^(\d)\1{10}$/.test(numeros)) return false;

  const digito = (ateIndice: number): number => {
    let soma = 0;
    for (let i = 0; i < ateIndice; i++) {
      soma += Number(numeros[i]) * (ateIndice + 1 - i);
    }
    const resto = (soma * 10) % 11;
    return resto >= 10 ? 0 : resto;
  };

  return digito(9) === Number(numeros[9]) && digito(10) === Number(numeros[10]);
}

/** Aplica a máscara 000.000.000-00 conforme o usuário digita. */
export function mascararCpf(valor: string): string {
  const n = apenasDigitos(valor).slice(0, 11);

  if (n.length <= 3) return n;
  if (n.length <= 6) return `${n.slice(0, 3)}.${n.slice(3)}`;
  if (n.length <= 9) return `${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6)}`;
  return `${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6, 9)}-${n.slice(9)}`;
}

/** Esconde o CPF para exibição: 529.***.**7-25 */
export function ocultarCpf(cpf: string): string {
  const n = apenasDigitos(cpf);
  if (n.length !== 11) return '';
  return `${n.slice(0, 3)}.***.**${n.slice(8, 9)}-${n.slice(9)}`;
}

/**
 * Valida telefone brasileiro: DDD de 11 a 99, mais 8 dígitos (fixo, iniciando
 * de 2 a 8) ou 9 dígitos (celular, iniciando em 9).
 */
export function telefoneValido(telefone: string): boolean {
  return /^[1-9][1-9](?:[2-8]\d{7}|9\d{8})$/.test(apenasDigitos(telefone));
}

/** Aplica (00) 00000-0000 ou (00) 0000-0000. */
export function mascararTelefone(valor: string): string {
  const n = apenasDigitos(valor).slice(0, 11);

  if (n.length <= 2) return n.length ? `(${n}` : '';
  if (n.length <= 6) return `(${n.slice(0, 2)}) ${n.slice(2)}`;
  if (n.length <= 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
}

/** Valida CEP brasileiro. */
export function cepValido(cep: string): boolean {
  return apenasDigitos(cep).length === 8;
}

export function mascararCep(valor: string): string {
  const n = apenasDigitos(valor).slice(0, 8);
  return n.length <= 5 ? n : `${n.slice(0, 5)}-${n.slice(5)}`;
}
