// Diagnostico reproducible de solo lectura. Simula sin firmas; nunca envia una transaccion.
import { writeFile } from 'node:fs/promises';
import { Connection, PublicKey, Transaction } from '@solana/web3.js';
import { address, createNoopSigner } from '@solana/kit';
import { getRegistrarVentaInstruction } from '../clients/js/src/generated';
import { cadena } from '../src/solana/pdas';
import { aWeb3 } from '../src/solana/tx';
import { ata, ixsCashback } from '../src/solana/cashback';

const connection = new Connection('https://api.devnet.solana.com', 'confirmed');
const negocio = new PublicKey('HP6Rvc9a4tt9YQyLAjQBwQTELuKGuYzsa1cHe3GnzPW3');
const mint = new PublicKey('EFBfvCXShtC53jKTsJBPJhL1JYaFtDb6mUmKXA1hF9NK');
const beneficiario = new PublicKey('8WkRZbTRaDexQ8TfbdbQEZht39Nd3kxHZyZP6xLuaEJJ');
const owner = createNoopSigner(address(negocio.toBase58()));
const cuentas = cadena('Emi Cafe Venezuela 3', owner.address, 1, 'CBK45');
async function saldos() {
  const reserva = await connection.getTokenAccountBalance(ata(mint, negocio));
  const cliente = await connection.getTokenAccountBalance(ata(mint, beneficiario));
  return { reserva, cliente };
}
const antes = await saldos();
const tx = new Transaction({ feePayer: negocio, ...await connection.getLatestBlockhash('confirmed') }).add(
  aWeb3(getRegistrarVentaInstruction({ owner, ...cuentas, idCliente: 1, sku: 'CBK45', descripcion: 'Prueba cashback', monto: 45 })),
  ...ixsCashback(negocio, mint, beneficiario, 225n),
);
const simulacion = await connection.simulateTransaction(tx);
const despues = await saldos();
const resultado = {
  consultadoEn: new Date().toISOString(), tipo: 'simulacion sin envio ni firmas',
  negocio: 'Emi Cafe Venezuela 3', idCliente: 1, sku: 'CBK45', monto: 45,
  beneficiario: beneficiario.toBase58(), venta: cuentas.venta,
  antes, simulacion, despues,
};
await writeFile('evidencias/taller-2/rechazo-duplicado.json', JSON.stringify(resultado, null, 2) + '\n');
console.log(JSON.stringify(resultado, null, 2));
if (!simulacion.value.err || !simulacion.value.logs?.some((line) => line.includes('already in use'))) {
  throw new Error('No se observo el rechazo esperado por venta duplicada; revisar evidencia.');
}
