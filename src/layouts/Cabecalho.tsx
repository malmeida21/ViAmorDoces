import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Logo } from '@/components/marca/Logo';
import { BotaoLink } from '@/components/ui/Botao';
import { useAuth } from '@/features/auth/useAuth';
import { useCarrinho } from '@/features/carrinho/useCarrinho';
import { useConfiguracoes } from '@/hooks/useConfiguracoes';
import { linkWhatsApp, MENSAGENS } from '@/utils/whatsapp';
import { nomeCurto } from '@/utils/formato';
import { Notificacoes } from '@/components/Notificacoes';

const LINKS = [
  { para: '/', rotulo: 'Início' },
  { para: '/produtos', rotulo: 'Produtos' },
  { para: '/sobre', rotulo: 'Sobre' },
  { para: '/contato', rotulo: 'Contato' },
];

export function Cabecalho() {
  const [menuAberto, setMenuAberto] = useState(false);
  const { usuario, perfil, ehEquipe, ehEntregador, sair } = useAuth();
  const totalItens = useCarrinho((e) => e.totalItens());
  const { data: config } = useConfiguracoes();
  const navegar = useNavigate();

  // Trava o scroll do fundo enquanto o menu mobile está aberto.
  useEffect(() => {
    document.body.style.overflow = menuAberto ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuAberto]);

  // Fecha o menu com Esc.
  useEffect(() => {
    if (!menuAberto) return;
    const aoTeclar = (e: KeyboardEvent) => e.key === 'Escape' && setMenuAberto(false);
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [menuAberto]);

  async function aoSair() {
    await sair();
    setMenuAberto(false);
    navegar('/');
  }

  return (
    <header className="sticky top-0 z-40 overflow-visible border-b border-creme-200 bg-creme-100/95 backdrop-blur-sm">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="relative flex h-[88px] items-center justify-center sm:h-[96px]">
          <div className="absolute left-[24px] top-[-4px] z-50 sm:left-[28px] sm:top-[-5px] lg:left-[34px] lg:top-[-6px]">
            <Logo tamanho="medio" />
          </div>

          <nav
            aria-label="Principal"
            className="hidden items-center gap-7 lg:flex lg:pl-[210px] lg:pr-[220px]"
          >
            {LINKS.map((link) => (
              <NavLink
                key={link.para}
                to={link.para}
                end={link.para === '/'}
                className={({ isActive }) =>
                  [
                    'rounded py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'text-rosa-500'
                      : 'text-chocolate-500 hover:text-rosa-500',
                  ].join(' ')
                }
              >
                {link.rotulo}
              </NavLink>
            ))}
          </nav>

          <div className="absolute right-0 top-1/2 flex -translate-y-1/2 items-center gap-2 sm:gap-3">
            {usuario && <Notificacoes />}
            {/* Carrinho */}
            <Link
              to="/carrinho"
              className="relative inline-flex size-11 items-center justify-center rounded-full text-chocolate-500 transition hover:bg-creme-200"
              aria-label={
                totalItens > 0
                  ? `Carrinho com ${totalItens} ${totalItens === 1 ? 'item' : 'itens'}`
                  : 'Carrinho vazio'
              }
            >
              <svg viewBox="0 0 24 24" fill="none" className="size-6" aria-hidden="true">
                <path
                  d="M3 4h2l2.4 12.1a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.6L21 8H6"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="10" cy="20" r="1.4" fill="currentColor" />
                <circle cx="17" cy="20" r="1.4" fill="currentColor" />
              </svg>

              {totalItens > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-rosa-500 px-1.5 text-xs font-bold text-white">
                  {totalItens > 99 ? '99+' : totalItens}
                </span>
              )}
            </Link>

            {/* Conta — desktop */}
            <div className="hidden lg:block">
              {usuario ? (
                <div className="flex items-center gap-2">
                  <Link
                    to="/minha-conta"
                    className="rounded-full px-3 py-2 text-sm font-medium text-chocolate-500 transition hover:bg-creme-200"
                  >
                    Olá, {nomeCurto(perfil?.nome_completo ?? 'cliente')}
                  </Link>
                  {ehEquipe && (
                    <Link
                      to="/admin"
                      className="rounded-full bg-chocolate-500 px-3 py-2 text-sm font-medium text-creme-100 transition hover:bg-chocolate-600"
                    >
                      Painel
                    </Link>
                  )}
                  {ehEntregador && (
                    <Link
                      to="/entregador"
                      className="rounded-full bg-marrom-500 px-3 py-2 text-sm font-medium text-creme-100 transition hover:bg-marrom-600"
                    >
                      Entregas
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={aoSair}
                    className="rounded-full px-3 py-2 text-sm text-marrom-400 transition hover:text-rosa-500"
                  >
                    Sair
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    to="/entrar"
                    className="rounded-full px-3 py-2 text-sm font-medium text-chocolate-500 transition hover:bg-creme-200"
                  >
                    Entrar
                  </Link>
                  {config?.whatsapp && (
                    <BotaoLink
                      para={linkWhatsApp(config.whatsapp, MENSAGENS.encomenda)}
                      externo
                      tamanho="pequeno"
                    >
                      Fazer pedido
                    </BotaoLink>
                  )}
                </div>
              )}
            </div>

            {/* Botão do menu mobile */}
            <button
              type="button"
              onClick={() => setMenuAberto((a) => !a)}
              className="inline-flex size-11 items-center justify-center rounded-full text-chocolate-500 transition hover:bg-creme-200 lg:hidden"
              aria-expanded={menuAberto}
              aria-controls="menu-mobile"
              aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
            >
              <svg viewBox="0 0 24 24" fill="none" className="size-6" aria-hidden="true">
                {menuAberto ? (
                  <path
                    d="M6 6l12 12M18 6L6 18"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                ) : (
                  <path
                    d="M4 7h16M4 12h16M4 17h16"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                )}
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Menu mobile */}
      {menuAberto && (
        <div
          id="menu-mobile"
          className="border-t border-creme-200 bg-creme-100 lg:hidden"
        >
          <nav aria-label="Menu" className="mx-auto max-w-6xl px-4 py-4">
            <ul className="space-y-1">
              {LINKS.map((link) => (
                <li key={link.para}>
                  <NavLink
                    to={link.para}
                    end={link.para === '/'}
                    onClick={() => setMenuAberto(false)}
                    className={({ isActive }) =>
                      [
                        'block rounded-doce px-4 py-3 font-medium transition',
                        isActive
                          ? 'bg-rosa-100 text-rosa-500'
                          : 'text-chocolate-500 hover:bg-creme-200',
                      ].join(' ')
                    }
                  >
                    {link.rotulo}
                  </NavLink>
                </li>
              ))}
            </ul>

            <hr className="my-4 border-creme-300" />

            {usuario ? (
              <ul className="space-y-1">
                <li>
                  <Link
                    to="/minha-conta"
                    onClick={() => setMenuAberto(false)}
                    className="block rounded-doce px-4 py-3 font-medium text-chocolate-500 hover:bg-creme-200"
                  >
                    Minha conta
                  </Link>
                </li>
                <li>
                  <Link
                    to="/minha-conta/pedidos"
                    onClick={() => setMenuAberto(false)}
                    className="block rounded-doce px-4 py-3 font-medium text-chocolate-500 hover:bg-creme-200"
                  >
                    Meus pedidos
                  </Link>
                </li>
                {ehEquipe && (
                  <li>
                    <Link
                      to="/admin"
                      onClick={() => setMenuAberto(false)}
                      className="block rounded-doce px-4 py-3 font-medium text-chocolate-500 hover:bg-creme-200"
                    >
                      Painel administrativo
                    </Link>
                  </li>
                )}
                {ehEntregador && (
                  <li>
                    <Link
                      to="/entregador"
                      onClick={() => setMenuAberto(false)}
                      className="block rounded-doce px-4 py-3 font-medium text-chocolate-500 hover:bg-creme-200"
                    >
                      Minhas entregas
                    </Link>
                  </li>
                )}
                <li>
                  <button
                    type="button"
                    onClick={aoSair}
                    className="block w-full rounded-doce px-4 py-3 text-left font-medium text-marrom-400 hover:bg-creme-200"
                  >
                    Sair
                  </button>
                </li>
              </ul>
            ) : (
              <div className="space-y-3 px-1">
                <BotaoLink para="/entrar" variante="contorno" larguraTotal>
                  Entrar
                </BotaoLink>
                <BotaoLink para="/cadastro" larguraTotal>
                  Criar conta
                </BotaoLink>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
