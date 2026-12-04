import type { ReactNode } from 'react';

// Duvidas de acesso, mostradas no login.
export type PerguntaAcesso = { id: string; pergunta: string; resposta: ReactNode };

export const PERGUNTAS_ACESSO: PerguntaAcesso[] = [
  {
    id: 'senha',
    pergunta: 'Esqueci minha senha. O que faço?',
    resposta: (
      <p>A troca de senha ainda não é feita pelo portal. Fale com a equipe Magalu que acompanha o seu posto para redefinir o acesso.</p>
    )
  },
  {
    id: 'invalido',
    pergunta: 'Aparece "Usuário ou senha inválidos".',
    resposta: (
      <ul>
        <li>A chave de acesso sempre fica em letras maiúsculas. Confira se é a mesma do cadastro.</li>
        <li>Se aparecer o aviso <b>Caps Lock está ativado</b>, desligue o Caps Lock antes de digitar a senha.</li>
        <li>Use o ícone de olho para ver a senha que você digitou.</li>
      </ul>
    )
  },
  {
    id: 'cadastro',
    pergunta: 'Como crio o acesso do meu posto?',
    resposta: (
      <>
        <p>Clique em <b>Criar acesso</b>. O cadastro tem duas etapas:</p>
        <ol>
          <li><b>Unidade:</b> CNPJ (a razão social é preenchida sozinha), responsável, e-mail, telefone e se o posto é <b>Interno</b> ou <b>Externo</b>.</li>
          <li><b>Acesso:</b> escolha a chave de acesso e a senha e clique em <b>Finalizar cadastro</b>.</li>
        </ol>
        <p>Depois da mensagem de sucesso, o login já funciona.</p>
      </>
    )
  },
  {
    id: 'sessao',
    pergunta: 'Por que preciso entrar de novo toda vez?',
    resposta: (
      <p>Por segurança, a sessão termina quando o navegador é fechado. Ao entrar de novo, o portal volta para a tela que você estava tentando abrir.</p>
    )
  }
];
