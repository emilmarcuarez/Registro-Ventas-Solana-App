# PROMPT · Integrar reconocimientos NFT (Metaplex Core) en un proyecto derivado de Registro-Ventas-Solana-App

> **Para el participante.** Coloca este archivo en la carpeta de trabajo que contiene tu proyecto y el repositorio `Solana-NFTs-Template`. Abre esa carpeta con una IA que tenga acceso a los archivos y a la terminal (Claude Code, Cursor, Copilot Agent, Codex u otra) y escribe:
>
> `Lee PROMPT_Integrar_Reconocimientos_Core.md y sigue sus instrucciones. Mi proyecto está en la carpeta <NOMBRE_DE_TU_CARPETA>.`
>
> La IA analizará tu proyecto, te mostrará un resumen y te pedirá confirmación antes de escribir código.

---

## 0. Tu rol y objetivo

Eres un asistente de desarrollo con acceso al sistema de archivos y a la terminal. Vas a agregar al frontend de un proyecto de Solana del usuario un sistema de **reconocimientos NFT por hitos**:

1. El usuario (autoridad de su programa) crea una **colección de Metaplex Core** con una URL de metadata pública.
2. Cuando ejecuta la instrucción de su programa que **incrementa un contador** de una entidad (en la referencia, `registrar_venta` incrementa `compras` del `Cliente`) y el contador llega **exactamente** a un hito (por defecto 1, 3 y 5), se emite un certificado NFT a la wallet indicada **en la misma transacción**.
3. Una vista lista las entidades que ya pasaron un hito sin certificado (pendientes), permite emitirlos midiendo su costo en SOL, y muestra los emitidos.

Cada certificado es un **Asset de Metaplex Core**, intransferible (`PermanentFreezeDelegate` congelado) y con atributos on-chain (`Attributes`) que lo enlazan con las cuentas del programa.

Este procedimiento ya se implementó y se **verificó en Devnet con wallet real** en el proyecto de referencia **Registro de Ventas**. El ejemplo aparece completo en este documento: síguelo como patrón y adáptalo al proyecto del usuario. **No inventes APIs, comandos ni nombres**: todo nombre de cuenta, campo, función o constante debe salir de los archivos del proyecto.

## 1. Contexto

### 1.1 El template

El proyecto del usuario es un fork o una copia adaptada de `https://github.com/WayLearnLatam/Registro-Ventas-Solana-App`. Puede tener **otro dominio** (biblioteca, inventario, citas, etc.), con otras cuentas, campos, seeds e instrucciones, pero conserva esta estructura:

| Ruta | Contenido | Uso en este trabajo |
|---|---|---|
| `programa/src/lib.rs` | Programa Anchor | Identificar la instrucción que incrementa el contador y la cuenta que lo guarda |
| `idl.json`, `src/config/programa.json` | IDL y Program ID | Comprobar que el IDL del usuario está importado (`esReferencia: false`) |
| `clients/js/src/generated/` | Cliente de Codama | `get<Instruccion>Instruction`, `fetchMaybe<Cuenta>` |
| `src/solana/pdas.ts` | Derivación de PDAs (por ejemplo `cadena`, `pdaRegistro`, `pdaCliente`) | Direcciones de la raíz y de la entidad |
| `src/solana/lecturas.ts` | Lectura de la jerarquía (por ejemplo `leerRegistro`) | Listar entidades y su contador en la vista |
| `src/solana/acciones.ts` | Envío de cada instrucción | **Patrón de referencia. No se modifica**: los comandos `clase:*` lo reemplazan |
| `src/solana/tx.ts` | `aWeb3`, `confirmarEnvio`, `traducir`, `enlaceTransaccion`, `WalletFirma`, `OpcionesEnvio` | Convertir y confirmar |
| `src/solana/seguridad.ts` | `comprobarDevnet`, `comprobarPrograma` | Verificaciones previas |
| `src/solana/validaciones.ts` | Validadores | Validar antes de construir instrucciones |
| `src/solana/conexion.ts` | `ENDPOINT` y `rpc` | Crear Umi y leer cuentas |
| `src/components/`, `src/App.tsx`, `src/config/interfaz.ts` | Interfaz, menú y textos iniciales | Campo nuevo, vista nueva y nombre por defecto |

### 1.2 El repositorio de referencia de NFTs

