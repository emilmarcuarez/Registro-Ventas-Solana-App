import fs from 'node:fs';
import path from 'node:path';
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import {
  fetchAssetsByCollection,
  fetchCollection,
  mplCore,
} from '@metaplex-foundation/mpl-core';
import { publicKey } from '@metaplex-foundation/umi';

const DEVNET_RPC = 'https://api.devnet.solana.com';
const COLECCIONES_DIRECCIONES = [
  '5vbWxkmQaMBQvgaY2i9pALEnEADzLFLzwtSX9N19QBcA',
  '233NBkSYdoVJfWdnhxdC2mcLMaKRXVPSxR4pUfz8eTMy',
];
const TX_COLECCION_UNO =
  '2fRkNgG4sufoK3Cc39GW8ivbsi7CKVG8E3FJ28GRrFkwaMXmjK9wHLKptVeigvVzDZjra7u64476QfFsPd3uQNkz';
const TX_EMISION_PENDIENTE =
  '4zy9hZNcfZNKhfomE4yfXS6L5tiNiD5MMkFukPDZhs1aZQw48rQ7Ea1EyBnjJQ7GJUKDNDFfkpzraVJaFvz9Nnzg';
const TX_COLECCION_DOS =
  '321opwVXH8ctMib8iQ4uhHGVjDFnUSjDgE4AguffTYehi7PN7mK5dcyFwAvJHuAoovQkSBQyCwYdYGpPUwsAcizL';
const TX_VENTA_ATOMICA_HITO_TRES =
  'WyuyQdEfFxd1tRaHtQx7Psa9MBawohSMzDZwNpUJc4NSTusFfdEGpucmEerUBfAsYR2adJRkEPoqudUfBNjZRsP';
const TX_DESCONGELAR_HITO_TRES =
  '3uGcRcQeqg6PVEcMGqzDkA87ybirNKhLj2qy4qR5dNUtT3RhEvrxkT2hQkrCBBRr9bNGzGr9SGc8YCJfHijbYiSe';

async function rpcCall(method, params) {
  const response = await fetch(DEVNET_RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (!response.ok) {
    throw new Error(`Error HTTP ${response.status} al consultar ${method}`);
  }
  const payload = await response.json();
  if (payload.error) {
    throw new Error(`Error RPC en ${method}: ${JSON.stringify(payload.error)}`);
  }
  return payload.result;
}

function resumirTransaccion(signature, txResult) {
  const preBalancePayer = txResult.meta?.preBalances?.[0] ?? 0;
  const postBalancePayer = txResult.meta?.postBalances?.[0] ?? 0;
  const lamportsDelta = preBalancePayer - postBalancePayer;
  return {
    signature,
    slot: txResult.slot,
    blockTime: txResult.blockTime,
    err: txResult.meta?.err ?? null,
    feeLamports: txResult.meta?.fee ?? 0,
    computeUnitsConsumed: txResult.meta?.computeUnitsConsumed ?? 0,
    payerLamportsDelta: lamportsDelta,
    payerSolDelta: Number((lamportsDelta / 1e9).toFixed(9)),
    logMessages: txResult.meta?.logMessages ?? [],
  };
}

async function consultarColeccion(umi, direccion) {
  const collectionKey = publicKey(direccion);
  const collectionData = await fetchCollection(umi, collectionKey);
  const assets = await fetchAssetsByCollection(umi, collectionKey);
  return {
    direccion: collectionData.publicKey.toString(),
    nombre: collectionData.name,
    uri: collectionData.uri,
    updateAuthority: collectionData.updateAuthority.toString(),
    numMinted: collectionData.numMinted,
    currentSize: collectionData.currentSize,
    assets: assets.map((assetRecord) => ({
      direccion: assetRecord.publicKey.toString(),
      nombre: assetRecord.name,
      owner: assetRecord.owner.toString(),
      uri: assetRecord.uri,
      atributos: assetRecord.attributes?.attributeList ?? [],
      permanentFreezeDelegate: assetRecord.permanentFreezeDelegate ?? null,
    })),
  };
}

async function main() {
  const umi = createUmi(DEVNET_RPC).use(mplCore());
  const colecciones = await Promise.all(
    COLECCIONES_DIRECCIONES.map((direccion) => consultarColeccion(umi, direccion)),
  );

  const txColeccionUno = await rpcCall('getTransaction', [
    TX_COLECCION_UNO,
    { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 },
  ]);
  const txEmision = await rpcCall('getTransaction', [
    TX_EMISION_PENDIENTE,
    { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 },
  ]);
  const txColeccionDos = await rpcCall('getTransaction', [
    TX_COLECCION_DOS,
    { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 },
  ]);
  const txVentaAtomica = await rpcCall('getTransaction', [
    TX_VENTA_ATOMICA_HITO_TRES,
    { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 },
  ]);
  const txDescongelar = await rpcCall('getTransaction', [
    TX_DESCONGELAR_HITO_TRES,
    { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 },
  ]);

  const report = {
    consultadoEn: new Date().toISOString(),
    red: 'devnet',
    rpc: DEVNET_RPC,
    colecciones,
    transacciones: {
      creacionColeccionPrincipal: resumirTransaccion(TX_COLECCION_UNO, txColeccionUno),
      emisionPendienteHitoUno: resumirTransaccion(TX_EMISION_PENDIENTE, txEmision),
      creacionColeccionSegundaPrueba: resumirTransaccion(TX_COLECCION_DOS, txColeccionDos),
      ventaAtomicaHitoTres: resumirTransaccion(TX_VENTA_ATOMICA_HITO_TRES, txVentaAtomica),
      descongelamientoHitoTres: resumirTransaccion(TX_DESCONGELAR_HITO_TRES, txDescongelar),
    },
  };

  const outputPath = path.resolve(process.cwd(), 'evidencias/taller-3/auditoria-devnet.json');
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(
    outputPath,
    JSON.stringify(
      report,
      (_, fieldValue) => (typeof fieldValue === 'bigint' ? fieldValue.toString() : fieldValue),
      2,
    ) + '\n',
  );
  console.log('Evidencia guardada en', outputPath);
}

main();
