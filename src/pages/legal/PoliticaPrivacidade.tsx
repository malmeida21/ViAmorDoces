import { useSeo } from '@/hooks/useSeo';
import { useConfiguracoes } from '@/hooks/useConfiguracoes';

export default function PoliticaPrivacidade() {
  const { data: config } = useConfiguracoes();

  useSeo({
    titulo: 'Política de Privacidade — Vi amor doces',
    descricao: 'Como a Vi amor doces coleta, usa e protege os seus dados pessoais, conforme a LGPD.',
  });

  return (
    <div className="mx-auto max-w-2xl px-5 py-10 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">
        Política de Privacidade
      </h1>

      <div className="mt-6 space-y-6 leading-relaxed text-chocolate-500">
        <p className="text-sm text-marrom-400">
          Esta política explica, em linguagem simples, como tratamos seus dados. Ela segue a
          Lei Geral de Proteção de Dados (Lei nº 13.709/2018).
        </p>

        <section>
          <h2 className="mb-2 text-lg font-semibold">1. Quais dados coletamos</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li><strong>Cadastro:</strong> nome completo, CPF, e-mail, telefone e, opcionalmente, data de nascimento.</li>
            <li><strong>Entrega:</strong> endereços informados por você.</li>
            <li><strong>Pedidos:</strong> itens comprados, valores, forma de pagamento e histórico.</li>
            <li><strong>Avaliações:</strong> notas e comentários que você publica.</li>
          </ul>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-semibold">2. Por que coletamos</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>Identificar você com segurança e evitar fraudes (CPF).</li>
            <li>Entrar em contato sobre o andamento do seu pedido (telefone e e-mail).</li>
            <li>Entregar sua encomenda no lugar certo (endereço).</li>
            <li>Cumprir obrigações fiscais e legais.</li>
            <li>Gerenciar o programa de fidelidade, quando você participa dele.</li>
          </ul>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-semibold">3. Com quem compartilhamos</h2>
          <p className="text-sm">
            Compartilhamos o mínimo necessário: o entregador responsável pela sua encomenda vê
            apenas seu nome, telefone e endereço de entrega — nunca seu CPF, seu e-mail ou seus
            outros pedidos. Pagamentos com cartão são processados pelo intermediador, que recebe
            somente o necessário para a transação. Não vendemos seus dados.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-semibold">4. Como protegemos</h2>
          <p className="text-sm">
            Seus dados ficam em banco de dados com controle de acesso por linha (RLS): cada
            pessoa só alcança o que lhe diz respeito, e essa regra é aplicada no servidor, não
            apenas na tela. Sua senha é armazenada apenas de forma criptografada — nem nós
            conseguimos lê-la. Não guardamos dados de cartão de crédito.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-semibold">5. Seus direitos</h2>
          <p className="text-sm">
            Você pode, a qualquer momento, solicitar acesso, correção, portabilidade ou exclusão
            dos seus dados, além de revogar consentimentos. Alguns dados precisam ser mantidos
            por prazo legal (por exemplo, registros fiscais de pedidos). Para exercer seus
            direitos, fale com a gente{config?.email_contato ? ` pelo e-mail ${config.email_contato}` : ' pelos canais de contato'}.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-semibold">6. Cookies</h2>
          <p className="text-sm">
            Usamos apenas armazenamento local essencial para manter você conectado e guardar
            seu carrinho. Não usamos cookies de publicidade.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-semibold">7. Alterações</h2>
          <p className="text-sm">
            Se esta política mudar, publicamos a nova versão nesta página.
          </p>
        </section>
      </div>
    </div>
  );
}