`https://github.com/WayLearnLatam/Solana-NFTs-Template` contiene en `src/ntfs-funciones.ts` y `src/App.tsx` las funciones `initUmi`, `createNftCollection`, `createAsset`, `addAttributes`, `addFreezeDelegate` y `getCollection` (Metaplex Core con Umi). Solo se usa como **fuente a adaptar**: no se instala ni se hace fork. Importa `@metaplex-foundation/umi-signer-wallet-adapters` sin declararla; aquí no se usa.

### 1.3 Principios

- **El programa on-chain no cambia.** La transacción combina la instrucción del programa (Codama → `aWeb3`) con la creación del asset (Umi → `toWeb3JsInstruction`).
- **Umi solo arma instrucciones**, con `createNoopSigner` para el negocio. La wallet de la app firma todo.
- **Atomicidad:** venta y certificado en una transacción; si una falla, ninguna se aplica.
- **Independencia:** este taller parte de `main` y no requiere integraciones de otros talleres.

## 2. Precondiciones (verifícalas antes de empezar)

```
<carpeta-de-trabajo>/
├── <proyecto-del-usuario>/          ← derivado del template, adaptado y subido a GitHub
└── Solana-NFTs-Template/            ← clonado (no fork)
```

Comprueba, sin modificar nada:

1. Existen `idl.json` y `clients/js/src/generated/`.
2. `src/config/programa.json` tiene `"esReferencia": false`. Si es `true`, detente y pide al usuario ejecutar `npm run configurar:idl -- ./ruta/a/su-idl.json` (más `--program-id <ID>` si hace falta) y luego `npm run cliente`.
3. Existe `node_modules`. Si no, ejecuta `npm install` (**no** `npm ci`).
4. Existen `src/solana/tx.ts` (con `aWeb3` y `confirmarEnvio`), `src/solana/pdas.ts` y `src/solana/lecturas.ts`. Si faltan, el proyecto no sigue el template: informa al usuario y detente.
5. Existe `Solana-NFTs-Template/`. Si no: `git clone https://github.com/WayLearnLatam/Solana-NFTs-Template.git`.
6. Node.js es versión 22.12 o superior y menor que 25.
7. `git status` está limpio. Propón crear una rama desde `main`: `git checkout main && git checkout -b taller-3-reconocimientos`.
8. Pregunta al usuario por la **URL pública de su JSON de metadata** si no la tiene a mano. No es necesaria para escribir el código, pero sí para probar.

## 3. Fase 1 · Análisis del proyecto (solo lectura)

Lee completos `programa/src/lib.rs`, `src/solana/acciones.ts`, `pdas.ts`, `lecturas.ts`, `tx.ts`, `validaciones.ts`, `seguridad.ts`, `conexion.ts`, el componente del formulario de operaciones, `src/App.tsx`, `src/config/interfaz.ts` y los archivos relacionados de `clients/js/src/generated/`.

Construye un **Mapa del proyecto**:

1. **Entidad que recibe el reconocimiento** y su cuenta (en la referencia, `Cliente`).
2. **Contador** que define los hitos: campo, tipo y qué instrucciones lo **incrementan** y lo **decrementan** (en la referencia, `compras: u16`: lo incrementa `registrar_venta` y lo decrementa `hacer_devolucion`).
3. **Instrucción de disparo:** la que incrementa el contador en 1. Anota su función de Codama, sus cuentas y argumentos, y cómo la construye `acciones.ts` (validaciones, `createNoopSigner`, `cadena` o derivación equivalente).
4. **Firmante:** confirma que la instrucción la firma la **misma wallet** que será autoridad de la colección. Si la firma otra parte, detente y consulta.
5. **Identificadores para los atributos:** id de la entidad, un nombre legible de la entidad, nombre de la cuenta raíz y dirección de la cuenta raíz (en la referencia: `cliente`, `nombre`, `negocio` y `registro`).
6. **Lectura para la vista:** función de `lecturas.ts` que devuelve las entidades con su contador.
7. **Formulario:** componente y caso del `switch` donde se ejecuta la instrucción de disparo.
8. **Hitos:** propone `[1, 3, 5]` o valores coherentes con el dominio.

**Casos que requieren decisión del usuario.** Pregúntale antes de continuar si:

