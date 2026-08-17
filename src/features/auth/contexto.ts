import { createContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { PapelUsuario, Perfil } from '@/types/banco';

export interface DadosCadastro {
  nomeCompleto: string;
  cpf: string;
  telefone: string;
  email: string;
  senha: string;
  dataNascimento?: string;
  aceitouTermos: boolean;
}

export interface EstadoAuth {
  usuario: User | null;
  sessao: Session | null;
  perfil: Perfil | null;
  papeis: PapelUsuario[];
  carregando: boolean;

  /** CPF e telefone preenchidos. Falso logo após um login social. */
  cadastroCompleto: boolean;

  ehAdmin: boolean;
  ehEquipe: boolean;
  ehEntregador: boolean;

  cadastrar: (dados: DadosCadastro) => Promise<{ precisaConfirmarEmail: boolean }>;
  entrar: (email: string, senha: string) => Promise<void>;
  entrarComGoogle: (destino?: string) => Promise<void>;
  completarCadastro: (dados: {
    cpf: string;
    telefone: string;
    nomeCompleto?: string;
    dataNascimento?: string;
  }) => Promise<void>;
  sair: () => Promise<void>;
  recuperarSenha: (email: string) => Promise<void>;
  alterarSenha: (novaSenha: string) => Promise<void>;
  recarregarPerfil: () => Promise<void>;
}


export const AuthContext = createContext<EstadoAuth | null>(null);
