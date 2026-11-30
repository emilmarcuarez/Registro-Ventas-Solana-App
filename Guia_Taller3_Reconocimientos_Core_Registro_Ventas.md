# Taller 3 · NFTs con Metaplex Core: reconocimientos por compras para el Registro de Ventas

Guía paso a paso para agregar a **Registro-Ventas-Solana-App** un sistema de **reconocimientos**: certificados NFT que el negocio entrega a sus clientes al alcanzar 1, 3 y 5 compras. Cada certificado es un **Asset de Metaplex Core**, intransferible y con atributos on-chain que lo enlazan con las cuentas del programa. Si una venta lleva al cliente a un hito, **la venta y el certificado se ejecutan en la misma transacción**.

El código se construye adaptando funciones del repositorio **Solana-NFTs-Template**. El taller parte de la rama `main` de la app: **no depende del Taller 2**.

> ✅ Verificado en Devnet con wallet real: creación de la colección, certificados automáticos al registrar ventas, prevención de duplicados, emisión de pendientes y consulta de emitidos.

## Objetivo

Al terminar, la app tendrá:

- Una sección **Reconocimientos** para crear la colección (con la URL de la metadata), ver los clientes con reconocimientos **pendientes**, emitirlos mostrando su costo en SOL y listar los **emitidos**.
- Un campo opcional **"¿Dónde quieres recibir tu reconocimiento?"** al registrar una venta. Si con esa venta el cliente llega a un hito, el certificado se emite en la misma transacción, con una sola aprobación en la wallet.

## Conceptos que se practican

| Concepto | Dónde aparece |
|---|---|
| NFT como Asset de Core | Cada certificado es una cuenta propia con dueño, nombre, URI y plugins |
| Owner frente a update authority | El cliente es dueño del certificado; el negocio es la autoridad de la colección |
| Colección | Agrupa los certificados del negocio y permite consultarlos juntos |
| Metadata off-chain | JSON público (nombre, descripción, imagen) referenciado por la URI |
| Datos on-chain con plugins | `Attributes`: hito, cliente, nombre, negocio y registro |
| Intransferible (soulbound) | `PermanentFreezeDelegate` congelado desde la creación |
| Varios SDK en una transacción | Codama (`@solana/kit`) + Umi (Metaplex) convertidos a web3.js |
| Atomicidad | Si la venta falla, no hay certificado, y viceversa |
| Costo de un NFT | Renta de una cuenta por certificado; se mide con el saldo antes y después |

## Decisiones de diseño

| Decisión | Motivo |
|---|---|
| Independiente del Taller 2 | Se puede tomar sin haber hecho el cashback; los errores no se arrastran entre talleres. |
| Mismo caso de uso que el Taller 4 | Los certificados se emiten con Core NFT (Día 3) y con cNFT (Día 4) para contrastar las dos tecnologías con los mismos datos. |
| `certificados.ts` sin SDK de NFTs | Hitos, pendientes y metadata son comunes a ambos talleres; solo cambia cómo se emite y se consulta. |
| Hitos 1, 3 y 5 compras | Valores demostrativos, fáciles de alcanzar en clase. |
| Emisión automática en la venta | Si la venta lleva al cliente **exactamente** a un hito, el certificado entra en la misma transacción. |
| Revisión de duplicados | `compras` disminuye con cada devolución, así que un cliente puede volver a alcanzar un hito. |
| Umi solo arma instrucciones | Firma la wallet de la app; así el certificado cabe en la misma transacción que la venta. |
| Plugins al crear el asset | `Attributes` y `PermanentFreezeDelegate` en una sola instrucción, no en transacciones posteriores. |
| Soulbound por asset | Es el patrón documentado por Metaplex Core. |
| Colección sin plugins externos | Evita consultar la colección antes de cada emisión. |
| URL de metadata configurable | Un enlace `github.com/…/blob/…` se convierte a `raw.githubusercontent.com`, que sí devuelve el JSON. |
| `acciones.ts` no se modifica | Los comandos `clase:*` de la app lo reemplazan. |

## Requisitos

- Node.js 22.12 o superior, menor que 25.
- Programa del registro desplegado en Devnet y su IDL exportado desde Solana Playground.
- Un registro creado desde la app con al menos un cliente.
- Wallet del navegador con SOL de Devnet: es la del negocio y la autoridad del registro.
- La dirección pública de **otra wallet** para el cliente.
- Un **JSON de metadata público**, por ejemplo en un repositorio de GitHub:

```json
{
  "name": "Reconocimiento",
  "description": "Reconocimiento por compras en el negocio",
  "image": "https://raw.githubusercontent.com/<usuario>/<repo>/main/reconocimiento.png"
}
```

## Estructura final

```
proyecto/
├── Solana-NFTs-Template/             ← referencia (solo se leen sus funciones)
└── Registro-Ventas-Solana-App/       ← rama taller-3-reconocimientos (desde main)
    ├── package.json                  ← + mpl-core, umi, umi-bundle-defaults, umi-web3js-adapters
    └── src/
        ├── App.tsx                   ← + vista Reconocimientos en el menú
        ├── components/
        │   ├── Certificados.tsx      ← NUEVO: colección, pendientes y emitidos
        │   └── Registro.tsx          ← + campo de reconocimiento en la venta
        └── solana/
            ├── certificados.ts       ← NUEVO: lógica común (hitos, pendientes, metadata)
            ├── certificadoCore.ts    ← NUEVO: instrucciones de Metaplex Core (sin wallet)
            └── reconocimientos.ts    ← NUEVO: combina con el programa y envía
```

