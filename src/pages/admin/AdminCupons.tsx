import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Botao } from '@/components/ui/Botao';
import { Campo, AreaTexto, Selecao } from '@/components/ui/Campo';
import { EstadoVazio, Carregando } from '@/components/ui/Estados';
import { mensagemDeErro, supabase } from '@/lib/supabase';
import { useSeo } from '@/hooks/useSeo';

type TipoCupom = 'PERCENTUAL' | 'VALOR_FIXO' | 'FRETE_GRATIS' | 'PRIMEIRA_COMPRA' | 'FIDELIDADE';
interface Cupom {
  id: string; codigo: string; descricao: string | null; tipo: TipoCupom; valor: number;
  valor_minimo_pedido: number; desconto_maximo: number | null; inicia_em: string | null;
  expira_em: string | null; limite_uso_total: number | null; limite_uso_cliente: number;
  usos: number; ativo: boolean;
}
const vazio = { id: '', codigo: '', descricao: '', tipo: 'PERCENTUAL' as TipoCupom, valor: '0', minimo: '0', maximo: '', limiteTotal: '', limiteCliente: '1', inicia: '', expira: '', ativo: true };

export default function AdminCupons() {
  const cliente = useQueryClient();
  const [form, setForm] = useState(vazio);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [salvando, setSalvando] = useState(false);
  useSeo({ titulo: 'Cupons — Painel Vi amor doces', naoIndexar: true });

  const { data: cupons = [], isLoading } = useQuery({
    queryKey: ['admin-cupons'],
    queryFn: async () => {
      const { data, error } = await supabase.from('coupons').select('*').order('criado_em', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Cupom[];
    },
  });

  function editar(cupom: Cupom) {
    setForm({
      id: cupom.id, codigo: cupom.codigo, descricao: cupom.descricao ?? '', tipo: cupom.tipo,
      valor: String(cupom.valor), minimo: String(cupom.valor_minimo_pedido), maximo: cupom.desconto_maximo ? String(cupom.desconto_maximo) : '',
      limiteTotal: cupom.limite_uso_total ? String(cupom.limite_uso_total) : '', limiteCliente: String(cupom.limite_uso_cliente),
      inicia: cupom.inicia_em ? cupom.inicia_em.slice(0, 16) : '', expira: cupom.expira_em ? cupom.expira_em.slice(0, 16) : '', ativo: cupom.ativo,
    });
  }

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault(); setErro(''); setMensagem(''); setSalvando(true);
    try {
      const codigo = form.codigo.trim().toUpperCase();
      const valor = Number(form.valor);
      if (!/^[A-Z0-9._-]{3,30}$/.test(codigo)) throw new Error('Use 3 a 30 caracteres: letras, números, ponto, hífen ou sublinhado.');
      if (form.tipo !== 'FRETE_GRATIS' && valor <= 0) throw new Error('Informe um valor maior que zero.');
      const registro = {
        codigo, descricao: form.descricao.trim() || null, tipo: form.tipo, valor: form.tipo === 'FRETE_GRATIS' ? 0 : valor,
        valor_minimo_pedido: Number(form.minimo) || 0, desconto_maximo: form.maximo ? Number(form.maximo) : null,
        inicia_em: form.inicia ? new Date(form.inicia).toISOString() : null, expira_em: form.expira ? new Date(form.expira).toISOString() : null,
        limite_uso_total: form.limiteTotal ? Number(form.limiteTotal) : null, limite_uso_cliente: Number(form.limiteCliente) || 1, ativo: form.ativo,
      };
      const consulta = form.id ? supabase.from('coupons').update(registro).eq('id', form.id) : supabase.from('coupons').insert(registro);
      const { error } = await consulta;
      if (error) throw error;
      setForm(vazio); setMensagem('Cupom salvo com sucesso.'); await cliente.invalidateQueries({ queryKey: ['admin-cupons'] });
    } catch (erroReal) { setErro(mensagemDeErro(erroReal)); } finally { setSalvando(false); }
  }

  async function alternar(cupom: Cupom) {
    const { error } = await supabase.from('coupons').update({ ativo: !cupom.ativo }).eq('id', cupom.id);
    if (error) setErro(mensagemDeErro(error)); else await cliente.invalidateQueries({ queryKey: ['admin-cupons'] });
  }

  if (isLoading) return <Carregando />;
  const atualizar = (chave: keyof typeof vazio) => (evento: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm((atual) => ({ ...atual, [chave]: evento.target.value }));
  return (
    <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">Cupons</h1>
      {erro && <p role="alert" className="mt-4 rounded-doce bg-red-50 px-4 py-3 text-sm text-red-700">{erro}</p>}
      {mensagem && <p role="status" className="mt-4 rounded-doce bg-green-50 px-4 py-3 text-sm text-green-800">{mensagem}</p>}
      <div className="mt-6 grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
        <form onSubmit={salvar} className="space-y-4 rounded-doce-lg bg-white p-5 shadow-doce">
          <h2 className="font-semibold text-chocolate-500">{form.id ? 'Editar cupom' : 'Novo cupom'}</h2>
          <Campo rotulo="Código" value={form.codigo} onChange={atualizar('codigo')} obrigatorio placeholder="BEMVINDO10" />
          <AreaTexto rotulo="Descrição" rows={2} value={form.descricao} onChange={atualizar('descricao')} />
          <Selecao rotulo="Tipo" value={form.tipo} onChange={atualizar('tipo')}>
            <option value="PERCENTUAL">Percentual</option><option value="VALOR_FIXO">Valor fixo</option><option value="FRETE_GRATIS">Frete grátis</option><option value="PRIMEIRA_COMPRA">Primeira compra</option><option value="FIDELIDADE">Fidelidade</option>
          </Selecao>
          <div className="grid gap-3 sm:grid-cols-2"><Campo rotulo="Valor" type="number" min="0" step="0.01" value={form.valor} onChange={atualizar('valor')} /><Campo rotulo="Pedido mínimo" type="number" min="0" step="0.01" value={form.minimo} onChange={atualizar('minimo')} /></div>
          <div className="grid gap-3 sm:grid-cols-2"><Campo rotulo="Desconto máximo" type="number" min="0" step="0.01" value={form.maximo} onChange={atualizar('maximo')} /><Campo rotulo="Limite por cliente" type="number" min="1" value={form.limiteCliente} onChange={atualizar('limiteCliente')} /></div>
          <div className="grid gap-3 sm:grid-cols-2"><Campo rotulo="Início" type="datetime-local" value={form.inicia} onChange={atualizar('inicia')} /><Campo rotulo="Expiração" type="datetime-local" value={form.expira} onChange={atualizar('expira')} /></div>
          <Campo rotulo="Limite total de usos" type="number" min="1" value={form.limiteTotal} onChange={atualizar('limiteTotal')} />
          <label className="flex items-center gap-2 text-sm text-chocolate-500"><input type="checkbox" checked={form.ativo} onChange={(evento) => setForm((atual) => ({ ...atual, ativo: evento.target.checked }))} /> Cupom ativo</label>
          <div className="flex gap-2"><Botao type="submit" carregando={salvando}>{form.id ? 'Salvar alterações' : 'Criar cupom'}</Botao><Botao type="button" variante="fantasma" onClick={() => setForm(vazio)}>Limpar</Botao></div>
        </form>
        <div className="space-y-3">
          {cupons.length === 0 ? <EstadoVazio titulo="Nenhum cupom cadastrado" descricao="Crie o primeiro cupom da loja." /> : cupons.map((cupom) => (
            <article key={cupom.id} className="rounded-doce-lg bg-white p-4 shadow-doce"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-bold text-chocolate-500">{cupom.codigo} <span className="text-xs font-normal text-marrom-400">{cupom.ativo ? 'Ativo' : 'Inativo'}</span></p><p className="text-sm text-marrom-400">{cupom.tipo} · {cupom.usos}{cupom.limite_uso_total ? `/${cupom.limite_uso_total}` : ''} usos</p></div><div className="flex gap-2"><Botao tamanho="pequeno" variante="contorno" onClick={() => editar(cupom)}>Editar</Botao><Botao tamanho="pequeno" variante="fantasma" onClick={() => void alternar(cupom)}>{cupom.ativo ? 'Desativar' : 'Ativar'}</Botao></div></div><p className="mt-2 text-sm text-chocolate-500">{cupom.descricao ?? 'Sem descrição'}</p></article>
          ))}
        </div>
      </div>
    </div>
  );
}