- No existe un contador explícito. Propón derivarlo, por ejemplo con la longitud de un `Vec<Pubkey>` como `historial`, y explica que la emisión automática debe calcular el valor **después** de la instrucción.
- El contador no se incrementa exactamente en 1 por instrucción. Entonces la condición debe ser "cruza el hito", no "es igual al hito".
- Hay varias entidades o contadores candidatos.

Muestra el mapa en un resumen breve: entidad, contador, instrucción de disparo, firmante, atributos, hitos y archivos que se crearán o modificarán. **Espera su confirmación** antes de escribir archivos.

## 4. Fase 2 · Dependencias

Desde la raíz del proyecto:

```bash
npm install @metaplex-foundation/mpl-core@^1.10.0 @metaplex-foundation/umi@^1.5.1 @metaplex-foundation/umi-bundle-defaults@^1.5.1 @metaplex-foundation/umi-web3js-adapters@^1.5.1
```

## 5. Fase 3 · Archivos

Cada archivo indica **qué cambia** y el **ejemplo de referencia verificado**. Reproduce la estructura y adapta solo los nombres y la lógica de dominio.

### 5.1 `src/solana/certificados.ts` (lógica común)

Igual en cualquier proyecto. Adapta solo `HITOS`, el texto de `nombreCertificado` y los nombres de los campos de `Emitido` (`cliente`, `registro`) si el dominio lo pide. Si el contador no avanza de uno en uno, cambia `hitoAlcanzado` por una función que reciba el valor anterior y el nuevo, y devuelva el hito cruzado.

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

### 5.2 `src/solana/certificadoCore.ts` (instrucciones de Metaplex Core, sin wallet)

**Cambios respecto al template:**

| Template | `certificadoCore.ts` |
|---|---|
| `initUmi` / `walletAdapterIdentity`: Umi firma | `crearUmi(endpoint)` + `createNoopSigner(negocio)`: firma la wallet |
| `.sendAndConfirm(umi)` | `.getInstructions().map(toWeb3JsInstruction)` |
| `fetchCollection` antes de `create` | `{ publicKey, oracles: [], lifecycleHooks: [] }` (colección sin plugins externos) |
| `addAttributes` / `addFreezeDelegate` después de crear | Plugins `Attributes` + `PermanentFreezeDelegate` **en `create`** |
| `getCollection` | `fetchAssetsByCollection` |

**Reglas de adaptación:**

- Ajusta las claves de `Attributes` a los identificadores del Mapa. Conserva `hito` y la dirección de la cuenta raíz, que son necesarias para evitar duplicados.
- Los valores de `Attributes` son **strings**: convierte números con `String(...)`.
- Conserva `owner` = wallet del beneficiario, y `authority` y `payer` = negocio.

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

### 5.3 `src/solana/reconocimientos.ts` (combina con el programa y envía)

**Reglas de adaptación:**

- Renombra `registrarVentaConReconocimiento` según la instrucción de disparo.
- Construye la instrucción del programa **exactamente como en `acciones.ts`** y conviértela con `aWeb3`. La instrucción del programa va **primero**.
- **Antes de enviar**, lee la cuenta de la entidad (`fetchMaybe<Cuenta>`) y calcula el contador **después** de la instrucción.
- Emite solo si se alcanza un hito **y** `yaEmitido` es falso (el contador puede bajar y volver a subir).
- El keypair del asset va en `signers` de `wallet.sendTransaction`.
- `emitirCertificado` valida que la entidad exista, que su contador sea ≥ hito y que no esté emitido, y mide el costo con `getBalance` antes y después.
- Conserva los mensajes en español y el `try/catch` alrededor de `localStorage`.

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

### 5.4 `src/components/Certificados.tsx` (nueva vista)

Adapta la función de lectura (`leerRegistro` o su equivalente), los nombres de la entidad y los textos del dominio. Conserva los tres paneles: Colección, Pendientes y Emitidos. Reutiliza las clases CSS existentes.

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

### 5.5 Formulario de operaciones y `App.tsx`

**Reglas:**

- Agrega en la operación de disparo un campo **opcional** con la etiqueta `¿Dónde quieres recibir tu reconocimiento?` y la ayuda correspondiente.
- Si el campo está vacío, se llama a la función original de `acciones.ts`. **El flujo original no debe cambiar.**
- Si el campo tiene valor y no hay configuración, lanza `Crea primero la colección en la sección Reconocimientos.`.
- Muestra en el aviso de éxito si se emitió el certificado o cuál es el próximo hito.
- En `App.tsx`, agrega `'reconocimientos'` al tipo de vista, un botón en el menú con las mismas reglas de `disabled` que los demás y la vista `<Certificados />`.