## Flujo

```
Configuración (una vez)
  El dueño crea la colección "Reconocimientos <negocio>" con la URL de la metadata
  → update authority de la colección = wallet del dueño

Venta con wallet de reconocimiento (una transacción, una aprobación)
  0. La app lee la cuenta Cliente: compras + 1 = ¿1, 3 o 5?
     y revisa en la colección que ese cliente no tenga ya ese hito
  1. registrar_venta             programa del registro (Codama + aWeb3)
  2. create (Asset de Core)      Metaplex Core (Umi + toWeb3JsInstruction)
       owner = wallet del cliente · plugins: Attributes + PermanentFreezeDelegate
  Firmas: wallet del negocio + keypair del asset nuevo

Pendientes (clientes que ya pasaron un hito sin certificado)
  create (Asset de Core) en su propia transacción → costo en SOL = saldo antes − después
```

---

## Paso 1. Clonar los repositorios en la misma carpeta

```bash
mkdir proyecto && cd proyecto
git clone https://github.com/WayLearnLatam/Registro-Ventas-Solana-App.git
git clone https://github.com/WayLearnLatam/Solana-NFTs-Template.git
```

El template solo se clona como referencia: no se instala ni se hace fork.

## Paso 2. Preparar la app y crear la rama del taller desde `main`

```bash
cd Registro-Ventas-Solana-App
git checkout main
git checkout -b taller-3-reconocimientos
npm install
npm run configurar:idl -- ./tmp-idl/registro.json   # importa tu IDL; agrega --program-id TU_PROGRAM_ID si el IDL no lo incluye
npm run cliente
```

> ℹ️ Usa `npm install` en lugar de `npm ci`: el `package-lock.json` del repositorio no está sincronizado.

## Paso 3. Instalar Metaplex Core y Umi

```bash
npm install @metaplex-foundation/mpl-core@^1.10.0 @metaplex-foundation/umi@^1.5.1 @metaplex-foundation/umi-bundle-defaults@^1.5.1 @metaplex-foundation/umi-web3js-adapters@^1.5.1
```

Diferencias con el template:

- **No se instala** `umi-signer-wallet-adapters`: aquí Umi solo arma instrucciones y la wallet firma con web3.js. El template la importa pero no la declara en su `package.json`.
- **Se agrega** `umi-web3js-adapters`, que convierte instrucciones de Umi a web3.js para combinarlas con la venta.

## Paso 4. Crear `src/solana/certificados.ts` (lógica común)

Es un archivo nuevo, sin dependencias de SDK de NFTs. El Taller 4 lo reutiliza.

```ts
/*
CERTIFICADOS POR HITOS DE COMPRAS — logica comun (sin red ni SDK de NFTs)

Se usa igual con Metaplex Core (Dia 3) y con cNFTs de Bubblegum (Dia 4): lo
unico que cambia entre talleres es COMO se emite y se consulta el certificado.
*/

export const HITOS = [1, 3, 5]; // compras necesarias para cada reconocimiento (demostrativo)

export type Emitido = { direccion: string; owner: string; hito: number; cliente: number; registro: string };

export const nombreCertificado = (hito: number) => `Reconocimiento ${hito} ${hito === 1 ? 'compra' : 'compras'}`;

/** Hito que se alcanza EXACTAMENTE con este numero de compras (o null). */
export const hitoAlcanzado = (compras: number) => (HITOS.includes(compras) ? compras : null);

/** Hitos alcanzados por un cliente que todavia no tienen certificado. */
export function hitosPendientes(registro: string, cliente: number, compras: number, emitidos: Emitido[]) {
  return HITOS.filter((hito) => compras >= hito && !yaEmitido(registro, cliente, hito, emitidos));
}

export const yaEmitido = (registro: string, cliente: number, hito: number, emitidos: Emitido[]) =>
  emitidos.some((e) => e.registro === registro && e.cliente === cliente && e.hito === hito);

/*
La metadata del NFT es un JSON publico. Un enlace "github.com/.../blob/..." abre
la pagina de GitHub (HTML), no el JSON: se convierte a raw.githubusercontent.com.
*/
export function uriMetadata(valor: string): string {
  let uri = valor.trim();
  const blob = uri.match(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/);
  if (blob) uri = `https://raw.githubusercontent.com/${blob[1]}/${blob[2]}/${blob[3]}`;
  if (!/^https:\/\/\S+$/.test(uri)) throw new Error('La metadata debe ser una URL https pública.');
  if (uri.length > 200) throw new Error('La URL de la metadata es demasiado larga (máximo 200 caracteres).');
  return uri;
}
```

## Paso 5. Crear `src/solana/certificadoCore.ts` adaptando el template

Abre `../Solana-NFTs-Template/src/ntfs-funciones.ts` y ubica `initUmi`, `createNftCollection`, `createAsset`, `addAttributes`, `addFreezeDelegate` y `getCollection`.

**Cambios respecto al template:**

| Template | `certificadoCore.ts` | Motivo |
|---|---|---|
| `initUmi(keypair)` o `walletAdapterIdentity(wallet)`: Umi firma | `crearUmi(endpoint)` + `createNoopSigner(negocio)` | Umi solo arma; firma la wallet de la app, como en las instrucciones del programa |
| `create(...).sendAndConfirm(umi)` | `.getInstructions().map(toWeb3JsInstruction)` | Así las instrucciones caben en la misma transacción que `registrar_venta` |
| `createAsset` consulta `fetchCollection` antes de crear | `{ publicKey, oracles: [], lifecycleHooks: [] }` | La colección no tiene plugins externos; se ahorra una consulta |
| `addAttributes` y `addFreezeDelegate` en transacciones aparte | Plugins `Attributes` y `PermanentFreezeDelegate` **al crear** | Una sola transacción; el freeze permanente no se puede quitar |
| `FreezeDelegate` (normal) | `PermanentFreezeDelegate` congelado | Certificado intransferible (soulbound) |
| `getCollection` | `fetchAssetsByCollection` | Lista todos los certificados emitidos (funciona con el RPC normal) |
| Nombre y URI libres | `nombreCertificado(hito)` y la URI configurada | Mismo formato para todos los certificados |

> **¿Por qué hay dos firmas?** Cada Asset de Core es una **cuenta nueva**: su keypair firma solo al crearla, igual que el mint del Taller 2. La wallet del negocio firma como pagador y autoridad de la colección.

```ts
import { Keypair, PublicKey, type TransactionInstruction } from '@solana/web3.js';
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { createNoopSigner, generateSigner, publicKey, type TransactionBuilder, type Umi, type KeypairSigner } from '@metaplex-foundation/umi';
import { mplCore, create, createCollection, fetchAssetsByCollection } from '@metaplex-foundation/mpl-core';
import { toWeb3JsInstruction } from '@metaplex-foundation/umi-web3js-adapters';
import { nombreCertificado, type Emitido } from './certificados';

