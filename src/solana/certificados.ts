export const HITOS = [1, 3, 5];

export const METADATA_PROYECTO_URI =
  'https://raw.githubusercontent.com/emilmarcuarez/Registro-Ventas-Solana-App/taller-3-reconocimientos/metadata-nft/metadata.json';

export type Emitido = {
  direccion: string;
  owner: string;
  hito: number;
  cliente: number;
  registro: string;
  nombreAsset: string;
  nombreCliente: string;
  negocio: string;
  uri: string;
  congelado: boolean;
  autoridadCongelamiento: string;
};

export const nombreCertificado = (hito: number) =>
  `Reconocimiento ${hito} ${hito === 1 ? 'compra' : 'compras'}`;

export const hitoAlcanzado = (compras: number) =>
  HITOS.includes(compras) ? compras : null;

export function hitosPendientes(
  registro: string,
  cliente: number,
  compras: number,
  emitidos: Emitido[],
) {
  return HITOS.filter(
    (milestone) => compras >= milestone && !yaEmitido(registro, cliente, milestone, emitidos),
  );
}

export const yaEmitido = (
  registro: string,
  cliente: number,
  hito: number,
  emitidos: Emitido[],
) =>
  emitidos.some(
    (emittedItem) =>
      emittedItem.registro === registro &&
      emittedItem.cliente === cliente &&
      emittedItem.hito === hito,
  );

export function uriMetadata(valor: string): string {
  let normalizedUri = valor.trim();
  const githubBlobMatch = normalizedUri.match(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/);
  if (githubBlobMatch) {
    normalizedUri = `https://raw.githubusercontent.com/${githubBlobMatch[1]}/${githubBlobMatch[2]}/${githubBlobMatch[3]}`;
  }
  if (!/^https:\/\/\S+$/.test(normalizedUri)) {
    throw new Error('La metadata debe ser una URL https pública.');
  }
  if (normalizedUri.length > 200) {
    throw new Error('La URL de la metadata es demasiado larga (máximo 200 caracteres).');
  }
  return normalizedUri;
}