**Ejemplo verificado (diff de la referencia):**

```diff
diff --git a/src/App.tsx b/src/App.tsx
index 9ed6530..1d0c82e 100644
--- a/src/App.tsx
+++ b/src/App.tsx
@@ -3,6 +3,7 @@ import { useConnection, useWallet } from '@solana/wallet-adapter-react';
 import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
 import { Conexion } from './components/Conexion';
 import { Registro } from './components/Registro';
+import { Certificados } from './components/Certificados';
 import { Icono } from './components/Icono';
 import aula from './config/aula.json';
 import programa from './config/programa.json';
@@ -11,7 +12,7 @@ import { ENDPOINT } from './solana/conexion';
 import { comprobarDevnet } from './solana/seguridad';
 
 export default function App() {
-  const [vista, setVista] = useState<'conexion' | 'registro'>(aula.pantallaInicial === 'conexion' ? 'conexion' : 'registro');
+  const [vista, setVista] = useState<'conexion' | 'registro' | 'reconocimientos'>(aula.pantallaInicial === 'conexion' ? 'conexion' : 'registro');
   const [revision, setRevision] = useState(0);
   const [ocupado, setOcupado] = useState(false);
   const { publicKey } = useWallet();
@@ -31,13 +32,14 @@ export default function App() {
       <nav aria-label="Secciones de la aplicación">
         <button className={vista === 'conexion' ? 'nav-item selected' : 'nav-item'} disabled={ocupado} onClick={() => setVista('conexion')}><Icono tipo="conexion" /> Conexión</button>
         <button className={vista === 'registro' ? 'nav-item selected' : 'nav-item'} disabled={ocupado || soloDia3} onClick={() => setVista('registro')}><Icono tipo="registro" /> Registro de ventas{soloDia3 && <small>Día 4</small>}</button>
+        <button className={vista === 'reconocimientos' ? 'nav-item selected' : 'nav-item'} disabled={ocupado || soloDia3} onClick={() => setVista('reconocimientos')}><Icono tipo="vacio" /> Reconocimientos</button>
       </nav>
       <div className="sidebar-bottom"><p>Aprende construyendo.</p><span>Datos de práctica · Solana Devnet</span><a href="https://github.com/WayLearnLatam" target="_blank" rel="noreferrer">Comunidad y recursos</a></div>
     </aside>
     <div className="main-area">
       <header className="topbar"><div><span className="topbar-title">{TITULO_APP}</span><span className={errorRed ? 'network-badge warning' : 'network-badge'}>{red}</span></div><WalletMultiButton>{publicKey ? publicKey.toBase58().slice(0, 4) + '…' + publicKey.toBase58().slice(-4) : 'Conectar wallet'}</WalletMultiButton></header>
       <main>
-        {vista === 'conexion' ? <Conexion revision={revision} /> : <Registro onCambio={() => setRevision((valor) => valor + 1)} onOcupado={setOcupado} />}
+        {vista === 'conexion' ? <Conexion revision={revision} /> : vista === 'reconocimientos' ? <Certificados /> : <Registro onCambio={() => setRevision((valor) => valor + 1)} onOcupado={setOcupado} />}
         <footer className="app-footer"><span>RPC: {new URL(ENDPOINT).hostname}</span><details><summary>{programa.esReferencia ? 'Programa de referencia' : 'Programa configurado'}</summary><code className="address">{programa.programId}</code></details></footer>
       </main>
     </div>
diff --git a/src/components/Registro.tsx b/src/components/Registro.tsx
index 0e9297a..fd13be4 100644
--- a/src/components/Registro.tsx
+++ b/src/components/Registro.tsx
@@ -7,6 +7,8 @@ import { leerRegistro, type RegistroUI } from '../solana/lecturas';
 import { negocioValido } from '../solana/validaciones';
 import { ErrorTransaccion, ErrorConfirmacionPendiente, enlaceTransaccion, traducir, type OpcionesEnvio } from '../solana/tx';
 import { crearRegistro, crearCliente, registrarVenta, cambiarMonto, hacerDevolucion } from '../solana/acciones';
+import { leerConfig, registrarVentaConReconocimiento } from '../solana/reconocimientos';
+import { nombreCertificado } from '../solana/certificados';
 
 type Operacion = 'registro' | 'cliente' | 'venta' | 'monto' | 'devolucion';
 const operaciones: { id: Operacion; texto: string }[] = [
@@ -31,6 +33,8 @@ export function Registro({ onCambio, onOcupado }: { onCambio: () => void; onOcup
   const [sku, setSku] = useState('CAF01');
   const [descripcion, setDescripcion] = useState('Cafe americano');
   const [monto, setMonto] = useState('50');
+  const [walletReconocimiento, setWalletReconocimiento] = useState('');
+  const [mensajeReconocimiento, setMensajeReconocimiento] = useState('');
   const [ocupado, setOcupado] = useState(false);
   const [fase, setFase] = useState('');
   const [firma, setFirma] = useState('');
@@ -63,7 +67,7 @@ export function Registro({ onCambio, onOcupado }: { onCambio: () => void; onOcup
 
   async function ejecutar(evento: React.FormEvent) {
     evento.preventDefault();
-    setOcupado(true); setFase('Preparando operación…'); setFirma(''); setFirmaFallida(''); setErrorOperacion(''); setAviso('');
+    setOcupado(true); setFase('Preparando operación…'); setFirma(''); setFirmaFallida(''); setErrorOperacion(''); setAviso(''); setMensajeReconocimiento('');
     const nombreNegocio = negocio.trim();
     const direccionWallet = walletDireccion;
     const opciones: OpcionesEnvio = { onEstado: (estado) => setFase(estado === 'firma' ? 'Revisa la solicitud en tu wallet…' : 'Esperando confirmación de la red…') };
@@ -73,7 +77,15 @@ export function Registro({ onCambio, onOcupado }: { onCambio: () => void; onOcup
       switch (op) {
         case 'registro': resultado = await crearRegistro(wallet, connection, nombreNegocio, opciones); break;
         case 'cliente': resultado = await crearCliente(wallet, connection, nombreNegocio, nombre, opciones); break;
-        case 'venta': resultado = await registrarVenta(wallet, connection, nombreNegocio, id, sku, descripcion, importe, opciones); break;
+        case 'venta':
+          if (walletReconocimiento.trim()) {
+            const config = leerConfig(direccionWallet);
+            if (!config) throw new Error('Crea primero la colección en la sección Reconocimientos.');
+            const r = await registrarVentaConReconocimiento(wallet, connection, config, nombreNegocio, id, sku, descripcion, importe, walletReconocimiento, opciones);
+            resultado = r.firma;
+            setMensajeReconocimiento(r.certificado ? nombreCertificado(r.certificado.hito) + ' emitido en la misma transacción.' : r.proximo ? `Próximo reconocimiento a las ${r.proximo} compras.` : '');
+          } else resultado = await registrarVenta(wallet, connection, nombreNegocio, id, sku, descripcion, importe, opciones);
+          break;
         case 'monto': resultado = await cambiarMonto(wallet, connection, nombreNegocio, id, sku, importe, opciones); break;
         case 'devolucion': resultado = await hacerDevolucion(wallet, connection, nombreNegocio, id, sku, opciones); break;
       }
@@ -119,6 +131,7 @@ export function Registro({ onCambio, onOcupado }: { onCambio: () => void; onOcup
             {(op === 'venta' || op === 'monto' || op === 'devolucion') && <div className="two-fields"><label>ID del cliente<input type="number" min="1" max="65535" step="1" value={idCliente} onChange={(e) => setIdCliente(e.target.value)} required /></label><label>SKU<input value={sku} onChange={(e) => setSku(e.target.value)} required /></label></div>}
             {op === 'venta' && <label>Descripción<input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} required /></label>}
             {(op === 'venta' || op === 'monto') && <label>{op === 'monto' ? 'Nuevo importe' : 'Importe'}<input type="number" min="1" max="4294967295" step="1" value={monto} onChange={(e) => setMonto(e.target.value)} required /><span className="help">Unidades enteras del ejercicio. No representa una transferencia de SOL.</span></label>}
+            {op === 'venta' && <label>¿Dónde quieres recibir tu reconocimiento? <small>(opcional)</small><input value={walletReconocimiento} onChange={(e) => setWalletReconocimiento(e.target.value)} placeholder="Wallet del cliente" spellCheck={false} autoComplete="off" /><span className="help">Si con esta venta el cliente llega a un hito, su certificado se emite en la misma transacción.</span></label>}
             {op === 'devolucion' && <p className="notice subtle">Esta operación quita la venta del historial y cierra su cuenta. No realiza un reembolso comercial.</p>}
             <button className="button primary" type="submit" disabled={!negocio.trim()}>{ocupado ? 'Operación en curso…' : operaciones.find((item) => item.id === op)!.texto}</button>
           </fieldset>
@@ -126,7 +139,7 @@ export function Registro({ onCambio, onOcupado }: { onCambio: () => void; onOcup
         {!wallet.publicKey && <p className="help">Conecta tu wallet de práctica para realizar operaciones.</p>}
         {esOtraAutoridad && wallet.publicKey && <p className="notice subtle">Estás consultando otra autoridad. Para escribir, utiliza el registro de la wallet conectada.</p>}
         {ocupado && <p className="notice information" role="status">{fase}</p>}
-        {firma && <p className="notice success" role="status"><strong>Operación confirmada.</strong><br/><a href={enlaceTransaccion(firma)} target="_blank" rel="noreferrer">Ver transacción en Explorer</a></p>}
+        {firma && <p className="notice success" role="status"><strong>Operación confirmada.</strong>{mensajeReconocimiento && <> {mensajeReconocimiento}</>}<br/><a href={enlaceTransaccion(firma)} target="_blank" rel="noreferrer">Ver transacción en Explorer</a></p>}
         {errorOperacion && <p className="notice error" role="alert">{errorOperacion}{firmaFallida && <><br/><a href={enlaceTransaccion(firmaFallida)} target="_blank" rel="noreferrer">Revisar transacción en Explorer</a></>}</p>}
         {aviso && <p className="notice subtle">{aviso}</p>}
       </section>
```