/*
CERTIFICADOS CON METAPLEX CORE — funciones puras (sin wallet)

Metaplex Core usa Umi, otro SDK. Aqui Umi solo ARMA instrucciones; se convierten
a web3.js con toWeb3JsInstruction y las envia la wallet de la app, igual que las
instrucciones del programa del registro. Asi caben en la misma transaccion.

Cada certificado es un Asset: una cuenta propia con dueno (owner), nombre, uri
y plugins. La coleccion agrupa los certificados del negocio.
*/

export const crearUmi = (endpoint: string) => createUmi(endpoint).use(mplCore());

export type Construido = { ixs: TransactionInstruction[]; firmante: Keypair; direccion: string };

// Convierte un TransactionBuilder de Umi en instrucciones de web3.js + el keypair de la cuenta nueva
function aWeb3(builder: TransactionBuilder, cuentaNueva: KeypairSigner): Construido {
  return {
    ixs: builder.getInstructions().map(toWeb3JsInstruction),
    firmante: Keypair.fromSecretKey(cuentaNueva.secretKey),
    direccion: cuentaNueva.publicKey.toString(),
  };
}

/** Coleccion de reconocimientos. El negocio paga y es su update authority. */
export function ixsColeccion(umi: Umi, negocio: PublicKey, nombre: string, uri: string): Construido {
  const autoridad = createNoopSigner(publicKey(negocio.toBase58())); // firma la wallet, no Umi
  const coleccion = generateSigner(umi);
  return aWeb3(createCollection(umi, { collection: coleccion, name: nombre, uri, payer: autoridad, updateAuthority: autoridad.publicKey }), coleccion);
}

export type DatosCertificado = { hito: number; idCliente: number; nombreCliente: string; registro: string; negocio: string };

/*
Certificado = Asset de Core dentro de la coleccion:
  - owner: la wallet del cliente (es suyo)
  - authority/payer: el negocio (autoridad de la coleccion, firma y paga la renta)
  - Attributes: datos on-chain que enlazan el NFT con las cuentas del programa
  - PermanentFreezeDelegate congelado: intransferible (soulbound)
*/
export function ixsCertificado(umi: Umi, negocio: PublicKey, coleccion: string, cliente: PublicKey, datos: DatosCertificado, uri: string): Construido {
  const autoridad = createNoopSigner(publicKey(negocio.toBase58()));
  const asset = generateSigner(umi);
  return aWeb3(create(umi, {
    asset,
    collection: { publicKey: publicKey(coleccion), oracles: [], lifecycleHooks: [] }, // coleccion sin plugins externos
    owner: publicKey(cliente.toBase58()),
    authority: autoridad,
    payer: autoridad,
    name: nombreCertificado(datos.hito),
    uri,
    plugins: [
      { type: 'Attributes', attributeList: [
        { key: 'hito', value: String(datos.hito) },
        { key: 'cliente', value: String(datos.idCliente) },
        { key: 'nombre', value: datos.nombreCliente },
        { key: 'negocio', value: datos.negocio },
        { key: 'registro', value: datos.registro },
      ] },
      { type: 'PermanentFreezeDelegate', frozen: true, authority: { type: 'UpdateAuthority' } },
    ],
  }), asset);
}

