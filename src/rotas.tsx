import { lazy } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { LayoutPrincipal } from '@/layouts/LayoutPrincipal';
import { RotaProtegida } from '@/features/auth/RotaProtegida';
import Home from '@/pages/Home';

/**
 * Rotas.
 *
 * A Home entra no bundle inicial (é o LCP da maioria das visitas); todo o resto
 * é carregado sob demanda. Os painéis administrativo e do entregador são
 * chunks separados — quem só compra doce nunca baixa esse código.
 */
const Produtos = lazy(() => import('@/pages/Produtos'));
const DetalheProduto = lazy(() => import('@/pages/DetalheProduto'));
const Carrinho = lazy(() => import('@/pages/Carrinho'));
const Checkout = lazy(() => import('@/pages/Checkout'));
const PedidoConfirmado = lazy(() => import('@/pages/PedidoConfirmado'));

const Entrar = lazy(() => import('@/pages/Entrar'));
const Cadastro = lazy(() => import('@/pages/Cadastro'));
const RecuperarSenha = lazy(() => import('@/pages/RecuperarSenha'));
const RedefinirSenha = lazy(() => import('@/pages/RedefinirSenha'));
const AposLogin = lazy(() => import('@/pages/AposLogin'));
const CompletarCadastro = lazy(() => import('@/pages/CompletarCadastro'));

const MinhaConta = lazy(() => import('@/pages/minha-conta/MinhaConta'));
const MeusPedidos = lazy(() => import('@/pages/minha-conta/MeusPedidos'));
const DetalhePedido = lazy(() => import('@/pages/minha-conta/DetalhePedido'));
const MeusFavoritos = lazy(() => import('@/pages/minha-conta/MeusFavoritos'));
const MeusPontos = lazy(() => import('@/pages/minha-conta/MeusPontos'));
const MeusEnderecos = lazy(() => import('@/pages/minha-conta/MeusEnderecos'));
const MinhasAvaliacoes = lazy(() => import('@/pages/minha-conta/MinhasAvaliacoes'));

const PainelEntregador = lazy(() => import('@/pages/entregador/PainelEntregador'));
const DetalheEntrega = lazy(() => import('@/pages/entregador/DetalheEntrega'));

const PainelAdmin = lazy(() => import('@/pages/admin/PainelAdmin'));
const GerenciamentoSistema = lazy(() => import('@/pages/admin/GerenciamentoSistema'));
const AdminPedidos = lazy(() => import('@/pages/admin/AdminPedidos'));
const AdminProdutos = lazy(() => import('@/pages/admin/AdminProdutos'));
const AdminConfiguracoes = lazy(() => import('@/pages/admin/AdminConfiguracoes'));
const AdminAvaliacoes = lazy(() => import('@/pages/admin/AdminAvaliacoes'));
const AdminCupons = lazy(() => import('@/pages/admin/AdminCupons'));
const AdminEstoque = lazy(() => import('@/pages/admin/AdminEstoque'));
const AdminAgenda = lazy(() => import('@/pages/admin/AdminAgenda'));
const AdminAuditoria = lazy(() => import('@/pages/admin/AdminAuditoria'));

const Sobre = lazy(() => import('@/pages/Sobre'));
const Contato = lazy(() => import('@/pages/Contato'));
const PoliticaPrivacidade = lazy(() => import('@/pages/legal/PoliticaPrivacidade'));
const TermosDeUso = lazy(() => import('@/pages/legal/TermosDeUso'));
const NaoEncontrado = lazy(() => import('@/pages/NaoEncontrado'));

