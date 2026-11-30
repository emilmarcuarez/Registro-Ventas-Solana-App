import '../src/polyfills';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Keypair } from '@solana/web3.js';
import {
  HITOS,
  METADATA_PROYECTO_URI,
  hitoAlcanzado,
  hitosPendientes,
  nombreCertificado,
  uriMetadata,
  yaEmitido,
  type Emitido,
} from '../src/solana/certificados';
import {
  crearUmi,
  ixsCertificado,
  ixsColeccion,
  ixsEstadoCongelamiento,
} from '../src/solana/certificadoCore';

const CORE_PROGRAM_ID = 'CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d';

test('hitoAlcanzado y nombreCertificado aplican la regla exacta de hitos', () => {
  assert.deepEqual(HITOS, [1, 3, 5]);
  assert.equal(hitoAlcanzado(1), 1);
  assert.equal(hitoAlcanzado(2), null);
  assert.equal(hitoAlcanzado(3), 3);
  assert.equal(hitoAlcanzado(4), null);
  assert.equal(hitoAlcanzado(5), 5);
  assert.equal(hitoAlcanzado(6), null);
  assert.equal(nombreCertificado(1), 'Reconocimiento 1 compra');
  assert.equal(nombreCertificado(3), 'Reconocimiento 3 compras');
});

test('hitosPendientes y yaEmitido filtran por registro, cliente y hito sin duplicar', () => {
  const emitidos: Emitido[] = [
    {
      direccion: 'AssetUno1111111111111111111111111111111111111',
      owner: 'OwnerUno1111111111111111111111111111111111111',
      hito: 1,
      cliente: 1,
      registro: 'RegistroA',
      nombreAsset: 'Reconocimiento 1 compra',
      nombreCliente: 'Ana888',
      negocio: 'Emi Cafe Venezuela 3',
      uri: METADATA_PROYECTO_URI,
      congelado: true,
      autoridadCongelamiento: 'UpdateAuthority',
    },
  ];
  assert.equal(yaEmitido('RegistroA', 1, 1, emitidos), true);
  assert.equal(yaEmitido('RegistroA', 1, 3, emitidos), false);
  assert.equal(yaEmitido('RegistroB', 1, 1, emitidos), false);
  assert.deepEqual(hitosPendientes('RegistroA', 1, 3, emitidos), [3]);
  assert.deepEqual(hitosPendientes('RegistroA', 2, 5, emitidos), [1, 3, 5]);
});

test('uriMetadata normaliza enlaces blob de GitHub y valida longitud y esquema', () => {
  const blobUrl =
    'https://github.com/emilmarcuarez/Registro-Ventas-Solana-App/blob/taller-3-reconocimientos/metadata-nft/metadata.json';
  assert.equal(uriMetadata(blobUrl), METADATA_PROYECTO_URI);
  assert.throws(() => uriMetadata('http://ejemplo.com/metadata.json'));
  assert.throws(() => uriMetadata('https://ejemplo.com/' + 'a'.repeat(190)));
});

test('ixsColeccion, ixsCertificado e ixsEstadoCongelamiento construyen instrucciones Core validas', () => {
  const umi = crearUmi('https://api.devnet.solana.com');
  const negocio = Keypair.generate().publicKey;
  const cliente = Keypair.generate().publicKey;

  const coleccionConstruida = ixsColeccion(
    umi,
    negocio,
    'Reconocimientos Emi Cafe Venezuela 3',
    METADATA_PROYECTO_URI,
  );
  assert.equal(coleccionConstruida.ixs.length, 1);
  assert.equal(coleccionConstruida.ixs[0].programId.toBase58(), CORE_PROGRAM_ID);
  assert.equal(
    coleccionConstruida.ixs[0].keys.some(
      (accountMeta) => accountMeta.pubkey.equals(negocio) && accountMeta.isSigner,
    ),
    true,
  );
  assert.equal(
    coleccionConstruida.ixs[0].keys.some(
      (accountMeta) =>
        accountMeta.pubkey.equals(coleccionConstruida.firmante.publicKey) && accountMeta.isSigner,
    ),
    true,
  );

  const assetConstruido = ixsCertificado(
    umi,
    negocio,
    coleccionConstruida.direccion,
    cliente,
    {
      hito: 1,
      idCliente: 1,
      nombreCliente: 'Ana888',
      registro: '5h98Q8HaL3XDntts2t6mX2XGccsvEnEYJuypRmJMiUq9',
      negocio: 'Emi Cafe Venezuela 3',
    },
    METADATA_PROYECTO_URI,
  );
  assert.equal(assetConstruido.ixs.length, 1);
  assert.equal(assetConstruido.ixs[0].programId.toBase58(), CORE_PROGRAM_ID);
  assert.equal(
    assetConstruido.ixs[0].keys.some(
      (accountMeta) =>
        accountMeta.pubkey.equals(assetConstruido.firmante.publicKey) && accountMeta.isSigner,
    ),
    true,
  );

  const thawInstructions = ixsEstadoCongelamiento(
    umi,
    negocio,
    coleccionConstruida.direccion,
    assetConstruido.direccion,
    false,
  );
  assert.equal(thawInstructions.length, 1);
  assert.equal(thawInstructions[0].programId.toBase58(), CORE_PROGRAM_ID);
  assert.equal(
    thawInstructions[0].keys.some(
      (accountMeta) => accountMeta.pubkey.equals(negocio) && accountMeta.isSigner,
    ),
    true,
  );
});
