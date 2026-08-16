import { useSeo } from '@/hooks/useSeo';

export default function TermosDeUso() {
  useSeo({
    titulo: 'Termos de Uso — Vi amor doces',
    descricao: 'Condições de uso do site e de compra na Vi amor doces.',
  });

  return (
    <div className="mx-auto max-w-2xl px-5 py-10 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">Termos de Uso</h1>

      <div className="mt-6 space-y-6 leading-relaxed text-chocolate-500">
        <section>
          <h2 className="mb-2 text-lg font-semibold">1. Sobre estes termos</h2>
          <p className="text-sm">
            Ao criar uma conta ou fazer um pedido na Vi amor doces, você concorda com as
            condições abaixo.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-semibold">2. Cadastro</h2>
          <p className="text-sm">
            O cadastro exige nome completo, CPF válido, e-mail e telefone. Você é responsável
            pela veracidade das informações e por manter sua senha em sigilo. Cada CPF pode ter
            apenas uma conta.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-semibold">3. Pedidos e encomendas</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>Os pedidos respeitam a antecedência mínima de produção informada no checkout.</li>
            <li>A data escolhida depende da nossa capacidade de produção do dia.</li>
            <li>Alguns produtos exigem pagamento antecipado.</li>
            <li>Fotos são ilustrativas; pequenas variações de decoração podem ocorrer.</li>
          </ul>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-semibold">4. Pagamentos</h2>
          <p className="text-sm">
            Aceitamos PIX, cartão online e pagamento na entrega, conforme disponibilidade. No
            PIX, o pedido entra em produção somente após a confirmação do pagamento — clicar em
            "já fiz o pagamento" registra seu aviso, mas a confirmação é feita pela confeitaria.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-semibold">5. Cancelamento</h2>
          <p className="text-sm">
            Você pode cancelar um pedido enquanto ele ainda não entrou em produção e não foi
            pago. Depois disso, fale com a gente pelo WhatsApp para combinarmos o que for
            possível — produtos são perecíveis e feitos sob encomenda.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-semibold">6. Fidelidade</h2>
          <p className="text-sm">
            Os pontos são creditados após a entrega do pedido e podem ser usados como desconto
            em compras futuras. As regras de pontuação e de resgate podem ser ajustadas, sempre
            preservando os pontos já acumulados.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-semibold">7. Avaliações</h2>
          <p className="text-sm">
            Só é possível avaliar produtos efetivamente comprados em pedidos entregues.
            Comentários ofensivos podem ser moderados.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-semibold">8. Alergênicos</h2>
          <p className="text-sm">
            Nossos doces podem conter ou ter contato com leite, ovos, glúten, castanhas e
            amendoim. Se você tem alguma restrição alimentar, avise antes de finalizar o pedido.
          </p>
        </section>
      </div>
    </div>
  );
}