/** Lee todos los certificados de la coleccion (getProgramAccounts: funciona con el RPC normal). */
export async function leerEmitidos(umi: Umi, coleccion: string): Promise<Emitido[]> {
  const assets = await fetchAssetsByCollection(umi, publicKey(coleccion));
  return assets.map((asset) => {
    const attr = Object.fromEntries((asset.attributes?.attributeList ?? []).map((a) => [a.key, a.value]));
    return { direccion: asset.publicKey.toString(), owner: asset.owner.toString(), hito: Number(attr.hito), cliente: Number(attr.cliente), registro: attr.registro ?? '' };
  });
}
```

## Paso 6. Crear `src/solana/reconocimientos.ts`: unir con el programa y enviar

Puntos clave:

- La instrucción `registrar_venta` se arma con Codama y un `createNoopSigner`, igual que en `acciones.ts`, y se convierte con `aWeb3`.
- Antes de enviar, se lee la cuenta `Cliente`. Si `compras + 1` es exactamente un hito y la colección no tiene ese certificado para ese cliente y registro, se agregan las instrucciones del certificado y el keypair del asset va en `signers`.
- `emitirCertificado` atiende a los clientes que ya pasaron un hito y mide el costo en SOL con el saldo antes y después.

```ts
import { PublicKey, Transaction, type Connection, type Keypair, type TransactionInstruction } from '@solana/web3.js';
import { address, createNoopSigner } from '@solana/kit';
import { getRegistrarVentaInstruction, fetchMaybeCliente } from '../../clients/js/src/generated';
import { cadena, pdaCliente, pdaRegistro } from './pdas';
import { ENDPOINT, rpc } from './conexion';
import { aWeb3, confirmarEnvio, type WalletFirma, type OpcionesEnvio } from './tx';
import { comprobarDevnet, comprobarPrograma } from './seguridad';
import { negocioValido, idValido, skuValido, descripcionValida, montoValido } from './validaciones';
import { HITOS, hitoAlcanzado, uriMetadata, yaEmitido, type Emitido } from './certificados';
import { crearUmi, ixsCertificado, ixsColeccion, leerEmitidos } from './certificadoCore';

/*
RECONOCIMIENTOS — operaciones con firma

Une las instrucciones de Metaplex Core (certificadoCore.ts) con las del programa
del registro. Si una venta lleva al cliente a un hito, la venta y el certificado
van en UNA transaccion: si una falla, ninguna se aplica.
*/

export type ConfigReconocimientos = { coleccion: string; uri: string };

const umi = crearUmi(ENDPOINT);

// Configuracion por wallet en el navegador; localStorage puede no estar disponible.
const clave = (wallet: string) => 'reconocimientos:' + wallet;
export function leerConfig(wallet: string): ConfigReconocimientos | null {
  try { const valor = localStorage.getItem(clave(wallet)); return valor ? JSON.parse(valor) : null; } catch { return null; }
}
export function guardarConfig(wallet: string, config: ConfigReconocimientos | null) {
  try { if (config) localStorage.setItem(clave(wallet), JSON.stringify(config)); else localStorage.removeItem(clave(wallet)); } catch { /* sin almacenamiento */ }
}

function publica(valor: string, etiqueta: string): PublicKey {
  try { return new PublicKey(valor.trim()); } catch { throw new Error(etiqueta + ' no es una dirección válida de Solana.'); }
}

async function enviarTx(ixs: TransactionInstruction[], wallet: WalletFirma, connection: Connection, opciones: OpcionesEnvio = {}, firmantes: Keypair[] = []) {
  if (!wallet.publicKey) throw new Error('Conecta tu wallet primero.');
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
  const tx = new Transaction({ feePayer: wallet.publicKey, blockhash, lastValidBlockHeight }).add(...ixs);
  opciones.onEstado?.('firma');
  const firma = await wallet.sendTransaction(tx, connection, { signers: firmantes, preflightCommitment: 'confirmed' });
  opciones.onEstado?.('confirmacion');
  return confirmarEnvio(connection, { signature: firma, blockhash, lastValidBlockHeight });
}

export const leerCertificados = (coleccion: string) => leerEmitidos(umi, coleccion);

/** Crea la coleccion "Reconocimientos <negocio>" (una vez). */
export async function crearColeccion(wallet: WalletFirma, connection: Connection, nombreNegocio: string, uri: string, opciones?: OpcionesEnvio) {
  if (!wallet.publicKey) throw new Error('Conecta tu wallet primero.');
  await comprobarDevnet(connection);
  uri = uriMetadata(uri);
  const c = ixsColeccion(umi, wallet.publicKey, 'Reconocimientos ' + negocioValido(nombreNegocio), uri);
  const firma = await enviarTx(c.ixs, wallet, connection, opciones, [c.firmante]);
  return { firma, coleccion: c.direccion, uri };
}

/** Emite un certificado pendiente (cliente que ya alcanzo el hito). Devuelve tambien su costo en SOL. */
export async function emitirCertificado(
  wallet: WalletFirma, connection: Connection, config: ConfigReconocimientos,
  nombreNegocio: string, idCliente: number, hito: number, destino: string, opciones?: OpcionesEnvio,
) {
  if (!wallet.publicKey) throw new Error('Conecta tu wallet primero.');
  nombreNegocio = negocioValido(nombreNegocio); idCliente = idValido(idCliente);
  const cliente = publica(destino, 'La wallet del cliente');
  await comprobarPrograma(connection);

  const registro = pdaRegistro(nombreNegocio, address(wallet.publicKey.toBase58()));
  const cuenta = await fetchMaybeCliente(rpc, pdaCliente(registro, idCliente));
  if (!cuenta.exists) throw new Error('El cliente no existe en este registro.');
  if (cuenta.data.compras < hito) throw new Error(`El cliente tiene ${cuenta.data.compras} compras; el reconocimiento requiere ${hito}.`);
  if (yaEmitido(registro, idCliente, hito, await leerCertificados(config.coleccion))) throw new Error('Este cliente ya tiene ese reconocimiento.');

  const cert = ixsCertificado(umi, wallet.publicKey, config.coleccion, cliente,
    { hito, idCliente, nombreCliente: cuenta.data.nombre, registro, negocio: nombreNegocio }, config.uri);
  const antes = await connection.getBalance(wallet.publicKey, 'confirmed');
  const firma = await enviarTx(cert.ixs, wallet, connection, opciones, [cert.firmante]);
  const despues = await connection.getBalance(wallet.publicKey, 'confirmed');
  return { firma, certificado: cert.direccion, costoSol: (antes - despues) / 1e9 };
}