## 6. Fase 4 · Verificación

1. Desde la raíz del proyecto: `npm run verificar` (typecheck, pruebas existentes y build). Si no existe ese script, usa `npx tsc -b` y `npm run build`.
2. **Tamaño de la transacción.** Arma, en un script temporal dentro de `.prueba/` y ejecutado con `npx tsx`, la transacción de disparo + certificado con valores en el **peor caso**: nombres al máximo de `#[max_len]` y URI de 200 caracteres. Serialízala con un `recentBlockhash` cualquiera y firma con keypairs generados. Debe medir **≤ 1232 bytes**. En la referencia: 902 bytes en un caso normal y 1027 en el peor caso. Si se excede, reduce los atributos y avisa al usuario. Elimina `.prueba/` al terminar.
3. **Contenido de la instrucción.** En el mismo script, decodifica la instrucción con `getCreateV2InstructionDataSerializer().deserialize(ix.data)` de `@metaplex-foundation/mpl-core`. Confirma el nombre, la URI, los atributos y el plugin `PermanentFreezeDelegate` con `frozen: true`.
4. Entrega al usuario la **lista de pruebas en Devnet** (sección 6.1) adaptada a su dominio. No afirmes que funciona en Devnet si no lo ejecutaste.

### 6.1 Pruebas en Devnet (referencia)

