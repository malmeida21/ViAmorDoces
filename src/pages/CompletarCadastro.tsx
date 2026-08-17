import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Botao } from '@/components/ui/Botao';
import { Campo } from '@/components/ui/Campo';
import { Logo } from '@/components/marca/Logo';
import { useAuth } from '@/features/auth/useAuth';
import { useSeo } from '@/hooks/useSeo';
import { mensagemDeErro } from '@/lib/supabase';
import { cpfValido, mascararCpf, mascararTelefone, telefoneValido } from '@/utils/documentos';

/**
 * Completar cadastro.
 *
 * Quem entra pelo Google chega sem CPF nem telefone — o Google simplesmente não
 * fornece esses dados. Como eles são obrigatórios para faturar e entregar, o
 * cliente passa por aqui antes do primeiro pedido. O banco recusa qualquer
 * pedido de perfil incompleto, então esta tela é o caminho, não a barreira.
 */
export default function CompletarCadastro() {
  const { perfil, completarCadastro, cadastroCompleto } = useAuth();
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const destino = params.get('destino') ?? '/minha-conta';

  const [cpf, setCpf] = useState('');
  const [telefone, setTelefone] = useState(
    perfil?.telefone ? mascararTelefone(perfil.telefone) : '',
  );
  const [nome, setNome] = useState(perfil?.nome_completo ?? '');
  const [nascimento, setNascimento] = useState(perfil?.data_nascimento ?? '');
  const [erros, setErros] = useState<{ cpf?: string; telefone?: string; nome?: string }>({});
  const [erroGeral, setErroGeral] = useState('');
  const [enviando, setEnviando] = useState(false);

  useSeo({ titulo: 'Completar cadastro — Vi amor doces', naoIndexar: true });

  // Já completou (por outra aba, por exemplo): não faz sentido ficar aqui.
  if (cadastroCompleto) {
    navegar(destino, { replace: true });
    return null;
  }

  async function aoEnviar(e: React.FormEvent) {
    e.preventDefault();
    setErroGeral('');

    const novos: typeof erros = {};
    if (!perfil?.cpf && !cpfValido(cpf)) novos.cpf = 'CPF inválido. Confira os números.';
    if (!telefoneValido(telefone)) novos.telefone = 'Telefone inválido. Use DDD + número.';
    if (nome.trim().split(/\s+/).length < 2) novos.nome = 'Informe seu nome e sobrenome.';

    setErros(novos);
    if (Object.keys(novos).length > 0) return;

    setEnviando(true);
    try {
      await completarCadastro({
        cpf: perfil?.cpf ?? cpf,
        telefone,
        nomeCompleto: nome,
        dataNascimento: nascimento || undefined,
      });
      navegar(destino, { replace: true });
    } catch (e) {
      setErroGeral(mensagemDeErro(e));
      setEnviando(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-5 py-10 sm:px-8">
      <div className="mb-8 text-center">
        <Logo tamanho="medio" comLink={false} className="justify-center" />
        <h1 className="fonte-script mt-4 text-4xl text-chocolate-500">Falta pouquinho!</h1>
        <p className="mt-2 text-sm text-marrom-400">
          Precisamos só de mais dois dados para conseguir preparar e entregar seus pedidos.
        </p>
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
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          erro={erros.nome}
          autoComplete="name"
        />

        {!perfil?.cpf && (
          <Campo
            rotulo="CPF"
            obrigatorio
            inputMode="numeric"
            value={cpf}
            onChange={(e) => setCpf(mascararCpf(e.target.value))}
            erro={erros.cpf}
            ajuda="Usamos apenas para identificar seu pedido com segurança."
            placeholder="000.000.000-00"
          />
        )}

        <Campo
          rotulo="Telefone / Celular"
          obrigatorio
          type="tel"
          inputMode="numeric"
          value={telefone}
          onChange={(e) => setTelefone(mascararTelefone(e.target.value))}
          erro={erros.telefone}
          ajuda="É por aqui que a gente avisa sobre o seu pedido."
          placeholder="(21) 99999-9999"
          autoComplete="tel"
        />

        <Campo
          rotulo="Data de nascimento"
          type="date"
          value={nascimento}
          onChange={(e) => setNascimento(e.target.value)}
          ajuda="Opcional — é para te dar um mimo no seu aniversário."
          max={new Date().toISOString().slice(0, 10)}
        />

        <Botao type="submit" larguraTotal tamanho="grande" carregando={enviando}>
          Salvar e continuar
        </Botao>
      </form>
    </div>
  );
}
