import {
  PublicKey,
  Transaction,
  type Connection,
  type Keypair,
  type TransactionInstruction,
} from '@solana/web3.js';
import { address, createNoopSigner } from '@solana/kit';
import { fetchMaybeCliente, getRegistrarVentaInstruction } from '../../clients/js/src/generated';
import { cadena, pdaCliente, pdaRegistro } from './pdas';
import { ENDPOINT, rpc } from './conexion';
import {
  ErrorSimulacion,
  aWeb3,
  confirmarEnvio,
  type OpcionesEnvio,
  type WalletFirma,
} from './tx';
import { comprobarDevnet, comprobarPrograma } from './seguridad';
import {
  descripcionValida,
  idValido,
  montoValido,
  negocioValido,
  skuValido,
} from './validaciones';
import { HITOS, hitoAlcanzado, uriMetadata, yaEmitido } from './certificados';
import {
  crearUmi,
  ixsCertificado,
  ixsColeccion,
  ixsEstadoCongelamiento,
  leerEmitidos,
} from './certificadoCore';

export type ConfigReconocimientos = { coleccion: string; uri: string };

const umi = crearUmi(ENDPOINT);

const claveConfiguracion = (wallet: string) => 'reconocimientos:' + wallet;

export function leerConfig(wallet: string): ConfigReconocimientos | null {
  try {
    const storedValue = localStorage.getItem(claveConfiguracion(wallet));
    return storedValue ? JSON.parse(storedValue) : null;
  } catch {
    return null;
  }
}

export function guardarConfig(wallet: string, config: ConfigReconocimientos | null) {
  try {
    if (config) {
      localStorage.setItem(claveConfiguracion(wallet), JSON.stringify(config));
    } else {
      localStorage.removeItem(claveConfiguracion(wallet));
    }
  } catch {
    return;
  }
}

function parsePublicKey(valor: string, etiqueta: string): PublicKey {
  try {
    return new PublicKey(valor.trim());
  } catch {
    throw new Error(etiqueta + ' no es una dirección válida de Solana.');
  }
}

async function enviarTx(
  ixs: TransactionInstruction[],
  wallet: WalletFirma,
  connection: Connection,
  opciones: OpcionesEnvio = {},
  firmantes: Keypair[] = [],
) {
  if (!wallet.publicKey) throw new Error('Conecta tu wallet primero.');
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
  const transaction = new Transaction({
    feePayer: wallet.publicKey,
    blockhash,
    lastValidBlockHeight,
  }).add(...ixs);
  const simulacion = await connection.simulateTransaction(transaction);
  if (simulacion.value.err !== null) {
    throw new ErrorSimulacion(simulacion.value.err, simulacion.value.logs ?? []);
  }
  opciones.onEstado?.('firma');
  const firma = await wallet.sendTransaction(transaction, connection, {
    signers: firmantes,
    preflightCommitment: 'confirmed',
  });
  opciones.onEstado?.('confirmacion');
  return confirmarEnvio(connection, { signature: firma, blockhash, lastValidBlockHeight });
}

export const leerCertificados = (coleccion: string) => leerEmitidos(umi, coleccion);

export async function crearColeccion(
  wallet: WalletFirma,
  connection: Connection,
  nombreNegocio: string,
  uri: string,
  opciones?: OpcionesEnvio,
) {
  if (!wallet.publicKey) throw new Error('Conecta tu wallet primero.');
  await comprobarDevnet(connection);
  const normalizedUri = uriMetadata(uri);
  const collectionBundle = ixsColeccion(
    umi,
    wallet.publicKey,
    'Reconocimientos ' + negocioValido(nombreNegocio),
    normalizedUri,
  );
  const firma = await enviarTx(
    collectionBundle.ixs,
    wallet,
    connection,
    opciones,
    [collectionBundle.firmante],
  );
  return { firma, coleccion: collectionBundle.direccion, uri: normalizedUri };
}

