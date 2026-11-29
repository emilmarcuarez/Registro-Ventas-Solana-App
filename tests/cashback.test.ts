import '../src/polyfills';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Keypair } from '@solana/web3.js';
import { TOKEN_2022_PROGRAM_ID, decodeMintToCheckedInstruction, decodeTransferCheckedInstruction } from '@solana/spl-token';
import { aBase, aTokens, cashbackBase, ata, ixsCrearToken, ixsCashback, ixRecuperar, metadataDe } from '../src/solana/cashback';

// Claves efimeras para construir instrucciones; nunca se conectan a la red.
const negocio = Keypair.generate().publicKey;
const cliente = Keypair.generate().publicKey;
const mint = Keypair.generate().publicKey;

test('cashback convierte decimales y redondea hacia abajo', () => {
  assert.equal(cashbackBase(45, 5), 225n);
  assert.equal(cashbackBase(1, 0.5), 0n);
  assert.equal(cashbackBase(3, 0.5), 1n);
  assert.equal(aBase(1_000_000), 100_000_000n);
  assert.equal(aTokens(225n), 2.25);
  for (const porcentaje of [0, -1, 101, NaN, Infinity]) assert.throws(() => cashbackBase(45, porcentaje));
});

test('la emision inicial deposita un millon de tokens en la reserva', () => {
  const instrucciones = ixsCrearToken(negocio, mint, metadataDe(mint, negocio, 'Cashback prueba', 'CBK'), 10_000_000);
  const emision = decodeMintToCheckedInstruction(instrucciones.at(-1)!, TOKEN_2022_PROGRAM_ID);
  assert.equal(emision.data.amount, 100_000_000n);
  assert.equal(emision.data.decimals, 2);
  assert.ok(emision.keys.destination.pubkey.equals(ata(mint, negocio)));
  assert.ok(emision.keys.authority.pubkey.equals(negocio));
});

test('venta y recuperacion transfieren en sentidos opuestos con firma del negocio', () => {
  const [, transferencia] = ixsCashback(negocio, mint, cliente, 225n);
  const venta = decodeTransferCheckedInstruction(transferencia, TOKEN_2022_PROGRAM_ID);
  const devolucion = decodeTransferCheckedInstruction(ixRecuperar(negocio, mint, cliente, 225n), TOKEN_2022_PROGRAM_ID);
  assert.ok(venta.keys.source.pubkey.equals(ata(mint, negocio)));
  assert.ok(venta.keys.destination.pubkey.equals(ata(mint, cliente)));
  assert.ok(devolucion.keys.source.pubkey.equals(venta.keys.destination.pubkey));
  assert.ok(devolucion.keys.destination.pubkey.equals(venta.keys.source.pubkey));
  for (const instruccion of [venta, devolucion]) {
    assert.equal(instruccion.data.amount, 225n);
    assert.equal(instruccion.data.decimals, 2);
    assert.ok(instruccion.keys.owner.pubkey.equals(negocio));
    assert.equal(instruccion.keys.owner.isSigner, true);
  }
});
