import { Keypair, PublicKey, type TransactionInstruction } from '@solana/web3.js';
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import {
  createNoopSigner,
  generateSigner,
  publicKey,
  type KeypairSigner,
  type TransactionBuilder,
  type Umi,
} from '@metaplex-foundation/umi';
import {
  create,
  createCollection,
  fetchAssetsByCollection,
  mplCore,
  updatePlugin,
} from '@metaplex-foundation/mpl-core';
import { toWeb3JsInstruction } from '@metaplex-foundation/umi-web3js-adapters';
import { nombreCertificado, type Emitido } from './certificados';

export const crearUmi = (endpoint: string) => createUmi(endpoint).use(mplCore());

export type Construido = {
  ixs: TransactionInstruction[];
  firmante: Keypair;
  direccion: string;
};

function convertirAWeb3(builder: TransactionBuilder, cuentaNueva: KeypairSigner): Construido {
  return {
    ixs: builder.getInstructions().map(toWeb3JsInstruction),
    firmante: Keypair.fromSecretKey(cuentaNueva.secretKey),
    direccion: cuentaNueva.publicKey.toString(),
  };
}

export function ixsColeccion(umi: Umi, negocio: PublicKey, nombre: string, uri: string): Construido {
  const autoridad = createNoopSigner(publicKey(negocio.toBase58()));
  const coleccion = generateSigner(umi);
  return convertirAWeb3(
    createCollection(umi, {
      collection: coleccion,
      name: nombre,
      uri,
      payer: autoridad,
      updateAuthority: autoridad.publicKey,
    }),
    coleccion,
  );
}

export type DatosCertificado = {
  hito: number;
  idCliente: number;
  nombreCliente: string;
  registro: string;
  negocio: string;
};

export function ixsCertificado(
  umi: Umi,
  negocio: PublicKey,
  coleccion: string,
  cliente: PublicKey,
  datos: DatosCertificado,
  uri: string,
): Construido {
  const autoridad = createNoopSigner(publicKey(negocio.toBase58()));
  const asset = generateSigner(umi);
  return convertirAWeb3(
    create(umi, {
      asset,
      collection: { publicKey: publicKey(coleccion), oracles: [], lifecycleHooks: [] },
      owner: publicKey(cliente.toBase58()),
      authority: autoridad,
      payer: autoridad,
      name: nombreCertificado(datos.hito),
      uri,
      plugins: [
        {
          type: 'Attributes',
          attributeList: [
            { key: 'hito', value: String(datos.hito) },
            { key: 'cliente', value: String(datos.idCliente) },
            { key: 'nombre', value: datos.nombreCliente },
            { key: 'negocio', value: datos.negocio },
            { key: 'registro', value: datos.registro },
          ],
        },
        {
          type: 'PermanentFreezeDelegate',
          frozen: true,
          authority: { type: 'UpdateAuthority' },
        },
      ],
    }),
    asset,
  );
}

export function ixsEstadoCongelamiento(
  umi: Umi,
  negocio: PublicKey,
  coleccion: string,
  assetDireccion: string,
  congelar: boolean,
): TransactionInstruction[] {
  const autoridad = createNoopSigner(publicKey(negocio.toBase58()));
  return updatePlugin(umi, {
    asset: publicKey(assetDireccion),
    collection: publicKey(coleccion),
    authority: autoridad,
    payer: autoridad,
    plugin: {
      type: 'PermanentFreezeDelegate',
      frozen: congelar,
    },
  })
    .getInstructions()
    .map(toWeb3JsInstruction);
}

export async function leerEmitidos(umi: Umi, coleccion: string): Promise<Emitido[]> {
  const assets = await fetchAssetsByCollection(umi, publicKey(coleccion));
  return assets.map((assetRecord) => {
    const attributesMap = Object.fromEntries(
      (assetRecord.attributes?.attributeList ?? []).map((attributeEntry) => [
        attributeEntry.key,
        attributeEntry.value,
      ]),
    );
    return {
      direccion: assetRecord.publicKey.toString(),
      owner: assetRecord.owner.toString(),
      hito: Number(attributesMap.hito),
      cliente: Number(attributesMap.cliente),
      registro: attributesMap.registro ?? '',
      nombreAsset: assetRecord.name,
      nombreCliente: attributesMap.nombre ?? '',
      negocio: attributesMap.negocio ?? '',
      uri: assetRecord.uri,
      congelado: Boolean(assetRecord.permanentFreezeDelegate?.frozen),
      autoridadCongelamiento: assetRecord.permanentFreezeDelegate?.authority?.type ?? 'Ninguna',
    };
  });
}
