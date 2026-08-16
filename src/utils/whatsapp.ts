/** Geração de links de WhatsApp com mensagem pré-preenchida. */

/** Monta https://wa.me/… com o texto já escrito para o cliente. */
export function linkWhatsApp(numero: string, mensagem: string): string {
  const limpo = numero.replace(/\D/g, '');
  // Adiciona o DDI do Brasil quando o número vem só com DDD.
  const completo = limpo.startsWith('55') ? limpo : `55${limpo}`;
  return `https://wa.me/${completo}?text=${encodeURIComponent(mensagem)}`;
}

export const MENSAGENS = {
  geral: 'Olá! Vim pelo site da Vi amor doces e gostaria de mais informações. ❤️',

  produto: (nome: string) => `Olá! Gostaria de saber mais sobre "${nome}" da Vi amor doces.`,

  pedido: (numero: string) =>
    `Olá! Gostaria de saber mais sobre o pedido #${numero} da Vi amor doces.`,

  encomenda:
    'Olá! Gostaria de fazer uma encomenda personalizada com a Vi amor doces. Pode me ajudar? ❤️',

  carrinho: 'Olá! Estou montando meu pedido no site da Vi amor doces e fiquei com uma dúvida.',

  festa:
    'Olá! Gostaria de um orçamento para uma festa com os doces da Vi amor doces. ❤️',
} as const;
