import assert from 'node:assert/strict';
import Module from 'node:module';
import path from 'node:path';
import { test } from 'node:test';
import { build } from 'esbuild';

const { outputFiles } = await build({ entryPoints: ['src/lib/assistenteDados.tsx'], bundle: true, platform: 'node', format: 'cjs', write: false, jsx: 'automatic', external: ['react', 'react-dom', 'react-router-dom', 'axios'] });
const filename = path.resolve('tests/assistente-dados.test.cjs');
const m = new Module(filename);
m.filename = filename;
m.paths = Module._nodeModulePaths(path.resolve('.'));
m._compile(outputFiles[0].text, filename);
const { intencaoDados, montarLotes, responderComDados } = m.exports;
const req = Module.createRequire(filename);
const { renderToStaticMarkup } = req('react-dom/server');
const { createElement } = req('react');
const { MemoryRouter } = req('react-router-dom');

const texto = (no) => renderToStaticMarkup(createElement(MemoryRouter, null, no)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const DADOS = {
  envios: [
    { protocolo: 'P812-0001', status: 8, status_text: 'MONTAGEM', orcamento_pronto: true },
    { protocolo: 'P812-0001', status: 8, status_text: 'MONTAGEM', orcamento_pronto: false },
    { protocolo: 'P812-0002', status: 7 },
    { protocolo: 'P812-0003', status: 4, total_orcamento: 300 },
    { protocolo: 'P812-0003', status: 10, total_orcamento: 200 },
    { protocolo: 'P812-0004', status: 0 }
  ],
  negociacoes: [{ protocolo: 'p812-0002', acao_pendente_de: 'POSTO', valor_proposto_at: 150 }],
  pagamentos: [{ protocolo: 'P812-0003', pagamento_status: 'AGUARDANDO_NOTA', total_protocolo: 500, produto_faturado: 120, servico_faturado: 0 }]
};

test('detecta só perguntas sobre os dados do posto', () => {
  assert.deepEqual(intencaoDados('qual o status do p812-6670?'), { tipo: 'protocolo', protocolo: 'P812-6670' });
  assert.equal(intencaoDados('O que falta eu fazer?').tipo, 'pendencias');
  assert.equal(intencaoDados('Tenho proposta para responder?').tipo, 'propostas');
  assert.equal(intencaoDados('Quanto tenho para faturar?').tipo, 'saldo');
  assert.equal(intencaoDados('quanto tenho para receber').tipo, 'saldo');
  assert.equal(intencaoDados('como estão meus lotes').tipo, 'lotes');
  // Perguntas gerais continuam no FAQ.
  for (const q of ['como envio a nota fiscal?', 'o que significa pendente?', 'esqueci a foto da minha avaria', 'onde baixo a planilha', 'como respondo a proposta do AT', 'como envio minha nota fiscal']) {
    assert.equal(intencaoDados(q), null, q);
  }
});

test('monta os lotes como a tela de Meus Envios', () => {
  const lotes = Object.fromEntries(montarLotes(DADOS).map((l) => [l.protocolo, l]));
  assert.equal(lotes['P812-0001'].situacao, 'montagem');
  assert.equal(lotes['P812-0001'].semOrcamento, 1);
  assert.equal(lotes['P812-0002'].propostaAberta, true);
  assert.equal(lotes['P812-0003'].situacao, 'finalizado');
  assert.equal(lotes['P812-0003'].pagamento.saldo, 380);
  assert.equal(lotes['P812-0004'].situacao, 'pendente');
});

test('respostas com os dados', () => {
  const lotes = montarLotes(DADOS);
  const fazer = texto(responderComDados({ tipo: 'pendencias' }, lotes));
  assert.match(fazer, /P812-0001/);
  assert.match(fazer, /1 item\(ns\) sem orçamento/);
  assert.match(fazer, /proposta/);
  assert.match(fazer, /R\$\s?380,00/);
  assert.match(texto(responderComDados({ tipo: 'saldo' }, lotes)), /R\$\s?380,00 para faturar/);
  assert.match(texto(responderComDados({ tipo: 'propostas' }, lotes)), /1 proposta.*P812-0002.*R\$\s?150,00/);
  assert.match(texto(responderComDados({ tipo: 'protocolo', protocolo: 'P812-0003' }, lotes)), /Finalizado.*Aguardando nota.*falta faturar R\$\s?380,00/);
  assert.match(texto(responderComDados({ tipo: 'protocolo', protocolo: 'P999-9999' }, lotes)), /Não encontrei o protocolo P999-9999/);
  assert.match(texto(responderComDados({ tipo: 'pendencias' }, [])), /Tudo em dia/);
});