export async function emitirCertificado(
  wallet: WalletFirma,
  connection: Connection,
  config: ConfigReconocimientos,
  nombreNegocio: string,
  idCliente: number,
  hito: number,
  destino: string,
  opciones?: OpcionesEnvio,
) {
  if (!wallet.publicKey) throw new Error('Conecta tu wallet primero.');
  const validatedBusiness = negocioValido(nombreNegocio);
  const validatedClientId = idValido(idCliente);
  const cliente = parsePublicKey(destino, 'La wallet del cliente');
  await comprobarPrograma(connection);

  const registro = pdaRegistro(validatedBusiness, address(wallet.publicKey.toBase58()));
  const cuenta = await fetchMaybeCliente(rpc, pdaCliente(registro, validatedClientId));
  if (!cuenta.exists) throw new Error('El cliente no existe en este registro.');
  if (cuenta.data.compras < hito) {
    throw new Error(
      `El cliente tiene ${cuenta.data.compras} compras; el reconocimiento requiere ${hito}.`,
    );
  }
  if (yaEmitido(registro, validatedClientId, hito, await leerCertificados(config.coleccion))) {
    throw new Error('Este cliente ya tiene ese reconocimiento.');
  }

  const certificateBundle = ixsCertificado(
    umi,
    wallet.publicKey,
    config.coleccion,
    cliente,
    {
      hito,
      idCliente: validatedClientId,
      nombreCliente: cuenta.data.nombre,
      registro,
      negocio: validatedBusiness,
    },
    config.uri,
  );
  const saldoAntes = await connection.getBalance(wallet.publicKey, 'confirmed');
  const firma = await enviarTx(
    certificateBundle.ixs,
    wallet,
    connection,
    opciones,
    [certificateBundle.firmante],
  );
  const saldoDespues = await connection.getBalance(wallet.publicKey, 'confirmed');
  return {
    firma,
    certificado: certificateBundle.direccion,
    costoSol: (saldoAntes - saldoDespues) / 1e9,
  };
}

export async function cambiarCongelamientoCertificado(
  wallet: WalletFirma,
  connection: Connection,
  coleccion: string,
  assetDireccion: string,
  congelar: boolean,
  opciones?: OpcionesEnvio,
) {
  if (!wallet.publicKey) throw new Error('Conecta tu wallet primero.');
  await comprobarDevnet(connection);
  parsePublicKey(coleccion, 'La dirección de la colección');
  parsePublicKey(assetDireccion, 'La dirección del certificado');
  const instructions = ixsEstadoCongelamiento(
    umi,
    wallet.publicKey,
    coleccion,
    assetDireccion,
    congelar,
  );
  const firma = await enviarTx(instructions, wallet, connection, opciones);
  return { firma, congelado: congelar };
}

export async function registrarVentaConReconocimiento(
  wallet: WalletFirma,
  connection: Connection,
  config: ConfigReconocimientos,
  nombreNegocio: string,
  idCliente: number,
  sku: string,
  descripcion: string,
  monto: number,
  destino: string,
  opciones?: OpcionesEnvio,
) {
  if (!wallet.publicKey) throw new Error('Conecta tu wallet primero.');
  const validatedBusiness = negocioValido(nombreNegocio);
  const validatedClientId = idValido(idCliente);
  const validatedSku = skuValido(sku);
  const validatedDescription = descripcionValida(descripcion);
  const validatedAmount = montoValido(monto);
  const cliente = parsePublicKey(destino, 'La wallet del reconocimiento');
  await comprobarPrograma(connection);

  const owner = createNoopSigner(address(wallet.publicKey.toBase58()));
  const derivedAccounts = cadena(validatedBusiness, owner.address, validatedClientId, validatedSku);
  const instructions = [
    aWeb3(
      getRegistrarVentaInstruction({
        owner,
        ...derivedAccounts,
        idCliente: validatedClientId,
        sku: validatedSku,
        descripcion: validatedDescription,
        monto: validatedAmount,
      }),
    ),
  ];
  const firmantes: Keypair[] = [];

  const cuenta = await fetchMaybeCliente(rpc, derivedAccounts.cliente);
  if (!cuenta.exists) throw new Error('El cliente no existe en este registro.');
  const compras = cuenta.data.compras + 1;
  const hito = hitoAlcanzado(compras);
  let certificado: { hito: number; direccion: string } | null = null;

  if (
    hito &&
    !yaEmitido(
      derivedAccounts.registro,
      validatedClientId,
      hito,
      await leerCertificados(config.coleccion),
    )
  ) {
    const certificateBundle = ixsCertificado(
      umi,
      wallet.publicKey,
      config.coleccion,
      cliente,
      {
        hito,
        idCliente: validatedClientId,
        nombreCliente: cuenta.data.nombre,
        registro: derivedAccounts.registro,
        negocio: validatedBusiness,
      },
      config.uri,
    );
    instructions.push(...certificateBundle.ixs);
    firmantes.push(certificateBundle.firmante);
    certificado = { hito, direccion: certificateBundle.direccion };
  }

  const firma = await enviarTx(instructions, wallet, connection, opciones, firmantes);
  const proximo = HITOS.find((milestone) => milestone > compras) ?? null;
  return { firma, certificado, compras, proximo };
}
