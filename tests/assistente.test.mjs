import assert from 'node:assert/strict';
import Module from 'node:module';
import path from 'node:path';
import { test } from 'node:test';
import { build } from 'esbuild';

const { outputFiles } = await build({ entryPoints: ['src/lib/assistente.tsx'], bundle: true, platform: 'node', format: 'cjs', write: false, jsx: 'automatic' });
const filename = path.resolve('tests/assistente.test.cjs');
const m = new Module(filename);
m.filename = filename;
m.paths = Module._nodeModulePaths(path.resolve('.'));
m._compile(outputFiles[0].text, filename);
const { responder, sugestoesDaTela, BASE } = m.exports;

const deveAchar = (pergunta, trecho) => {
  const r = responder(pergunta);
  const achadas = r.tipo === 'achou' ? [r.entrada] : r.tipo === 'talvez' ? r.opcoes : [];
  assert.ok(achadas.some((e) => e.pergunta.includes(trecho) || e.id === trecho),
    `"${pergunta}" -> ${r.tipo}: ${achadas.map((e) => e.pergunta).join(' | ') || '(nada)'} (esperava "${trecho}")`);
  return r;
};

test('responde as dúvidas mais comuns do jeito que o posto escreve', () => {
  deveAchar('como envio a nota fiscal?', 'Como envio a nota fiscal');
  deveAchar('como mando a NF', 'Como envio a nota fiscal');
  deveAchar('esqueci minha senha', 'Esqueci minha senha');
  deveAchar('onde baixo a planilha modelo', 'Onde baixo a planilha modelo');
  deveAchar('produto sem serial', 'O produto não tem serial');
  deveAchar('o botao finalizar lote nao aparece', 'Finalizar lote" não aparece');
  deveAchar('enviei o lote e nao foi pra analise', 'Enviei o lote');
  deveAchar('como respondo a proposta do AT', 'O AT mandou uma proposta');
  deveAchar('quando vou receber o dinheiro', 'quando-pago');
  deveAchar('como imprimir o romaneio', 'Para que serve o romaneio');
  deveAchar('o que é retificado', 'Retificado');
  deveAchar('foto obrigatoria', 'Quando a foto é obrigatória');
  deveAchar('quero baixar relatorio em excel', 'relatorio-envios');
  deveAchar('cade os videos', 'trilha');
  deveAchar('diferença nota produto e servico', 'Produto e de Serviço');
  deveAchar('qual unidade eu escolho', 'email-unidade');
  deveAchar('o que é avaria estetica', 'defeito-x-avaria');
  deveAchar('nao acho meu lote', 'lote-sumiu');
  deveAchar('higienização entra em qual nota', 'custos-opcionais');
  deveAchar('Catálogo de peças indisponível agora', 'catalogo-indisponivel');
  deveAchar('Este orçamento já está em análise e não pode mais ser editado.', 'edicao-bloqueada');
});

test('pergunta completa responde direto; palavra solta oferece opções', () => {
  assert.equal(deveAchar('como envio a nota fiscal?', 'Como envio a nota fiscal').tipo, 'achou');
  assert.equal(deveAchar('como mando a NF?', 'Como envio a nota fiscal').tipo, 'achou');
  assert.equal(deveAchar('quando posso enviar a nota', 'Quando posso enviar a nota fiscal').tipo, 'achou');
  assert.equal(deveAchar('esqueci minha senha', 'Esqueci minha senha').tipo, 'achou');
  assert.equal(responder('serial').tipo, 'talvez');
});

test('reconhece a mensagem de erro colada', () => {
  assert.equal(deveAchar('Código 7891234567890 não encontrado no cadastro de produtos.', 'Código não encontrado').tipo, 'achou');
  assert.equal(deveAchar('O valor da nota não pode passar do saldo do tipo escolhido', 'nota-maior-saldo').tipo, 'achou');
  assert.equal(deveAchar('Coluna(s) não encontrada(s): Nota fiscal. Baixe o modelo', 'Coluna(s) não encontrada(s)').tipo, 'achou');
  assert.equal(deveAchar('As fotos sao grandes demais para enviar juntas', 'fotos-grandes').tipo, 'achou');
  deveAchar('Usuário ou senha inválidos', 'Usuário ou senha inválidos');
  deveAchar('Serial repetido', 'Serial repetido');
  deveAchar('Avaria estética "S" não é aceita: use SIM ou NAO.', 'planilha-avaria-sim-nao');
});

test('conversa e fora do assunto', () => {
  assert.equal(responder('oi').tipo, 'conversa');
  assert.equal(responder('Bom dia!').tipo, 'conversa');
  assert.equal(responder('obrigado').tipo, 'conversa');
  assert.equal(responder('quero falar com um atendente').tipo, 'conversa');
  assert.equal(responder('qual a cotação do dólar hoje').tipo, 'nada');
  assert.equal(responder('   ').tipo, 'nada');
});

test('sugestões de cada tela existem na base e ids são únicos', () => {
  for (const tela of ['/importar-orcamento', '/novo-orcamento', '/lancar-orcamentos', '/meus-envios', '/romaneio', '/pagamentos', '/trilha', '/outra']) {
    assert.equal(sugestoesDaTela(tela).length, 3, tela);
  }
  assert.equal(new Set(BASE.map((e) => e.id)).size, BASE.length);
  assert.ok(BASE.length >= 70, `base com ${BASE.length} respostas`);
});