/*
registrar_venta + certificado automatico.
Si con esta venta el cliente llega EXACTAMENTE a un hito (1, 3 o 5 compras) y no
tiene ese certificado (las devoluciones restan compras), se agrega a la misma
transaccion. Si no, se registra solo la venta.
*/
export async function registrarVentaConReconocimiento(
  wallet: WalletFirma, connection: Connection, config: ConfigReconocimientos,
  nombreNegocio: string, idCliente: number, sku: string, descripcion: string, monto: number, destino: string,
  opciones?: OpcionesEnvio,
) {
  if (!wallet.publicKey) throw new Error('Conecta tu wallet primero.');
  nombreNegocio = negocioValido(nombreNegocio); idCliente = idValido(idCliente);
  sku = skuValido(sku); descripcion = descripcionValida(descripcion); monto = montoValido(monto);
  const cliente = publica(destino, 'La wallet del reconocimiento');
  await comprobarPrograma(connection);

  const owner = createNoopSigner(address(wallet.publicKey.toBase58()));
  const c = cadena(nombreNegocio, owner.address, idCliente, sku);
  const ixs = [aWeb3(getRegistrarVentaInstruction({ owner, ...c, idCliente, sku, descripcion, monto }))];
  const firmantes: Keypair[] = [];

  const cuenta = await fetchMaybeCliente(rpc, c.cliente);
  if (!cuenta.exists) throw new Error('El cliente no existe en este registro.');
  const compras = cuenta.data.compras + 1; // compras que tendra despues de esta venta
  const hito = hitoAlcanzado(compras);
  let certificado: { hito: number; direccion: string } | null = null;

  if (hito && !yaEmitido(c.registro, idCliente, hito, await leerCertificados(config.coleccion))) {
    const cert = ixsCertificado(umi, wallet.publicKey, config.coleccion, cliente,
      { hito, idCliente, nombreCliente: cuenta.data.nombre, registro: c.registro, negocio: nombreNegocio }, config.uri);
    ixs.push(...cert.ixs); firmantes.push(cert.firmante);
    certificado = { hito, direccion: cert.direccion };
  }

  const firma = await enviarTx(ixs, wallet, connection, opciones, firmantes);
  const proximo = HITOS.find((h) => h > compras) ?? null;
  return { firma, certificado, compras, proximo };
}
```

## Paso 7. Crear `src/components/Certificados.tsx`

Tres paneles: **Colección** (crear o reutilizar, y la URL de metadata), **Pendientes** (emitir con costo en SOL) y **Emitidos**.

```tsx
import { useCallback, useEffect, useState } from 'react';
import { address } from '@solana/kit';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { NEGOCIO_INICIAL } from '../config/interfaz';
import { traducir, enlaceTransaccion } from '../solana/tx';
import { leerRegistro, type RegistroUI } from '../solana/lecturas';
import { HITOS, hitosPendientes, nombreCertificado, uriMetadata, type Emitido } from '../solana/certificados';
import { crearColeccion, emitirCertificado, guardarConfig, leerCertificados, leerConfig, type ConfigReconocimientos } from '../solana/reconocimientos';

const enlaceCuenta = (dir: string) => 'https://explorer.solana.com/address/' + dir + '?cluster=devnet';
const corta = (dir: string) => dir.slice(0, 4) + '…' + dir.slice(-4);

