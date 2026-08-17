import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Botao } from '@/components/ui/Botao';
import { Icone } from '@/components/Icone';
import { Campo } from '@/components/ui/Campo';
import { Logo } from '@/components/marca/Logo';
import { BotaoGoogle, SeparadorOu } from '@/components/BotaoGoogle';
import { useAuth } from '@/features/auth/useAuth';
import { useSeo } from '@/hooks/useSeo';
import { mensagemDeErro } from '@/lib/supabase';
import { cpfValido, mascararCpf, mascararTelefone, telefoneValido } from '@/utils/documentos';

interface Erros {
  nomeCompleto?: string;
  cpf?: string;
  telefone?: string;
  email?: string;
  senha?: string;
  confirmarSenha?: string;
  termos?: string;
}

export default function Cadastro() {
  const { cadastrar } = useAuth();
  const navegar = useNavigate();

  const [form, setForm] = useState({
    nomeCompleto: '',
    cpf: '',
    telefone: '',
    email: '',
    dataNascimento: '',
    senha: '',
    confirmarSenha: '',
  });
  const [aceitouTermos, setAceitouTermos] = useState(false);
  const [erros, setErros] = useState<Erros>({});
  const [erroGeral, setErroGeral] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [sucesso, setSucesso] = useState(false);

  useSeo({ titulo: 'Criar conta — Vi amor doces', naoIndexar: true });

  function alterar(campo: keyof typeof form, valor: string) {
    setForm((f) => ({ ...f, [campo]: valor }));
    // Limpa o erro do campo assim que a pessoa começa a corrigir.
    setErros((e) => ({ ...e, [campo]: undefined }));
  }

  function validar(): boolean {
    const novos: Erros = {};

    if (form.nomeCompleto.trim().split(/\s+/).length < 2) {
      novos.nomeCompleto = 'Informe seu nome e sobrenome.';
    }
    if (!cpfValido(form.cpf)) {
      novos.cpf = 'CPF inválido. Confira os números.';
    }
    if (!telefoneValido(form.telefone)) {
      novos.telefone = 'Telefone inválido. Use DDD + número.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      novos.email = 'E-mail inválido.';
    }
    if (form.senha.length < 8) {
      novos.senha = 'A senha precisa ter ao menos 8 caracteres.';
    }
    if (form.senha !== form.confirmarSenha) {
      novos.confirmarSenha = 'As senhas não conferem.';
    }
    if (!aceitouTermos) {
      novos.termos = 'É necessário aceitar para criar a conta.';
    }

    setErros(novos);
    return Object.keys(novos).length === 0;
  }

  async function aoEnviar(e: React.FormEvent) {
    e.preventDefault();
    setErroGeral('');

    if (!validar()) return;

    setEnviando(true);
    try {
      const { precisaConfirmarEmail } = await cadastrar({
        nomeCompleto: form.nomeCompleto,
        cpf: form.cpf,
        telefone: form.telefone,
        email: form.email,
        senha: form.senha,
        dataNascimento: form.dataNascimento || undefined,
        aceitouTermos,
      });

      if (precisaConfirmarEmail) {
        setSucesso(true);
      } else {
        navegar('/minha-conta');
      }
    } catch (erro) {
      setErroGeral(mensagemDeErro(erro));
    } finally {
      setEnviando(false);
    }
  }

  if (sucesso) {
    return (
      <div className="mx-auto max-w-md px-5 py-16 text-center sm:px-8">
        <Icone nome="envelope" className="mx-auto size-16 text-rosa-500" traco={1.3} />
        <h1 className="fonte-script mt-4 text-4xl text-chocolate-500">Quase lá!</h1>
        <p className="mt-3 text-marrom-400">
          Enviamos um e-mail de confirmação para <strong>{form.email}</strong>. Clique no link
          da mensagem para ativar sua conta e já começar a adoçar seus momentos. ❤️
        </p>
        <Link
          to="/entrar"
          className="mt-6 inline-flex min-h-11 items-center rounded-full bg-rosa-500 px-6 font-semibold text-white"
        >
          Ir para o login
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-5 py-10 sm:px-8">
      <div className="mb-8 text-center">
        <Logo tamanho="medio" comLink={false} className="justify-center" />
        <h1 className="fonte-script mt-4 text-4xl text-chocolate-500">Criar conta</h1>
        <p className="mt-1 text-sm text-marrom-400">
          É rapidinho — e já garante seus pontos de boas-vindas.
        </p>
      </div>

      <div className="mb-5 space-y-4">
        <BotaoGoogle rotulo="Cadastrar com Google" />
        <SeparadorOu />
      </div>

      <form onSubmit={aoEnviar} noValidate className="space-y-4">
        {erroGeral && (
          <p
            role="alert"
            className="rounded-doce bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
          >
            {erroGeral}
          </p>
        )}

        <Campo
          rotulo="Nome completo"
          obrigatorio
          value={form.nomeCompleto}
          onChange={(e) => alterar('nomeCompleto', e.target.value)}
          erro={erros.nomeCompleto}
          autoComplete="name"
          placeholder="Maria da Silva"
        />

        <Campo
          rotulo="CPF"
          obrigatorio
          inputMode="numeric"
          value={form.cpf}
          onChange={(e) => alterar('cpf', mascararCpf(e.target.value))}
          erro={erros.cpf}
          ajuda="Usamos apenas para identificar seu pedido com segurança."
          placeholder="000.000.000-00"
          autoComplete="off"
        />

        <Campo
          rotulo="Telefone / Celular"
          obrigatorio
          type="tel"
          inputMode="numeric"
          value={form.telefone}
          onChange={(e) => alterar('telefone', mascararTelefone(e.target.value))}
          erro={erros.telefone}
          ajuda="É por aqui que a gente avisa sobre o seu pedido."
          placeholder="(21) 99999-9999"
          autoComplete="tel"
        />

        <Campo
          rotulo="E-mail"
          obrigatorio
          type="email"
          value={form.email}
          onChange={(e) => alterar('email', e.target.value)}
          erro={erros.email}
          autoComplete="email"
          placeholder="voce@email.com"
        />

        <Campo
          rotulo="Data de nascimento"
          type="date"
          value={form.dataNascimento}
          onChange={(e) => alterar('dataNascimento', e.target.value)}
          ajuda="Opcional — é para te dar um mimo no seu aniversário. 🎂"
          max={new Date().toISOString().slice(0, 10)}
        />

        <Campo
          rotulo="Senha"
          obrigatorio
          type="password"
          value={form.senha}
          onChange={(e) => alterar('senha', e.target.value)}
          erro={erros.senha}
          ajuda="Mínimo de 8 caracteres."
          autoComplete="new-password"
        />

        <Campo
          rotulo="Confirmar senha"
          obrigatorio
          type="password"
          value={form.confirmarSenha}
          onChange={(e) => alterar('confirmarSenha', e.target.value)}
          erro={erros.confirmarSenha}
          autoComplete="new-password"
        />

        {/* Consentimento LGPD */}
        <div>
          <label className="flex cursor-pointer items-start gap-3 text-sm text-chocolate-500">
            <input
              type="checkbox"
              checked={aceitouTermos}
              onChange={(e) => {
                setAceitouTermos(e.target.checked);
                setErros((x) => ({ ...x, termos: undefined }));
              }}
              className="mt-0.5 size-5 shrink-0 rounded border-2 border-creme-300 accent-rosa-500"
              aria-describedby={erros.termos ? 'erro-termos' : undefined}
            />
            <span>
              Li e aceito os{' '}
              <Link to="/termos-de-uso" className="font-medium text-rosa-500 underline">
                termos de uso
              </Link>{' '}
              e a{' '}
              <Link
                to="/politica-de-privacidade"
                className="font-medium text-rosa-500 underline"
              >
                política de privacidade
              </Link>
              , e autorizo o uso dos meus dados para processar meus pedidos.
            </span>
          </label>

          {erros.termos && (
            <p id="erro-termos" role="alert" className="mt-1.5 text-xs font-medium text-red-600">
              {erros.termos}
            </p>
          )}
        </div>

        <Botao type="submit" larguraTotal tamanho="grande" carregando={enviando}>
          Criar minha conta
        </Botao>

        <p className="text-center text-sm text-marrom-400">
          Já tem conta?{' '}
          <Link to="/entrar" className="font-semibold text-rosa-500 hover:underline">
            Entrar
          </Link>
        </p>
      </form>
    </div>
  );
}
