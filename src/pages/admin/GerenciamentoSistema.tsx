import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Botao } from '@/components/ui/Botao';
import { Campo, AreaTexto, Selecao } from '@/components/ui/Campo';
import { UploadImagem } from '@/components/ui/UploadImagem';
import { Carregando, EstadoVazio } from '@/components/ui/Estados';
import { supabase, mensagemDeErro } from '@/lib/supabase';
import { useSeo } from '@/hooks/useSeo';
import type { Categoria, PapelUsuario, Produto } from '@/types/banco';

type TabAdmin = 'produtos' | 'categorias' | 'pessoas';

type CategoriaForm = {
  id: string | null;
  nome: string;
  slug: string;
  descricao: string;
  imagem_url: string;
  icone: string;
  ordem: number;
  ativa: boolean;
};

type ProdutoForm = {
  id: string | null;
  nome: string;
  slug: string;
  categoria_id: string;
  descricao: string;
  descricao_curta: string;
  preco: string;
  preco_promocional: string;
  peso_gramas: string;
  tempo_preparo_horas: string;
  unidade: string;
  controla_estoque: boolean;
  aceita_encomenda: boolean;
  aceita_pagamento_entrega: boolean;
  exige_pagamento_antecipado: boolean;
  destaque: boolean;
  ativo: boolean;
  ordem: number;
  imagem_url: string;
};

type UsuarioResumo = {
  id: string;
  nome_completo: string;
  email: string;
  cpf: string;
  telefone: string;
  ativo: boolean;
  papeis: PapelUsuario[];
  cargo: string | null;
  entregadorAtivo: boolean;
  notaMediaEntregador: number | null;
  totalAvaliacoesEntregador: number;
};

const PAPEL_OPCOES: PapelUsuario[] = ['ADMIN', 'FUNCIONARIO', 'ENTREGADOR'];

const valorPadraoCategoria = (): CategoriaForm => ({
  id: null,
  nome: '',
  slug: '',
  descricao: '',
  imagem_url: '',
  icone: 'cupcake',
  ordem: 0,
  ativa: true,
});

const valorPadraoProduto = (categoriaId = ''): ProdutoForm => ({
  id: null,
  nome: '',
  slug: '',
  categoria_id: categoriaId,
  descricao: '',
  descricao_curta: '',
  preco: '0',
  preco_promocional: '',
  peso_gramas: '',
  tempo_preparo_horas: '24',
  unidade: 'unidade',
  controla_estoque: false,
  aceita_encomenda: true,
  aceita_pagamento_entrega: true,
  exige_pagamento_antecipado: false,
  destaque: false,
  ativo: true,
  ordem: 0,
  imagem_url: '',
});

