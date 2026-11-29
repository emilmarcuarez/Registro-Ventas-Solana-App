// Consulta publica de solo lectura: no carga claves ni envia transacciones.
import { mkdir, writeFile } from 'node:fs/promises';

const endpoint = 'https://api.devnet.solana.com';
const mint = 'EFBfvCXShtC53jKTsJBPJhL1JYaFtDb6mUmKXA1hF9NK';
const reserva = '7D1mTHm8rUWBTrqjRS7ZddYaYxCh5dWsNV5eMPqT5L5h';
async function rpc(method, params) {
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`RPC HTTP ${response.status}`);
  const body = await response.json();
  if (body.error) throw new Error(JSON.stringify(body.error));
  return body.result;
}
const cuentas = await rpc('getMultipleAccounts', [[mint, reserva], { encoding: 'jsonParsed', commitment: 'confirmed' }]);
const firmas = await rpc('getSignaturesForAddress', [reserva, { limit: 30, commitment: 'confirmed' }]);
const transacciones = [];
for (const { signature } of firmas) {
  transacciones.push({ firma: signature, datos: await rpc('getTransaction', [signature, { encoding: 'jsonParsed', commitment: 'confirmed', maxSupportedTransactionVersion: 0 }]) });
}
const resultado = { consultadoEn: new Date().toISOString(), endpoint, mint, reserva, cuentas, firmas, transacciones };
await mkdir('evidencias/taller-2', { recursive: true });
await writeFile('evidencias/taller-2/auditoria-devnet.json', JSON.stringify(resultado, null, 2) + '\n');
console.log(JSON.stringify({ mint: cuentas.value[0]?.data, reserva: cuentas.value[1]?.data, firmas, transacciones: transacciones.map(({ firma, datos }) => ({ firma, error: datos?.meta?.err, instrucciones: datos?.transaction?.message?.instructions, antes: datos?.meta?.preTokenBalances, despues: datos?.meta?.postTokenBalances })) }, null, 2));