export function Certificados() {
  const wallet = useWallet();
  const { connection } = useConnection();
  const dueno = wallet.publicKey?.toBase58() ?? '';
  const [config, setConfig] = useState<ConfigReconocimientos | null>(null);
  const [negocio, setNegocio] = useState(NEGOCIO_INICIAL);
  const [uri, setUri] = useState('');
  const [coleccionExistente, setColeccionExistente] = useState('');
  const [registro, setRegistro] = useState<RegistroUI | null>(null);
  const [emitidos, setEmitidos] = useState<Emitido[]>([]);
  const [wallets, setWallets] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState(false);
  const [fase, setFase] = useState('');
  const [resultado, setResultado] = useState<{ texto: string; firma: string } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { const c = dueno ? leerConfig(dueno) : null; setConfig(c); setUri(c?.uri ?? ''); setResultado(null); setError(''); }, [dueno]);

  const cargar = useCallback(async () => {
    if (!dueno || !config) return;
    try {
      const [r, e] = await Promise.all([leerRegistro(negocio.trim(), address(dueno)), leerCertificados(config.coleccion)]);
      setRegistro(r); setEmitidos(e);
    } catch (e) { setError(traducir(e)); }
  }, [dueno, config, negocio]);
  useEffect(() => { cargar(); }, [cargar]);

  function actualizar(nueva: ConfigReconocimientos | null) { guardarConfig(dueno, nueva); setConfig(nueva); }
  const estado = { onEstado: (e: 'firma' | 'confirmacion') => setFase(e === 'firma' ? 'Revisa la solicitud en tu wallet…' : 'Esperando confirmación de la red…') };

  async function ejecutar(accion: () => Promise<{ texto: string; firma: string }>) {
    setOcupado(true); setError(''); setResultado(null); setFase('Preparando…');
    try { setResultado(await accion()); await cargar(); } catch (e) { setError(traducir(e)); } finally { setOcupado(false); setFase(''); }
  }

  const crear = (evento: React.FormEvent) => { evento.preventDefault(); ejecutar(async () => {
    const r = await crearColeccion(wallet, connection, negocio, uri, estado);
    actualizar({ coleccion: r.coleccion, uri: r.uri });
    return { texto: 'Colección creada.', firma: r.firma };
  }); };

  const emitir = (idCliente: number, hito: number) => ejecutar(async () => {
    const r = await emitirCertificado(wallet, connection, config!, negocio, idCliente, hito, wallets[idCliente + ':' + hito] ?? '', estado);
    return { texto: `${nombreCertificado(hito)} emitido. Costo: ${r.costoSol.toFixed(6)} SOL.`, firma: r.firma };
  });

  const pendientes = registro && config ? registro.clientes.flatMap((c) =>
    hitosPendientes(registro.direccion, c.idCliente, c.compras, emitidos).map((hito) => ({ cliente: c, hito }))) : [];
  const nombreDe = (id: number) => registro?.clientes.find((c) => c.idCliente === id)?.nombre ?? '#' + id;

  return <>
    <div className="section-heading"><div><p className="eyebrow">METAPLEX CORE · NFT</p><h2>Reconocimientos por compras</h2></div><span className="tag">Hitos: {HITOS.join(', ')} compras</span></div>
    {!wallet.publicKey ? <section className="panel"><p className="help">Conecta la wallet que es autoridad de tu registro.</p></section> : <>
    <div className="two-columns">
      <section className="panel">
        <div className="panel-heading"><h3>Colección</h3><span className="small-note">Con firma</span></div>
        <label>Nombre del negocio<input value={negocio} onChange={(e) => setNegocio(e.target.value)} disabled={ocupado} /></label>
        {!config ? <>
          <form onSubmit={crear}><fieldset disabled={ocupado}>
            <label>URL de la metadata (JSON público)<input value={uri} onChange={(e) => setUri(e.target.value)} placeholder="https://raw.githubusercontent.com/usuario/repo/main/metadata.json" spellCheck={false} required /><span className="help">Se usa para la colección y para cada certificado. Un enlace github.com/…/blob/… se convierte a raw.</span></label>
            <button className="button primary">{ocupado ? 'Creando…' : 'Crear colección'}</button>
          </fieldset></form>
          <details className="technical-details"><summary>Usar una colección que ya creaste</summary>
            <label>Dirección de la colección<input value={coleccionExistente} onChange={(e) => setColeccionExistente(e.target.value)} spellCheck={false} /></label>
            <button className="button secondary" disabled={!coleccionExistente.trim() || !uri.trim()} onClick={() => { try { actualizar({ coleccion: coleccionExistente.trim(), uri: uriMetadata(uri) }); } catch (e) { setError(traducir(e)); } }}>Usar esta colección</button>
          </details>
        </> : <>
          <p className="label">Colección</p><a href={enlaceCuenta(config.coleccion)} target="_blank" rel="noreferrer"><code className="address">{config.coleccion}</code></a>
          <label>Metadata de los certificados<input value={uri} onChange={(e) => setUri(e.target.value)} spellCheck={false} /></label>
          <button className="button secondary" disabled={ocupado || uri === config.uri} onClick={() => { try { actualizar({ ...config, uri: uriMetadata(uri) }); setUri(uriMetadata(uri)); } catch (e) { setError(traducir(e)); } }}>Guardar metadata</button>
          <button className="text-button" onClick={() => actualizar(null)}>Configurar otra colección</button>
        </>}
      </section>
      <section className="panel">
        <div className="panel-heading"><h3>Pendientes</h3><span className="small-note">Clientes que ya alcanzaron un hito</span></div>
        {!config ? <p className="help">Crea la colección primero.</p> : !registro ? <p className="help">No se encontró el registro de “{negocio}” para esta wallet.</p> :
          pendientes.length === 0 ? <p className="help">No hay reconocimientos pendientes. Las ventas con wallet de reconocimiento los emiten automáticamente.</p> :
          pendientes.map(({ cliente, hito }) => <div key={cliente.idCliente + ':' + hito} className="two-fields">
            <label>{cliente.nombre} · {nombreCertificado(hito)}<input value={wallets[cliente.idCliente + ':' + hito] ?? ''} onChange={(e) => setWallets({ ...wallets, [cliente.idCliente + ':' + hito]: e.target.value })} placeholder="Wallet del cliente" spellCheck={false} autoComplete="off" disabled={ocupado} /></label>
            <button className="button" disabled={ocupado || !(wallets[cliente.idCliente + ':' + hito] ?? '').trim()} onClick={() => emitir(cliente.idCliente, hito)}>Emitir</button>
          </div>)}
      </section>
    </div>
    {ocupado && <p className="notice information" role="status">{fase}</p>}
    {resultado && <p className="notice success" role="status"><strong>{resultado.texto}</strong><br/><a href={enlaceTransaccion(resultado.firma)} target="_blank" rel="noreferrer">Ver transacción en Explorer</a></p>}
    {error && <p className="notice error" role="alert">{error}</p>}
    {config && <section className="panel">
      <div className="panel-heading"><h3>Emitidos</h3><button className="text-button" onClick={cargar} disabled={ocupado}>Actualizar</button></div>
      {emitidos.length === 0 ? <p className="help">Todavía no hay certificados en esta colección.</p> :
        <ul>{emitidos.map((e) => <li key={e.direccion}>{nombreCertificado(e.hito)} · {nombreDe(e.cliente)} → <code>{corta(e.owner)}</code> · <a href={enlaceCuenta(e.direccion)} target="_blank" rel="noreferrer">ver asset</a></li>)}</ul>}
    </section>}
    </>}
    <aside className="explanation"><strong>Cada certificado es una cuenta.</strong><p>Con Metaplex Core cada reconocimiento es un Asset: una cuenta propia con dueño, metadata y atributos on-chain (hito, cliente y registro). El negocio paga su renta y no se puede transferir: el plugin PermanentFreezeDelegate lo congela.</p></aside>
  </>;
}
```

## Paso 8. Modificar `src/components/Registro.tsx`

Son cinco cambios.

**8.1 Imports**, debajo del import de `acciones`:

```tsx
import { leerConfig, registrarVentaConReconocimiento } from '../solana/reconocimientos';
import { nombreCertificado } from '../solana/certificados';
```

**8.2 Estado**, debajo de `const [monto, setMonto] = useState('50');`:

```tsx
  const [walletReconocimiento, setWalletReconocimiento] = useState('');
  const [mensajeReconocimiento, setMensajeReconocimiento] = useState('');