export const rotas = createBrowserRouter([
  {
    path: '/',
    element: <LayoutPrincipal />,
    children: [
      { index: true, element: <Home /> },
      { path: 'produtos', element: <Produtos /> },
      { path: 'produtos/:slug', element: <DetalheProduto /> },
      { path: 'carrinho', element: <Carrinho /> },
      { path: 'sobre', element: <Sobre /> },
      { path: 'contato', element: <Contato /> },

      { path: 'entrar', element: <Entrar /> },
      { path: 'cadastro', element: <Cadastro /> },
      { path: 'recuperar-senha', element: <RecuperarSenha /> },
      { path: 'redefinir-senha', element: <RedefinirSenha /> },
      { path: 'apos-login', element: <AposLogin /> },
      {
        path: 'completar-cadastro',
        element: (
          <RotaProtegida>
            <CompletarCadastro />
          </RotaProtegida>
        ),
      },

      { path: 'politica-de-privacidade', element: <PoliticaPrivacidade /> },
      { path: 'termos-de-uso', element: <TermosDeUso /> },

      // ---- Cliente autenticado ------------------------------------------
      {
        path: 'checkout',
        element: (
          <RotaProtegida exigeCadastroCompleto>
            <Checkout />
          </RotaProtegida>
        ),
      },
      {
        path: 'pedido/:id',
        element: (
          <RotaProtegida>
            <PedidoConfirmado />
          </RotaProtegida>
        ),
      },
      {
        path: 'minha-conta',
        element: (
          <RotaProtegida>
            <MinhaConta />
          </RotaProtegida>
        ),
      },
      {
        path: 'minha-conta/pedidos',
        element: (
          <RotaProtegida>
            <MeusPedidos />
          </RotaProtegida>
        ),
      },
      {
        path: 'minha-conta/pedidos/:id',
        element: (
          <RotaProtegida>
            <DetalhePedido />
          </RotaProtegida>
        ),
      },
      {
        path: 'minha-conta/favoritos',
        element: (
          <RotaProtegida>
            <MeusFavoritos />
          </RotaProtegida>
        ),
      },
      {
        path: 'minha-conta/pontos',
        element: (
          <RotaProtegida>
            <MeusPontos />
          </RotaProtegida>
        ),
      },
      {
        path: 'minha-conta/enderecos',
        element: (
          <RotaProtegida>
            <MeusEnderecos />
          </RotaProtegida>
        ),
      },
      {
        path: 'minha-conta/avaliacoes',
        element: (
          <RotaProtegida>
            <MinhasAvaliacoes />
          </RotaProtegida>
        ),
      },

      // ---- Entregador ----------------------------------------------------
      {
        path: 'entregador',
        element: (
          <RotaProtegida papeis={['ENTREGADOR']}>
            <PainelEntregador />
          </RotaProtegida>
        ),
      },
      {
        path: 'entregador/:pedidoId',
        element: (
          <RotaProtegida papeis={['ENTREGADOR']}>
            <DetalheEntrega />
          </RotaProtegida>
        ),
      },

      // ---- Administração --------------------------------------------------
      {
        path: 'admin',
        element: (
          <RotaProtegida papeis={['ADMIN', 'FUNCIONARIO']}>
            <PainelAdmin />
          </RotaProtegida>
        ),
      },
      {
        path: 'admin/gerenciamento',
        element: (
          <RotaProtegida papeis={['ADMIN']}>
            <GerenciamentoSistema />
          </RotaProtegida>
        ),
      },
      {
        path: 'admin/pedidos',
        element: (
          <RotaProtegida papeis={['ADMIN', 'FUNCIONARIO']}>
            <AdminPedidos />
          </RotaProtegida>
        ),
      },
      {
        path: 'admin/produtos',
        element: (
          <RotaProtegida papeis={['ADMIN', 'FUNCIONARIO']}>
            <AdminProdutos />
          </RotaProtegida>
        ),
      },
      {
        path: 'admin/configuracoes',
        element: (
          <RotaProtegida papeis={['ADMIN']}>
            <AdminConfiguracoes />
          </RotaProtegida>
        ),
      },
      {
        path: 'admin/avaliacoes',
        element: (
          <RotaProtegida papeis={['ADMIN', 'FUNCIONARIO']}>
            <AdminAvaliacoes />
          </RotaProtegida>
        ),
      },
      {
        path: 'admin/cupons',
        element: (
          <RotaProtegida papeis={['ADMIN']}>
            <AdminCupons />
          </RotaProtegida>
        ),
      },
      {
        path: 'admin/estoque',
        element: (
          <RotaProtegida papeis={['ADMIN']}>
            <AdminEstoque />
          </RotaProtegida>
        ),
      },
      {
        path: 'admin/agenda',
        element: (
          <RotaProtegida papeis={['ADMIN', 'FUNCIONARIO']}>
            <AdminAgenda />
          </RotaProtegida>
        ),
      },
      {
        path: 'admin/auditoria',
        element: (
          <RotaProtegida papeis={['ADMIN']}>
            <AdminAuditoria />
          </RotaProtegida>
        ),
      },

      { path: '*', element: <NaoEncontrado /> },
    ],
  },
]);
