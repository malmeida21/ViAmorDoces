import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Botao } from '@/components/ui/Botao';
import { Campo } from '@/components/ui/Campo';
import { Carregando } from '@/components/ui/Estados';
import { supabase, mensagemDeErro } from '@/lib/supabase';
import { useSeo } from '@/hooks/useSeo';

/**
 * Configurações da loja, incluindo os dados do PIX.
 *
 * A tabela `business_settings` só é legível pela equipe e só editável pelo
 * admin — a política RLS garante isso independentemente desta tela.
 */
export default function AdminConfiguracoes() {
  useSeo({ titulo: 'Configurações — Painel Vi amor doces', naoIndexar: true });

  const [form, setForm] = useState<Record<string, string | number | boolean>>({});
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['config-admin'],
    queryFn: async () => {
      const { data, error } = await supabase.from('business_settings').select('*').maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  async function salvar() {
    setErro('');
    setMensagem('');
    setSalvando(true);

    try {
      const { error } = await supabase
        .from('business_settings')
        .update({
          nome_loja: form.nome_loja,
          whatsapp: form.whatsapp,
          instagram: form.instagram,
          email_contato: form.email_contato,
          endereco: form.endereco,
          pix_chave: form.pix_chave,
          pix_recebedor: form.pix_recebedor,
          pix_cidade: form.pix_cidade,
          pix_banco: form.pix_banco,
          pix_agencia: form.pix_agencia,
          pix_conta: form.pix_conta,
          pix_ativo: form.pix_ativo,
          cartao_ativo: form.cartao_ativo,
          pagamento_entrega_ativo: form.pagamento_entrega_ativo,
          taxa_entrega_padrao: Number(form.taxa_entrega_padrao),
          pedido_minimo: Number(form.pedido_minimo),
          frete_gratis_acima: form.frete_gratis_acima ? Number(form.frete_gratis_acima) : null,
          antecedencia_minima_horas: Number(form.antecedencia_minima_horas),
          pontos_por_real: Number(form.pontos_por_real),
          pontos_avaliacao: Number(form.pontos_avaliacao),
          pontos_aniversario: Number(form.pontos_aniversario),
          fidelidade_ativa: form.fidelidade_ativa,
        })
        .eq('id', true);

      if (error) throw error;
      setMensagem('Configurações salvas! ❤️');
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setSalvando(false);
    }
  }

  if (isLoading) return <Carregando />;

  const campo = (chave: string) => ({
    value: String(form[chave] ?? ''),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm({ ...form, [chave]: e.target.value }),
  });

  const alternar = (chave: string) => (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-chocolate-500">
      <input
        type="checkbox"
        checked={Boolean(form[chave])}
        onChange={(e) => setForm({ ...form, [chave]: e.target.checked })}
        className="size-5 accent-rosa-500"
      />
      Ativo
    </label>
  );

  return (
    <div className="mx-auto max-w-2xl px-5 py-8 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">Configurações</h1>

      {erro && <p role="alert" className="mt-4 rounded-doce bg-red-50 px-4 py-3 text-sm text-red-700">{erro}</p>}
      {mensagem && <p role="status" className="mt-4 rounded-doce bg-green-50 px-4 py-3 text-sm text-green-800">{mensagem}</p>}

      <section className="mt-6 space-y-4 rounded-doce-lg bg-white p-5 shadow-doce">
        <h2 className="font-semibold text-chocolate-500">Empresa</h2>
        <Campo rotulo="Nome da loja" {...campo('nome_loja')} />
        <Campo rotulo="WhatsApp" {...campo('whatsapp')} ajuda="Com DDI e DDD: 5521999999999" />
        <Campo rotulo="Instagram" {...campo('instagram')} />
        <Campo rotulo="E-mail de contato" type="email" {...campo('email_contato')} />
        <Campo rotulo="Endereço" {...campo('endereco')} />
      </section>

      <section className="mt-4 space-y-4 rounded-doce-lg bg-white p-5 shadow-doce">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-chocolate-500">PIX</h2>
          {alternar('pix_ativo')}
        </div>
        <Campo rotulo="Chave PIX" {...campo('pix_chave')} ajuda="A chave que recebe direto na conta da loja." />
        <Campo rotulo="Nome do recebedor" {...campo('pix_recebedor')} />
        <Campo rotulo="Cidade" {...campo('pix_cidade')} ajuda="Exigida pelo padrão do Banco Central." />
        <Campo rotulo="Banco" {...campo('pix_banco')} />
        <Campo rotulo="Agência" {...campo('pix_agencia')} />
        <Campo rotulo="Conta" {...campo('pix_conta')} />
      </section>

      <section className="mt-4 space-y-4 rounded-doce-lg bg-white p-5 shadow-doce">
        <h2 className="font-semibold text-chocolate-500">Outras formas de pagamento</h2>
        <div className="flex items-center justify-between">
          <span className="text-sm">Cartão online (Mercado Pago)</span>
          {alternar('cartao_ativo')}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm">Pagamento na entrega</span>
          {alternar('pagamento_entrega_ativo')}
        </div>
      </section>

      <section className="mt-4 space-y-4 rounded-doce-lg bg-white p-5 shadow-doce">
        <h2 className="font-semibold text-chocolate-500">Entrega e pedidos</h2>
        <Campo rotulo="Taxa de entrega padrão (R$)" type="number" step="0.01" {...campo('taxa_entrega_padrao')} />
        <Campo rotulo="Pedido mínimo (R$)" type="number" step="0.01" {...campo('pedido_minimo')} />
        <Campo rotulo="Frete grátis acima de (R$)" type="number" step="0.01" {...campo('frete_gratis_acima')} />
        <Campo rotulo="Antecedência mínima (horas)" type="number" {...campo('antecedencia_minima_horas')} />
      </section>

      <section className="mt-4 space-y-4 rounded-doce-lg bg-white p-5 shadow-doce">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-chocolate-500">Fidelidade</h2>
          {alternar('fidelidade_ativa')}
        </div>
        <Campo rotulo="Pontos por real gasto" type="number" step="0.01" {...campo('pontos_por_real')} />
        <Campo rotulo="Pontos por avaliação" type="number" {...campo('pontos_avaliacao')} />
        <Campo rotulo="Pontos de aniversário" type="number" {...campo('pontos_aniversario')} />
      </section>

      <Botao larguraTotal tamanho="grande" className="mt-6" carregando={salvando} onClick={salvar}>
        Salvar configurações
      </Botao>
    </div>
  );
}