| # | Acción | Resultado esperado |
|---|---|---|
| 1 | Crear colección con la URL de metadata (puede ser `blob`) | Una aprobación; dirección de la colección y URL convertida a `raw` |
| 2 | Primera instrucción de disparo de una entidad nueva, con wallet | Certificado del hito 1 en la misma transacción (2 instrucciones en Explorer) |
| 3 | Segunda instrucción de disparo | Solo la instrucción; mensaje con el próximo hito |
| 4 | Tercera instrucción de disparo | Certificado del hito 3 |
| 5 | Reducir el contador (por ejemplo, con una devolución) y volver a subirlo | Sin certificado duplicado |
| 6 | Emitir un pendiente desde la vista | Certificado y costo en SOL |
| 7 | Revisar el asset en Explorer | Dueño = beneficiario; atributos correctos; congelado |
| 8 | Instrucción de disparo sin wallet | Igual que antes de la integración |

## 7. Reglas invariantes

**Siempre:**
- Lee los archivos del proyecto antes de escribir. Todo nombre sale de ahí.
- Muestra el Mapa del proyecto y espera confirmación.
- Arma con Umi y firma con la wallet (`createNoopSigner` + `toWeb3JsInstruction`).
- Pon la instrucción del programa y la del certificado en **una sola transacción**, con la del programa primero.
- Crea los plugins `Attributes` y `PermanentFreezeDelegate` en `create`.
- Revisa duplicados antes de emitir.
- Convierte los enlaces `github.com/…/blob/…` a `raw.githubusercontent.com`.
- Conserva el flujo original cuando el campo está vacío.
- Ejecuta `npm run verificar`, mide el tamaño en el peor caso y reporta con honestidad lo que se ejecutó.