```

**8.3 Limpiar el mensaje** al inicio de `ejecutar`. Agrega `setMensajeReconocimiento('');` al final de la primera línea:

```tsx
    setOcupado(true); setFase('Preparando operación…'); setFirma(''); setFirmaFallida(''); setErrorOperacion(''); setAviso(''); setMensajeReconocimiento('');
```

**8.4 Reemplazar el caso `venta`** del `switch`:

```tsx
        case 'venta':
          if (walletReconocimiento.trim()) {
            const config = leerConfig(direccionWallet);
            if (!config) throw new Error('Crea primero la colección en la sección Reconocimientos.');
            const r = await registrarVentaConReconocimiento(wallet, connection, config, nombreNegocio, id, sku, descripcion, importe, walletReconocimiento, opciones);
            resultado = r.firma;
            setMensajeReconocimiento(r.certificado ? nombreCertificado(r.certificado.hito) + ' emitido en la misma transacción.' : r.proximo ? `Próximo reconocimiento a las ${r.proximo} compras.` : '');
          } else resultado = await registrarVenta(wallet, connection, nombreNegocio, id, sku, descripcion, importe, opciones);
          break;
```

**8.5 Campo del formulario y mensaje de éxito.** Inserta esta línea **antes** de `{op === 'devolucion' && <p className="notice subtle">`:

```tsx
            {op === 'venta' && <label>¿Dónde quieres recibir tu reconocimiento? <small>(opcional)</small><input value={walletReconocimiento} onChange={(e) => setWalletReconocimiento(e.target.value)} placeholder="Wallet del cliente" spellCheck={false} autoComplete="off" /><span className="help">Si con esta venta el cliente llega a un hito, su certificado se emite en la misma transacción.</span></label>}
```

En el aviso de éxito, cambia `<strong>Operación confirmada.</strong><br/>` por:

```tsx
<strong>Operación confirmada.</strong>{mensajeReconocimiento && <> {mensajeReconocimiento}</>}<br/>
```

## Paso 9. Modificar `src/App.tsx`

Son cuatro cambios.

**9.1 Import**, debajo del de `Registro`:

```tsx
import { Certificados } from './components/Certificados';
```

**9.2 Tipo de vista:** cambia `useState<'conexion' | 'registro'>` por:

```tsx
useState<'conexion' | 'registro' | 'reconocimientos'>
```

**9.3 Botón del menú**, debajo del botón de "Registro de ventas":

```tsx
        <button className={vista === 'reconocimientos' ? 'nav-item selected' : 'nav-item'} disabled={ocupado || soloDia3} onClick={() => setVista('reconocimientos')}><Icono tipo="vacio" /> Reconocimientos</button>
```

**9.4 Vista:** reemplaza la línea que elige entre `Conexion` y `Registro` por:

```tsx
        {vista === 'conexion' ? <Conexion revision={revision} /> : vista === 'reconocimientos' ? <Certificados /> : <Registro onCambio={() => setRevision((valor) => valor + 1)} onOcupado={setOcupado} />}
```

## Paso 10. Verificar que compila

```bash
npm run verificar
```

**Resultado esperado:** el typecheck y el build terminan sin errores y las 9 pruebas existentes pasan. El bundle crece de unos 713 kB a 1.07 MB por Umi y mpl-core; la advertencia de chunk mayor a 500 kB ya existía.

## Paso 11. Probar en Devnet

```bash
npm run dev
```

| # | Acción | Resultado esperado |
|---|---|---|
| 1 | **Reconocimientos** → pega la URL de tu JSON (puede ser de tipo `blob`) → Crear colección | Una aprobación en la wallet; aparece la dirección de la colección y la URL convertida a `raw` |
| 2 | **Registro** → crea un cliente nuevo y registra su **1.ª venta** con su wallet en "¿Dónde quieres recibir tu reconocimiento?" | "Reconocimiento 1 compra emitido en la misma transacción." En Explorer: 2 instrucciones (programa del registro y Core) |
| 3 | 2.ª venta del mismo cliente con su wallet | Solo la venta y "Próximo reconocimiento a las 3 compras." |
| 4 | 3.ª venta | Se emite "Reconocimiento 3 compras" |
| 5 | **Devolución** de una venta y nueva venta para volver a 3 compras | Solo la venta, **sin certificado duplicado** |
| 6 | Un cliente con compras previas aparece en **Pendientes** → captura su wallet → Emitir | Certificado emitido con su **costo en SOL**. Anótalo para compararlo en el Taller 4 |
| 7 | Abre un certificado en Explorer ("ver asset") | Dueño = wallet del cliente; atributos hito, cliente, nombre, negocio y registro; congelado |
| 8 | Venta **sin** wallet de reconocimiento | Igual que antes del taller |

> **Atajo:** `git apply dia3-reconocimientos-core.patch` sobre la rama creada desde `main` aplica los pasos 3 a 9. Después ejecuta `npm install`.

---

## Errores frecuentes

| Síntoma | Causa probable | Solución |
|---|---|---|
| "Crea primero la colección en la sección Reconocimientos." | No hay configuración para esta wallet en este navegador | Crea la colección o pega su dirección en "Usar una colección que ya creaste" |
| Cambié de navegador y no aparece la colección | La configuración vive en `localStorage` | Pega la dirección de la colección y la URL de la metadata |
| "La metadata debe ser una URL https pública." | La URL no empieza con `https://` o tiene espacios | Usa la URL pública del JSON |
| La wallet o Explorer no muestran la imagen | La URL apunta a la página de GitHub o el JSON no es válido | Abre la URL `raw` en el navegador: debe mostrarse el JSON. Revisa el campo `image` |
| "No se encontró el registro de “…” para esta wallet." | El nombre del negocio no coincide exactamente | Escribe el nombre con el que creaste el registro |
| "Este cliente ya tiene ese reconocimiento." | Ya existe el certificado de ese hito para ese cliente | Es lo esperado: no se duplican |
| "El cliente tiene N compras; el reconocimiento requiere M." | El cliente aún no alcanza el hito (p. ej., tras una devolución) | Registra más ventas |
| La venta no emitió certificado | `compras + 1` no es exactamente 1, 3 o 5, o el certificado ya existía | El mensaje indica el próximo hito; los hitos pasados aparecen en Pendientes |
| "... no es una dirección válida de Solana." | Dirección mal copiada | Copia de nuevo la dirección pública del cliente |
| La sección Emitidos tarda en cargar | `fetchAssetsByCollection` usa `getProgramAccounts`, que el RPC público puede limitar | Pulsa "Actualizar" o usa un RPC dedicado |
| `Cannot find module '@metaplex-foundation/...'` | Faltó el paso 3 | Instala las cuatro dependencias |

## Seguridad y alcance

- **Soulbound permanente:** el certificado no se puede transferir. La autoridad del freeze es la update authority (el negocio).
- **Autoridad única:** la wallet del negocio es autoridad del registro y de la colección. Si se compromete, se pueden emitir certificados falsos.
- **Lo que valida el programa y lo que valida la app:** el programa del registro no sabe nada de los certificados. La app decide cuándo emitir; un usuario técnico podría emitir uno sin cumplir el hito con su propia transacción. Lo que da confianza es que solo la autoridad de la colección puede crear assets en ella.
- **Metadata off-chain:** la imagen y la descripción viven en GitHub; si el archivo cambia o desaparece, el NFT lo refleja. Los atributos on-chain no dependen de ese archivo.
- **Sin llaves privadas en el código:** firma la wallet del navegador; el keypair del asset se genera en memoria y solo firma su creación.
- **Alcance educativo:** la configuración vive en el navegador y la wallet del cliente no se guarda on-chain. No es una implementación para producción.

## Puente con el Taller 4

El Taller 4 emite **los mismos reconocimientos** como **cNFTs** con Bubblegum V2 y reutiliza `certificados.ts`. Datos a comparar:

| Aspecto | Taller 3 · Core | Taller 4 · cNFT |
|---|---|---|
| Dónde vive el certificado | Una cuenta propia | Una hoja de un árbol de Merkle |
| Costo | Renta por certificado (anota el que obtuviste en el paso 11.6) | Árbol al inicio y muy poco por certificado |
| Atributos | Plugin `Attributes` on-chain | Solo en la metadata |
| Consulta | RPC normal (`getProgramAccounts`) | RPC con DAS API |
| Intransferible | `PermanentFreezeDelegate` en cada asset | Colección con plugins + `setNonTransferableV2` |

## Niveles y extensiones

- **Esencial:** pasos 1 a 11.
- **Intermedio:** un JSON de metadata distinto por hito (imagen y descripción propias), y analizar en Explorer las dos instrucciones de la venta con certificado.
- **Avanzado (solo para comentar):** que el programa verifique on-chain que un certificado pertenece a la colección del negocio, por ejemplo para dar beneficios a quien lo tenga.
