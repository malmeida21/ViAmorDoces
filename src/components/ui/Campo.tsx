import { forwardRef, useId } from 'react';

interface CampoProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id'> {
  rotulo: string;
  erro?: string;
  ajuda?: string;
  obrigatorio?: boolean;
}

/**
 * Campo de formulário acessível: rótulo sempre associado, erro anunciado por
 * `aria-describedby` e `aria-invalid`, e o asterisco de obrigatório com texto
 * alternativo para quem usa leitor de tela.
 */
export const Campo = forwardRef<HTMLInputElement, CampoProps>(function Campo(
  { rotulo, erro, ajuda, obrigatorio, className = '', ...resto },
  ref,
) {
  const id = useId();
  const idErro = `${id}-erro`;
  const idAjuda = `${id}-ajuda`;

  const descritores = [erro ? idErro : null, ajuda ? idAjuda : null].filter(Boolean).join(' ');

  return (
    <div className="w-full">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-chocolate-500">
        {rotulo}
        {obrigatorio && (
          <span className="ml-0.5 text-rosa-500">
            *<span className="sr-only"> (obrigatório)</span>
          </span>
        )}
      </label>

      <input
        ref={ref}
        id={id}
        required={obrigatorio}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descritores || undefined}
        className={[
          'w-full rounded-doce border-2 bg-white px-4 py-2.5 text-chocolate-500',
          'placeholder:text-marrom-300 transition-colors',
          'focus:border-rosa-500 focus:outline-none',
          erro ? 'border-red-400' : 'border-creme-300 hover:border-rosa-200',
          className,
        ].join(' ')}
        {...resto}
      />

      {ajuda && !erro && (
        <p id={idAjuda} className="mt-1.5 text-xs text-marrom-400">
          {ajuda}
        </p>
      )}

      {erro && (
        <p id={idErro} role="alert" className="mt-1.5 text-xs font-medium text-red-600">
          {erro}
        </p>
      )}
    </div>
  );
});

interface AreaTextoProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> {
  rotulo: string;
  erro?: string;
  ajuda?: string;
  obrigatorio?: boolean;
}

export const AreaTexto = forwardRef<HTMLTextAreaElement, AreaTextoProps>(function AreaTexto(
  { rotulo, erro, ajuda, obrigatorio, className = '', ...resto },
  ref,
) {
  const id = useId();
  const idErro = `${id}-erro`;
  const idAjuda = `${id}-ajuda`;
  const descritores = [erro ? idErro : null, ajuda ? idAjuda : null].filter(Boolean).join(' ');

  return (
    <div className="w-full">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-chocolate-500">
        {rotulo}
        {obrigatorio && (
          <span className="ml-0.5 text-rosa-500">
            *<span className="sr-only"> (obrigatório)</span>
          </span>
        )}
      </label>

      <textarea
        ref={ref}
        id={id}
        required={obrigatorio}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descritores || undefined}
        className={[
          'w-full rounded-doce border-2 bg-white px-4 py-2.5 text-chocolate-500',
          'placeholder:text-marrom-300 transition-colors',
          'focus:border-rosa-500 focus:outline-none',
          erro ? 'border-red-400' : 'border-creme-300 hover:border-rosa-200',
          className,
        ].join(' ')}
        {...resto}
      />

      {ajuda && !erro && (
        <p id={idAjuda} className="mt-1.5 text-xs text-marrom-400">
          {ajuda}
        </p>
      )}
      {erro && (
        <p id={idErro} role="alert" className="mt-1.5 text-xs font-medium text-red-600">
          {erro}
        </p>
      )}
    </div>
  );
});

interface SelecaoProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  rotulo: string;
  erro?: string;
  obrigatorio?: boolean;
  children: React.ReactNode;
}

export const Selecao = forwardRef<HTMLSelectElement, SelecaoProps>(function Selecao(
  { rotulo, erro, obrigatorio, className = '', children, ...resto },
  ref,
) {
  const id = useId();
  const idErro = `${id}-erro`;

  return (
    <div className="w-full">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-chocolate-500">
        {rotulo}
        {obrigatorio && (
          <span className="ml-0.5 text-rosa-500">
            *<span className="sr-only"> (obrigatório)</span>
          </span>
        )}
      </label>

      <select
        ref={ref}
        id={id}
        required={obrigatorio}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? idErro : undefined}
        className={[
          'w-full rounded-doce border-2 bg-white px-4 py-2.5 text-chocolate-500',
          'transition-colors focus:border-rosa-500 focus:outline-none',
          erro ? 'border-red-400' : 'border-creme-300 hover:border-rosa-200',
          className,
        ].join(' ')}
        {...resto}
      >
        {children}
      </select>

      {erro && (
        <p id={idErro} role="alert" className="mt-1.5 text-xs font-medium text-red-600">
          {erro}
        </p>
      )}
    </div>
  );
});