**Nunca:**
- Modificar el programa on-chain, el IDL, `clients/js/src/generated` ni `src/solana/acciones.ts`.
- Usar `walletAdapterIdentity` ni `sendAndConfirm` de Umi para estas operaciones.
- Escribir llaves privadas en el código o en el repositorio.
- Emitir certificados en transacciones posteriores a la instrucción de disparo cuando se pueden incluir en la misma.
- Agregar `addAttributes` o freeze en transacciones aparte.
- Combinar en la misma transacción integraciones de otros talleres (por ejemplo, el cashback): el tamaño excedería el límite.

## 8. Errores frecuentes

| Síntoma | Causa | Solución |
|---|---|---|
| La imagen no aparece en la wallet ni en Explorer | URI de tipo `blob` sin convertir o JSON inválido | Abre la URL `raw` en el navegador: debe mostrarse el JSON con un campo `image` válido |
| `Missing signature` al crear la colección o el certificado | No se pasó el keypair de la cuenta nueva en `signers` | `wallet.sendTransaction(tx, connection, { signers: [firmante] })` |
| `Transaction too large` | Atributos o nombres demasiado largos | Reduce los atributos; mide con el script de la Fase 4 |
| Certificados duplicados | No se revisó `yaEmitido` o el atributo de la cuenta raíz no coincide | Compara por raíz + entidad + hito |
| La sección Emitidos tarda o falla | `fetchAssetsByCollection` usa `getProgramAccounts`, que el RPC público limita | Reintentar o usar un RPC dedicado |
| `import.meta.env` o un error de Vite en scripts de Node | El script importó `conexion.ts` o `reconocimientos.ts` | En scripts de prueba importa solo `certificados.ts`, `certificadoCore.ts`, `pdas.ts` y `tx.ts` |
| "Crea primero la colección…" | No hay configuración en `localStorage` para esa wallet | Crear la colección o pegar su dirección |

## 9. Referencia técnica

| Concepto | Detalle |
|---|---|
| Programa de Metaplex Core | `CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d` |
| Instrucciones por certificado | 1 (`createV2`); en la venta, 2 en total |
| Firmas por transacción | Wallet del negocio + keypair del asset nuevo |
| Cuentas de `createV2` | asset (firmante, escritura), collection (escritura), authority (firmante), payer (firmante, escritura), owner, system program, log wrapper |
| Plugins usados | `Attributes` (`attributeList: { key, value }[]`, valores string) y `PermanentFreezeDelegate` (`frozen: true`, `authority: { type: 'UpdateAuthority' }`) |
| Lectura de emitidos | `fetchAssetsByCollection(umi, coleccion)` → `asset.owner`, `asset.attributes?.attributeList` |
| Costo | Renta de la cuenta del asset (crece con nombre, URI y atributos) + comisión |

## 10. Entregable final

Responde al usuario con:

1. El Mapa del proyecto confirmado.
2. Los archivos creados y modificados (rutas).
3. Los comandos que ejecutaste y su resultado: `npm run verificar`, el tamaño en el peor caso y la decodificación de la instrucción.
4. La lista de pruebas en Devnet adaptada a su dominio, pendiente de ejecutar.
5. Las limitaciones:
   - La configuración vive en `localStorage`.
   - La metadata es off-chain.
   - El programa no valida los certificados.
   - El soulbound es permanente.
   - No se puede combinar en la misma transacción con otras integraciones.
6. Una sugerencia de commit, verificando antes con `git status` que `.prueba/` no aparezca:

   ```bash
   git add -A && git commit -m "Agrega reconocimientos NFT con Metaplex Core"
   ```