function slugify(valor: string) {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export default function GerenciamentoSistema() {
  useSeo({ titulo: 'Gerenciamento — Vi amor doces', naoIndexar: true });
  const cliente = useQueryClient();
  const [tab, setTab] = useState<TabAdmin>('produtos');
  const [erro, setErro] = useState<string>('');
  const [mensagem, setMensagem] = useState<string>('');

  const [categoriaForm, setCategoriaForm] = useState<CategoriaForm>(valorPadraoCategoria);
  const [produtoForm, setProdutoForm] = useState<ProdutoForm>(valorPadraoProduto());
  const [pessoaForm, setPessoaForm] = useState({
    profile_id: '',
    papel: 'FUNCIONARIO' as PapelUsuario,
    cargo: '',
    ativoFuncionario: true,
    entregadorAtivo: false,
  });

  const { data: categorias = [], isLoading: carregandoCategorias } = useQuery({
    queryKey: ['admin-categorias'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('ordem')
        .order('nome');
      if (error) throw error;
      return (data ?? []) as Categoria[];
    },
  });

  const { data: produtos = [], isLoading: carregandoProdutos } = useQuery({
    queryKey: ['admin-produtos-lista'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('products')
        .select('*, categoria:categories(id,nome,slug), imagens:product_images(id,produto_id,url,alt,ordem,principal)')
        .order('ordem')
        .order('nome');
      if (error) throw error;
      return (data ?? []) as Produto[];
    },
  });

  const { data: usuarios = [], isLoading: carregandoUsuarios } = useQuery({
    queryKey: ['admin-usuarios-lista'],
    queryFn: async () => {
      const [{ data: perfis }, { data: papeis }, { data: funcionarios }, { data: entregadores }] =
        await Promise.all([
          supabase
            .from('profiles')
            .select('id, nome_completo, email, cpf, telefone, ativo')
            .order('nome_completo'),
          supabase.from('user_roles').select('usuario_id, papel'),
          supabase.from('employees').select('*'),
          supabase.from('delivery_drivers').select('*'),
        ]);

      const mapaPapeis = new Map<string, PapelUsuario[]>();
      for (const papel of papeis ?? []) {
        const atual = mapaPapeis.get(papel.usuario_id) ?? [];
        atual.push(papel.papel as PapelUsuario);
        mapaPapeis.set(papel.usuario_id, atual);
      }

      const mapaFuncionarios = new Map((funcionarios ?? []).map((item) => [item.profile_id, item]));
      const mapaEntregadores = new Map((entregadores ?? []).map((item) => [item.profile_id, item]));

      return (perfis ?? []).map((perfil) => ({
        id: perfil.id,
        nome_completo: perfil.nome_completo,
        email: perfil.email,
        cpf: perfil.cpf,
        telefone: perfil.telefone,
        ativo: perfil.ativo,
        papeis: mapaPapeis.get(perfil.id) ?? [],
        cargo: mapaFuncionarios.get(perfil.id)?.cargo ?? null,
        entregadorAtivo: Boolean(mapaEntregadores.get(perfil.id)?.ativo),
        notaMediaEntregador: mapaEntregadores.get(perfil.id)?.nota_media ?? null,
        totalAvaliacoesEntregador: mapaEntregadores.get(perfil.id)?.total_avaliacoes ?? 0,
      })) as UsuarioResumo[];
    },
  });

  useMemo(
    () => Object.fromEntries(categorias.map((categoria) => [categoria.id, categoria])),
    [categorias],
  );

  async function limparMensagens() {
    setErro('');
    setMensagem('');
  }

  async function salvarCategoria(evento: React.FormEvent) {
    evento.preventDefault();
    limparMensagens();

    try {
      const payload = {
        nome: categoriaForm.nome.trim(),
        slug: categoriaForm.slug || slugify(categoriaForm.nome),
        descricao: categoriaForm.descricao.trim() || null,
        imagem_url: categoriaForm.imagem_url.trim() || null,
        icone: categoriaForm.icone.trim() || null,
        ordem: Number(categoriaForm.ordem) || 0,
        ativa: categoriaForm.ativa,
      };

      if (!payload.nome) throw new Error('Informe o nome da categoria.');
      if (!payload.slug) throw new Error('O slug da categoria é obrigatório.');

      if (categoriaForm.id) {
        const { error } = await supabase.from('categories').update(payload).eq('id', categoriaForm.id);
        if (error) throw error;
        setMensagem('Categoria atualizada com sucesso.');
      } else {
        const { error } = await supabase.from('categories').insert([payload]);
        if (error) throw error;
        setMensagem('Categoria criada com sucesso.');
      }

      setCategoriaForm(valorPadraoCategoria());
      await cliente.invalidateQueries({ queryKey: ['admin-categorias'] });
    } catch (erroReal) {
      setErro(mensagemDeErro(erroReal));
    }
  }

  async function editarCategoria(item: Categoria) {
    setCategoriaForm({
      id: item.id,
      nome: item.nome,
      slug: item.slug,
      descricao: item.descricao ?? '',
      imagem_url: item.imagem_url ?? '',
      icone: item.icone ?? 'cupcake',
      ordem: item.ordem,
      ativa: item.ativa,
    });
    setTab('categorias');
  }

  async function removerCategoria(id: string) {
    limparMensagens();
    try {
      const { error } = await supabase.from('categories').delete().eq('id', id);
      if (error) throw error;
      setMensagem('Categoria removida com sucesso.');
      await cliente.invalidateQueries({ queryKey: ['admin-categorias'] });
    } catch (erroReal) {
      setErro(mensagemDeErro(erroReal));
    }
  }

  async function salvarProduto(evento: React.FormEvent) {
    evento.preventDefault();
    limparMensagens();

    try {
      const payload = {
        nome: produtoForm.nome.trim(),
        slug: produtoForm.slug || slugify(produtoForm.nome),
        categoria_id: produtoForm.categoria_id || null,
        descricao: produtoForm.descricao.trim() || null,
        descricao_curta: produtoForm.descricao_curta.trim() || null,
        preco: Number(produtoForm.preco || 0),
        preco_promocional:
          produtoForm.preco_promocional && Number(produtoForm.preco_promocional) > 0
            ? Number(produtoForm.preco_promocional)
            : null,
        peso_gramas: produtoForm.peso_gramas && Number(produtoForm.peso_gramas) > 0 ? Number(produtoForm.peso_gramas) : null,
        unidade: produtoForm.unidade || 'unidade',
        tempo_preparo_horas: Number(produtoForm.tempo_preparo_horas) || 24,
        controla_estoque: produtoForm.controla_estoque,
        aceita_encomenda: produtoForm.aceita_encomenda,
        aceita_pagamento_entrega: produtoForm.aceita_pagamento_entrega,
        exige_pagamento_antecipado: produtoForm.exige_pagamento_antecipado,
        destaque: produtoForm.destaque,
        ativo: produtoForm.ativo,
        ordem: Number(produtoForm.ordem) || 0,
      };

      if (!payload.nome) throw new Error('Informe o nome do produto.');
      if (!payload.slug) throw new Error('O slug do produto é obrigatório.');
      if (!payload.preco || Number(payload.preco) <= 0) throw new Error('Informe um preço válido.');

      let produtoId = produtoForm.id;

      if (produtoForm.id) {
        const { error } = await supabase.from('products').update(payload).eq('id', produtoForm.id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from('products').insert([payload]).select('id').single();
        if (error) throw error;
        produtoId = data.id;
      }

      if (produtoId) {
        const { error: erroRemocaoImagem } = await supabase
          .from('product_images')
          .delete()
          .eq('produto_id', produtoId);
        if (erroRemocaoImagem) throw erroRemocaoImagem;

        if (produtoForm.imagem_url.trim()) {
          const { error: erroImagem } = await supabase.from('product_images').insert([
            {
              produto_id: produtoId,
              url: produtoForm.imagem_url.trim(),
              alt: payload.nome,
              ordem: 0,
              principal: true,
            },
          ]);
          if (erroImagem) throw erroImagem;
        }
      }

      setMensagem(produtoForm.id ? 'Produto atualizado com sucesso.' : 'Produto criado com sucesso.');
      setProdutoForm(valorPadraoProduto(produtoForm.categoria_id));
      await cliente.invalidateQueries({ queryKey: ['admin-produtos-lista'] });
      await cliente.invalidateQueries({ queryKey: ['produtos'] });
      await cliente.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (erroReal) {
      setErro(mensagemDeErro(erroReal));
    }
  }

  async function editarProduto(item: Produto) {
    const imagemPrincipal = item.imagens?.find((imagem) => imagem.principal) ?? item.imagens?.[0] ?? null;
    setProdutoForm({
      id: item.id,
      nome: item.nome,
      slug: item.slug,
      categoria_id: item.categoria_id ?? '',
      descricao: item.descricao ?? '',
      descricao_curta: item.descricao_curta ?? '',
      preco: String(item.preco),
      preco_promocional: item.preco_promocional ? String(item.preco_promocional) : '',
      peso_gramas: item.peso_gramas ? String(item.peso_gramas) : '',
      tempo_preparo_horas: String(item.tempo_preparo_horas ?? 24),
      unidade: item.unidade ?? 'unidade',
      controla_estoque: item.controla_estoque,
      aceita_encomenda: item.aceita_encomenda,
      aceita_pagamento_entrega: item.aceita_pagamento_entrega,
      exige_pagamento_antecipado: item.exige_pagamento_antecipado,
      destaque: item.destaque,
      ativo: item.ativo,
      ordem: item.ordem,
      imagem_url: imagemPrincipal?.url ?? '',
    });
    setTab('produtos');
  }

  async function removerProduto(id: string) {
    limparMensagens();
    try {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) throw error;
      setMensagem('Produto removido com sucesso.');
      await cliente.invalidateQueries({ queryKey: ['admin-produtos-lista'] });
    } catch (erroReal) {
      setErro(mensagemDeErro(erroReal));
    }
  }

  async function atribuirPapel() {
    limparMensagens();
    try {
      if (!pessoaForm.profile_id) throw new Error('Selecione um usuário.');

      const { error } = await supabase
        .from('user_roles')
        .upsert(
          { usuario_id: pessoaForm.profile_id, papel: pessoaForm.papel },
          { onConflict: 'usuario_id,papel' },
        );
      if (error) throw error;

      if (pessoaForm.papel === 'FUNCIONARIO') {
        const { error: erroFuncionario } = await supabase
          .from('employees')
          .upsert(
            {
              profile_id: pessoaForm.profile_id,
              cargo: pessoaForm.cargo || 'Funcionário',
              pode_gerenciar_produtos: true,
              pode_gerenciar_pedidos: true,
              pode_confirmar_pagamento: true,
              pode_ver_relatorios: true,
              ativo: pessoaForm.ativoFuncionario,
            },
            { onConflict: 'profile_id' },
          );
        if (erroFuncionario) throw erroFuncionario;
      }

      if (pessoaForm.papel === 'ENTREGADOR') {
        const { error: erroEntregador } = await supabase
          .from('delivery_drivers')
          .upsert(
            {
              profile_id: pessoaForm.profile_id,
              foto_url: null,
              observacoes: 'Acesso concedido pelo painel administrativo.',
              pode_confirmar_pagamento: true,
              pode_ver_valor_pedido: true,
              ativo: pessoaForm.entregadorAtivo,
            },
            { onConflict: 'profile_id' },
          );
        if (erroEntregador) throw erroEntregador;
      }

      setMensagem('Permissão atribuída com sucesso.');
      setPessoaForm((atual) => ({ ...atual, profile_id: '', cargo: '', ativoFuncionario: true }));
      await cliente.invalidateQueries({ queryKey: ['admin-usuarios-lista'] });
    } catch (erroReal) {
      setErro(mensagemDeErro(erroReal));
    }
  }

  async function removerPapel(usuarioId: string, papel: PapelUsuario) {
    limparMensagens();
    try {
      const { error } = await supabase.from('user_roles').delete().eq('usuario_id', usuarioId).eq('papel', papel);
      if (error) throw error;
      setMensagem('Papel removido com sucesso.');
      await cliente.invalidateQueries({ queryKey: ['admin-usuarios-lista'] });
    } catch (erroReal) {
      setErro(mensagemDeErro(erroReal));
    }
  }

  const conteudoTabProdutos = (
    <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
      <div className="rounded-doce-lg bg-white p-4 shadow-doce">
        <h3 className="text-lg font-semibold text-chocolate-500">Produto</h3>
        <form className="mt-4 space-y-4" onSubmit={salvarProduto}>
          <div className="grid gap-4 md:grid-cols-2">
            <Campo
              rotulo="Nome"
              value={produtoForm.nome}
              onChange={(evento) =>
                setProdutoForm((atual) => ({ ...atual, nome: evento.target.value, slug: atual.slug || slugify(evento.target.value) }))
              }
              required
            />
            <Campo
              rotulo="Slug"
              value={produtoForm.slug}
              onChange={(evento) => setProdutoForm((atual) => ({ ...atual, slug: slugify(evento.target.value) }))}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Selecao
              rotulo="Categoria"
              value={produtoForm.categoria_id}
              onChange={(evento) => setProdutoForm((atual) => ({ ...atual, categoria_id: evento.target.value }))}
            >
              <option value="">Sem categoria</option>
              {categorias.map((categoria) => (
                <option key={categoria.id} value={categoria.id}>
                  {categoria.nome}
                </option>
              ))}
            </Selecao>
            <Campo
              rotulo="Ordem"
              type="number"
              value={produtoForm.ordem}
              onChange={(evento) => setProdutoForm((atual) => ({ ...atual, ordem: Number(evento.target.value) || 0 }))}
            />
          </div>

          <AreaTexto
            rotulo="Descrição curta"
            value={produtoForm.descricao_curta}
            onChange={(evento) => setProdutoForm((atual) => ({ ...atual, descricao_curta: evento.target.value }))}
            rows={3}
          />
          <AreaTexto
            rotulo="Descrição completa"
            value={produtoForm.descricao}
            onChange={(evento) => setProdutoForm((atual) => ({ ...atual, descricao: evento.target.value }))}
            rows={4}
          />

          <div className="grid gap-4 md:grid-cols-3">
            <Campo
              rotulo="Preço"
              type="number"
              min="0"
              step="0.01"
              value={produtoForm.preco}
              onChange={(evento) => setProdutoForm((atual) => ({ ...atual, preco: evento.target.value }))}
              required
            />
            <Campo
              rotulo="Promoção"
              type="number"
              min="0"
              step="0.01"
              value={produtoForm.preco_promocional}
              onChange={(evento) => setProdutoForm((atual) => ({ ...atual, preco_promocional: evento.target.value }))}
            />
            <Campo
              rotulo="Tempo preparo (h)"
              type="number"
              min="0"
              value={produtoForm.tempo_preparo_horas}
              onChange={(evento) => setProdutoForm((atual) => ({ ...atual, tempo_preparo_horas: evento.target.value }))}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Campo
              rotulo="Peso (g)"
              type="number"
              min="0"
              value={produtoForm.peso_gramas}
              onChange={(evento) => setProdutoForm((atual) => ({ ...atual, peso_gramas: evento.target.value }))}
            />
            <Campo
              rotulo="Unidade"
              value={produtoForm.unidade}
              onChange={(evento) => setProdutoForm((atual) => ({ ...atual, unidade: evento.target.value }))}
            />
            <Campo
              rotulo="Ordem visual"
              type="number"
              value={produtoForm.ordem}
              onChange={(evento) => setProdutoForm((atual) => ({ ...atual, ordem: Number(evento.target.value) || 0 }))}
            />
          </div>

          <UploadImagem
            rotulo="Foto do produto"
            valor={produtoForm.imagem_url}
            onChange={(url) => setProdutoForm((atual) => ({ ...atual, imagem_url: url }))}
            previewUrl={produtoForm.imagem_url}
          />

          <div className="space-y-3">
            <div className="rounded-doce-lg border border-creme-300 bg-creme-50 p-4">
              <label className="flex items-center justify-between gap-3">
                <span className="font-semibold text-chocolate-500">Produto ativo</span>
                <input
                  type="checkbox"
                  checked={produtoForm.ativo}
                  onChange={(evento) => setProdutoForm((atual) => ({ ...atual, ativo: evento.target.checked }))}
                  className="size-6 cursor-pointer rounded border-2 border-rosa-500 text-rosa-500 transition hover:border-rosa-600"
                />
              </label>
              <p className="mt-1 text-xs text-marrom-400">
                {produtoForm.ativo ? '✓ Produto será exibido no catálogo' : '✗ Produto não aparecerá para clientes'}
              </p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <label className="flex items-center gap-2 text-sm text-chocolate-500">
              <input
                type="checkbox"
                checked={produtoForm.destaque}
                onChange={(evento) => setProdutoForm((atual) => ({ ...atual, destaque: evento.target.checked }))}
              />
              Destacar na vitrine
            </label>
            <label className="flex items-center gap-2 text-sm text-chocolate-500">
              <input
                type="checkbox"
                checked={produtoForm.controla_estoque}
                onChange={(evento) =>
                  setProdutoForm((atual) => ({ ...atual, controla_estoque: evento.target.checked }))
                }
              />
              Controla estoque
            </label>
            <label className="flex items-center gap-2 text-sm text-chocolate-500">
              <input
                type="checkbox"
                checked={produtoForm.aceita_encomenda}
                onChange={(evento) =>
                  setProdutoForm((atual) => ({ ...atual, aceita_encomenda: evento.target.checked }))
                }
              />
              Aceita encomenda
            </label>
            <label className="flex items-center gap-2 text-sm text-chocolate-500">
              <input
                type="checkbox"
                checked={produtoForm.aceita_pagamento_entrega}
                onChange={(evento) =>
                  setProdutoForm((atual) => ({ ...atual, aceita_pagamento_entrega: evento.target.checked }))
                }
              />
              Pagamento na entrega
            </label>
            <label className="flex items-center gap-2 text-sm text-chocolate-500">
              <input
                type="checkbox"
                checked={produtoForm.exige_pagamento_antecipado}
                onChange={(evento) =>
                  setProdutoForm((atual) => ({ ...atual, exige_pagamento_antecipado: evento.target.checked }))
                }
              />
              Exige pagamento antecipado
            </label>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Botao type="submit" variante="primario">
              {produtoForm.id ? 'Salvar alterações' : 'Criar produto'}
            </Botao>
            <Botao
              type="button"
              variante="fantasma"
              onClick={() => setProdutoForm(valorPadraoProduto(produtoForm.categoria_id))}
            >
              Limpar
            </Botao>
          </div>
        </form>
      </div>

      <div className="rounded-doce-lg bg-white p-4 shadow-doce">
        <h3 className="text-lg font-semibold text-chocolate-500">Produtos existentes</h3>
        <div className="mt-4 space-y-3">
          {produtos.length === 0 ? (
            <EstadoVazio titulo="Nenhum produto cadastrado" descricao="Adicione o primeiro item do catálogo." />
          ) : (
            produtos.map((produto) => (
              <div key={produto.id} className="rounded-doce border border-creme-300 bg-creme-50 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-chocolate-500">{produto.nome}</p>
                    <p className="text-xs text-marrom-400">
                      {produto.categoria?.nome ?? 'Sem categoria'} · {produto.ativo ? 'Ativo' : 'Inativo'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Botao type="button" tamanho="pequeno" variante="contorno" onClick={() => editarProduto(produto)}>
                      Editar
                    </Botao>
                    <Botao type="button" tamanho="pequeno" variante="perigo" onClick={() => removerProduto(produto.id)}>
                      Excluir
                    </Botao>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );

  const conteudoTabCategorias = (
    <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
      <div className="rounded-doce-lg bg-white p-4 shadow-doce">
        <h3 className="text-lg font-semibold text-chocolate-500">Categoria</h3>
        <form className="mt-4 space-y-4" onSubmit={salvarCategoria}>
          <div className="grid gap-4 md:grid-cols-2">
            <Campo
              rotulo="Nome"
              value={categoriaForm.nome}
              onChange={(evento) =>
                setCategoriaForm((atual) => ({
                  ...atual,
                  nome: evento.target.value,
                  slug: atual.slug || slugify(evento.target.value),
                }))
              }
              required
            />
            <Campo
              rotulo="Slug"
              value={categoriaForm.slug}
              onChange={(evento) =>
                setCategoriaForm((atual) => ({ ...atual, slug: slugify(evento.target.value) }))
              }
            />
          </div>

          <AreaTexto
            rotulo="Descrição"
            value={categoriaForm.descricao}
            onChange={(evento) => setCategoriaForm((atual) => ({ ...atual, descricao: evento.target.value }))}
            rows={3}
          />

          <div className="grid gap-4 md:grid-cols-3">
            <Campo
              rotulo="Imagem URL"
              value={categoriaForm.imagem_url}
              onChange={(evento) => setCategoriaForm((atual) => ({ ...atual, imagem_url: evento.target.value }))}
            />
            <Campo
              rotulo="Ícone"
              value={categoriaForm.icone}
              onChange={(evento) => setCategoriaForm((atual) => ({ ...atual, icone: evento.target.value }))}
            />
            <Campo
              rotulo="Ordem"
              type="number"
              value={categoriaForm.ordem}
              onChange={(evento) =>
                setCategoriaForm((atual) => ({ ...atual, ordem: Number(evento.target.value) || 0 }))
              }
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-chocolate-500">
            <input
              type="checkbox"
              checked={categoriaForm.ativa}
              onChange={(evento) => setCategoriaForm((atual) => ({ ...atual, ativa: evento.target.checked }))}
            />
            Categoria ativa
          </label>

          <div className="flex flex-wrap gap-3 pt-2">
            <Botao type="submit" variante="primario">
              {categoriaForm.id ? 'Salvar categoria' : 'Criar categoria'}
            </Botao>
            <Botao
              type="button"
              variante="fantasma"
              onClick={() => setCategoriaForm(valorPadraoCategoria())}
            >
              Limpar
            </Botao>
          </div>
        </form>
      </div>

      <div className="rounded-doce-lg bg-white p-4 shadow-doce">
        <h3 className="text-lg font-semibold text-chocolate-500">Categorias existentes</h3>
        <div className="mt-4 space-y-3">
          {categorias.length === 0 ? (
            <EstadoVazio titulo="Nenhuma categoria" descricao="Crie a primeira categoria do catálogo." />
          ) : (
            categorias.map((categoria) => (
              <div key={categoria.id} className="rounded-doce border border-creme-300 bg-creme-50 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-chocolate-500">{categoria.nome}</p>
                    <p className="text-xs text-marrom-400">{categoria.slug} · {categoria.ativa ? 'Ativa' : 'Inativa'}</p>
                  </div>
                  <div className="flex gap-2">
                    <Botao type="button" tamanho="pequeno" variante="contorno" onClick={() => editarCategoria(categoria)}>
                      Editar
                    </Botao>
                    <Botao type="button" tamanho="pequeno" variante="perigo" onClick={() => removerCategoria(categoria.id)}>
                      Excluir
                    </Botao>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );

  const conteudoTabPessoas = (
    <div className="grid gap-6 xl:grid-cols-[1fr_1.2fr]">
      <div className="rounded-doce-lg bg-white p-4 shadow-doce">
        <h3 className="text-lg font-semibold text-chocolate-500">Atribuir acesso</h3>
        <div className="mt-4 space-y-4">
          <Selecao
            rotulo="Usuário"
            value={pessoaForm.profile_id}
            onChange={(evento) => setPessoaForm((atual) => ({ ...atual, profile_id: evento.target.value }))}
          >
            <option value="">Selecione</option>
            {usuarios.map((usuario) => (
              <option key={usuario.id} value={usuario.id}>
                {usuario.nome_completo} · {usuario.email}
              </option>
            ))}
          </Selecao>

          <Selecao
            rotulo="Papel"
            value={pessoaForm.papel}
            onChange={(evento) =>
              setPessoaForm((atual) => ({ ...atual, papel: evento.target.value as PapelUsuario }))
            }
          >
            {PAPEL_OPCOES.map((papel) => (
              <option key={papel} value={papel}>
                {papel}
              </option>
            ))}
          </Selecao>

          {pessoaForm.papel === 'FUNCIONARIO' && (
            <>
              <Campo
                rotulo="Cargo"
                value={pessoaForm.cargo}
                onChange={(evento) => setPessoaForm((atual) => ({ ...atual, cargo: evento.target.value }))}
                placeholder="Ex.: Atendente"
              />
              <label className="flex items-center gap-2 text-sm text-chocolate-500">
                <input
                  type="checkbox"
                  checked={pessoaForm.ativoFuncionario}
                  onChange={(evento) =>
                    setPessoaForm((atual) => ({ ...atual, ativoFuncionario: evento.target.checked }))
                  }
                />
                Funcionário ativo
              </label>
            </>
          )}

          {pessoaForm.papel === 'ENTREGADOR' && (
            <label className="flex items-center gap-2 text-sm text-chocolate-500">
              <input
                type="checkbox"
                checked={pessoaForm.entregadorAtivo}
                onChange={(evento) =>
                  setPessoaForm((atual) => ({ ...atual, entregadorAtivo: evento.target.checked }))
                }
              />
              Entregador habilitado
            </label>
          )}

          <Botao type="button" variante="primario" onClick={atribuirPapel}>
            Salvar permissão
          </Botao>
        </div>
      </div>

      <div className="rounded-doce-lg bg-white p-4 shadow-doce">
        <h3 className="text-lg font-semibold text-chocolate-500">Usuários e papéis</h3>
        <div className="mt-4 space-y-3">
          {usuarios.length === 0 ? (
            <EstadoVazio titulo="Sem usuários" descricao="Ainda não há perfis cadastrados." />
          ) : (
            usuarios.map((usuario) => (
              <div key={usuario.id} className="rounded-doce border border-creme-300 bg-creme-50 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-chocolate-500">{usuario.nome_completo}</p>
                    <p className="text-xs text-marrom-400">{usuario.email}</p>
                    <p className="mt-1 text-xs text-marrom-400">
                      {usuario.papeis.length > 0 ? usuario.papeis.join(', ') : 'Sem papel'}
                    </p>
                    {usuario.cargo && <p className="text-xs text-marrom-400">Cargo: {usuario.cargo}</p>}
                    {usuario.papeis.includes('ENTREGADOR') && usuario.notaMediaEntregador !== null && (
                      <p className="text-xs text-marrom-400">
                        Nota do entregador: {Number(usuario.notaMediaEntregador).toFixed(1).replace('.', ',')} ({usuario.totalAvaliacoesEntregador})
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {usuario.papeis.map((papel) => (
                      <Botao
                        key={`${usuario.id}-${papel}`}
                        type="button"
                        tamanho="pequeno"
                        variante="perigo"
                        onClick={() => removerPapel(usuario.id, papel)}
                      >
                        {papel}
                      </Botao>
                    ))}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );

  const conteudo =
    tab === 'produtos'
      ? conteudoTabProdutos
      : tab === 'categorias'
        ? conteudoTabCategorias
        : conteudoTabPessoas;

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">Gerenciamento do sistema</h1>
      <p className="mt-2 text-marrom-400">
        Cadastre produtos, categorias e conceda permissões de equipe e entregadores.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        {(['produtos', 'categorias', 'pessoas'] as TabAdmin[]).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={[
              'rounded-full px-4 py-2 text-sm font-semibold transition',
              tab === item
                ? 'bg-chocolate-500 text-creme-100'
                : 'bg-white text-chocolate-500 hover:bg-creme-100',
            ].join(' ')}
          >
            {item === 'produtos' ? 'Produtos' : item === 'categorias' ? 'Categorias' : 'Pessoas'}
          </button>
        ))}
      </div>

      {(erro || mensagem) && (
        <div className="mt-5 space-y-2">
          {erro && <p className="rounded-doce bg-red-50 px-4 py-3 text-sm text-red-700">{erro}</p>}
          {mensagem && (
            <p className="rounded-doce bg-green-50 px-4 py-3 text-sm text-green-800">{mensagem}</p>
          )}
        </div>
      )}

      {carregandoCategorias || carregandoProdutos || carregandoUsuarios ? (
        <Carregando mensagem="Carregando gerenciamento..." />
      ) : (
        <div className="mt-6">{conteudo}</div>
      )}
    </div>
  );
}
