# PROMPT · Integrar cashback con Token-2022 en un proyecto derivado de Registro-Ventas-Solana-App

> **Para el participante.** Coloca este archivo en la carpeta de trabajo que contiene tu proyecto y el repositorio `Solana-Token-SPL-Template`. Abre esa carpeta con una IA que tenga acceso a los archivos y a la terminal (Claude Code, Cursor, Copilot Agent, Codex u otra) y escribe:
>
> `Lee PROMPT_Integrar_Cashback_Token2022.md y sigue sus instrucciones. Mi proyecto está en la carpeta <NOMBRE_DE_TU_CARPETA>.`
>
> La IA analizará tu proyecto, te mostrará un resumen y te pedirá confirmación antes de escribir código.

---

## 0. Tu rol y objetivo

Eres un asistente de desarrollo con acceso al sistema de archivos y a la terminal. Vas a agregar un sistema de **cashback** al frontend de un proyecto de Solana del usuario:

1. El usuario (autoridad de su programa) crea un token **Token-2022** con metadata, 2 decimales, una reserva inicial y la extensión **PermanentDelegate**.
2. Cuando ejecuta la instrucción de su programa que representa una **compra** (o un evento con importe), puede indicar la wallet de un beneficiario. En **la misma transacción** se transfiere a esa wallet un **porcentaje configurable** del importe.
3. Si el programa tiene una instrucción que **revierte** la compra (devolución o cancelación), en la misma transacción se **recupera** el cashback usando el delegado permanente.

Este procedimiento ya se implementó y se **verificó en Devnet con wallet real** en el proyecto de referencia **Registro de Ventas**, y su lógica de tokens se verificó además con LiteSVM. El ejemplo aparece completo en este documento: síguelo como patrón y adáptalo al proyecto del usuario. **No inventes APIs, comandos ni nombres**: todo nombre de cuenta, campo, función o constante debe salir de los archivos del proyecto.

## 1. Contexto

### 1.1 El template

El proyecto del usuario es un fork o una copia adaptada de `https://github.com/WayLearnLatam/Registro-Ventas-Solana-App`. Puede tener **otro dominio** (biblioteca, inventario, citas, etc.), con otras cuentas, campos, seeds e instrucciones, pero conserva esta estructura:

| Ruta | Contenido | Uso en este trabajo |
|---|---|---|
| `programa/src/lib.rs` | Programa Anchor | Leer instrucciones, cuentas, firmantes y campos de importe |
| `idl.json`, `src/config/programa.json` | IDL y Program ID | Comprobar que el IDL del usuario está importado (`esReferencia: false`) |
| `clients/js/src/generated/` | Cliente de Codama | `get<Instruccion>Instruction`, `fetchMaybe<Cuenta>` |
| `src/solana/pdas.ts` | Derivación de PDAs (por ejemplo `cadena(...)`) | Obtener las direcciones de las cuentas de la instrucción |
| `src/solana/acciones.ts` | Envío de cada instrucción | **Patrón de referencia. No se modifica**: los comandos `clase:*` lo reemplazan |
| `src/solana/tx.ts` | `aWeb3`, `confirmarEnvio`, `traducir`, `enlaceTransaccion`, tipos `WalletFirma` y `OpcionesEnvio` | Convertir instrucciones de Codama a web3.js y confirmar |
| `src/solana/seguridad.ts` | `comprobarDevnet`, `comprobarPrograma` | Verificaciones previas al envío |
| `src/solana/validaciones.ts` | Validadores de cada dato | Validar antes de construir instrucciones |
| `src/solana/conexion.ts` | `rpc` de `@solana/kit` | Leer cuentas del programa |
| `src/components/` | Interfaz (por ejemplo `Registro.tsx` y `Conexion.tsx`) | Agregar el campo de recompensa y la nueva vista |
| `src/App.tsx` | Menú lateral y selección de vista | Agregar la vista Cashback |
| `src/config/interfaz.ts` | Textos iniciales (por ejemplo `NEGOCIO_INICIAL`) | Nombre por defecto del token |

### 1.2 El repositorio de referencia de tokens

`https://github.com/WayLearnLatam/Solana-Token-SPL-Template` contiene en `src/App.tsx` las funciones `fnCreateMint`, `fnTransferTokens`, `fnGetATAInfo` y `sendTx` (Token-2022 con `@solana/spl-token` y wallet adapter). Solo se usa como **fuente a adaptar**. No se instala ni se hace fork.

### 1.3 Principio central

**El programa on-chain no cambia.** El cashback se compone en el cliente: una sola transacción combina la instrucción del programa (construida con Codama y convertida con `aWeb3`) con instrucciones de Token-2022. Como una transacción es **atómica**, nunca queda una compra sin su cashback ni un cashback sin su compra.

## 2. Precondiciones (verifícalas antes de empezar)

```
<carpeta-de-trabajo>/
├── <proyecto-del-usuario>/          ← derivado del template, adaptado y subido a GitHub
└── Solana-Token-SPL-Template/       ← clonado (no fork)
```

Comprueba, sin modificar nada:

1. Existen `idl.json` y `clients/js/src/generated/` en el proyecto.
2. `src/config/programa.json` tiene `"esReferencia": false`. Si es `true`, detente y pide al usuario ejecutar `npm run configurar:idl -- ./ruta/a/su-idl.json` (más `--program-id <ID>` si hace falta) y luego `npm run cliente`.
3. Existe `<proyecto>/node_modules`. Si no, ejecuta `npm install` en la raíz del proyecto. Usa `npm install`, **no** `npm ci`.
4. Existen `src/solana/tx.ts` con `aWeb3` y `confirmarEnvio`, y `src/solana/pdas.ts`. Si faltan, el proyecto no sigue el template: informa al usuario y detente.
5. Existe `Solana-Token-SPL-Template/`. Si no: `git clone https://github.com/WayLearnLatam/Solana-Token-SPL-Template.git`.
6. Node.js es versión 22.12 o superior y menor que 25.
7. `git status` está limpio. Propón crear una rama: `git checkout -b taller-2-cashback`.

## 3. Fase 1 · Análisis del proyecto (solo lectura)

Lee completos `programa/src/lib.rs`, `src/solana/acciones.ts`, `src/solana/pdas.ts`, `src/solana/tx.ts`, `src/solana/validaciones.ts`, `src/solana/seguridad.ts`, el componente del formulario de operaciones, `src/App.tsx`, `src/config/interfaz.ts` y los archivos de `clients/js/src/generated/instructions/` y `accounts/` relacionados.

Construye un **Mapa del proyecto**:

1. **Instrucción de compra:** la que registra un evento económico con un **importe** (en la referencia, `registrar_venta` con `monto: u32`). Anota su función de Codama (`get<Instruccion>Instruction` o la versión `Async`), sus cuentas, sus argumentos y cómo la construye `acciones.ts`: validaciones, `createNoopSigner`, derivación de cuentas con `pdas.ts`.
2. **Campo de importe:** nombre en Codama y tipo. `u8`, `u16` y `u32` se manejan como `number`; `u64` y `u128` como `bigint`, y en ese caso usa la variante de la sección 9.2.
3. **Firmante y autoridad:** confirma que la instrucción de compra la firma la **misma wallet** que será mint authority y owner de la reserva (en la referencia, `owner` con `has_one`). Si la firma otra parte, detente y consulta al usuario: el diseño de una sola firma no aplicaría.
4. **Instrucción de reversión (opcional):** la que deshace la compra (en la referencia, `hacer_devolucion`, que cierra la cuenta `Venta`). Anota la cuenta de donde se lee el importe **antes** de revertir.
5. **Componente y operación del formulario** donde se ejecuta la compra (en la referencia, `Registro.tsx`, caso `'venta'` del `switch`) y, si existe, la reversión (caso `'devolucion'`).
6. **Nombre de dominio** para el token (en la referencia, `'Cashback ' + nombre del negocio`) y el valor inicial en `config/interfaz.ts`.

**Casos que requieren decisión del usuario.** Pregúntale antes de continuar si:

- No existe un campo de importe. Propón un cashback **fijo** por evento.
- No existe una instrucción de reversión. Pregunta si conservar `PermanentDelegate`. Sin reversión, su único efecto es que el negocio puede mover tokens de los clientes, así que conviene quitarlo.
- Hay más de una instrucción candidata a "compra".

Muestra el mapa en un resumen breve: tabla con la instrucción de compra, el importe y su tipo, el firmante, la reversión, los archivos que se crearán o modificarán y el texto de los campos nuevos. **Espera su confirmación** antes de escribir archivos.

## 4. Fase 2 · Dependencias

Desde la raíz del proyecto:

```bash
npm install @solana/spl-token@^0.4.15 @solana/spl-token-metadata@^0.1.6
```

## 5. Fase 3 · Archivos

Cada archivo indica **qué cambia** respecto al template y el **ejemplo de referencia verificado**. Reproduce la estructura y adapta solo los nombres y la lógica de dominio.

### 5.1 `src/solana/cashback.ts` (instrucciones de Token-2022, sin red)

Este archivo es **igual en cualquier proyecto**. Solo cambia si el importe es `u64` o `u128` (sección 9.2) o si el usuario decidió quitar `PermanentDelegate` (sección 9.3).

**Cambios respecto al template:**

| Template | `cashback.ts` |
|---|---|
| `fnCreateMint` y `fnTransferTokens` arman **y envían** | Solo **devuelven instrucciones**, para poder combinarlas con la instrucción del programa |
| Extensión `MetadataPointer` | `MetadataPointer` + `PermanentDelegate` |
| Freeze authority = wallet | `null` |
| Decimales configurables | Fijos en 2 |
| ATA del payer vacía | ATA de reserva + `mintToChecked` en la misma transacción |
| `getAccount` para saber si existe la ATA destino | `createAssociatedTokenAccountIdempotentInstruction` |
| `createTransferInstruction` | `createTransferCheckedInstruction` |
| — | `ixRecuperar`: transferencia inversa firmada por el delegado permanente |

**Ejemplo verificado:**

```ts
import { PublicKey, SystemProgram, type TransactionInstruction } from '@solana/web3.js';
import {
  TOKEN_2022_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID, ExtensionType, getMintLen, TYPE_SIZE, LENGTH_SIZE,
  getAssociatedTokenAddressSync, createAssociatedTokenAccountIdempotentInstruction,
  createInitializeMetadataPointerInstruction, createInitializePermanentDelegateInstruction,
  createInitializeMintInstruction, createMintToCheckedInstruction, createTransferCheckedInstruction,
} from '@solana/spl-token';
import { createInitializeInstruction, pack, type TokenMetadata } from '@solana/spl-token-metadata';

/*
INSTRUCCIONES DEL CASHBACK — funciones puras

Aqui no hay red ni wallet: solo se arman instrucciones. Quien las envia y quien
firma se decide en lealtad.ts. Separarlas permite probarlas y leerlas aisladas.

Todo usa Token-2022 (TOKEN_2022_PROGRAM_ID). Si se omite, spl-token usa el
programa clasico y las extensiones no existen.
*/

export const DECIMALES = 2;           // 1 token = 100 unidades base: permite porcentajes como 2.25
export const RESERVA_INICIAL = 1_000_000; // tokens legibles que se emiten a la reserva del negocio

/** Tokens legibles -> unidades base (enteros). */
export const aBase = (tokens: number) => BigInt(Math.round(tokens * 10 ** DECIMALES));
/** Unidades base -> tokens legibles. */
export const aTokens = (base: bigint) => Number(base) / 10 ** DECIMALES;

/** Cashback en unidades base: porcentaje del monto de la venta, redondeado hacia abajo. */
export function cashbackBase(monto: number, porcentaje: number): bigint {
  if (!(porcentaje > 0 && porcentaje <= 100)) throw new Error('El porcentaje de cashback debe estar entre 0 y 100.');
  return BigInt(Math.floor((monto * porcentaje * 10 ** DECIMALES) / 100));
}

/** ATA de Token-2022: deriva de (owner, programa de token, mint). */
export const ata = (mint: PublicKey, owner: PublicKey) =>
  getAssociatedTokenAddressSync(mint, owner, false, TOKEN_2022_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID);

/** Bytes de la cuenta mint y bytes totales cuando se le agrega la metadata. */
export function tamanoMint(metadata: TokenMetadata) {
  const mintLen = getMintLen([ExtensionType.MetadataPointer, ExtensionType.PermanentDelegate]);
  const metadataLen = TYPE_SIZE + LENGTH_SIZE + pack(metadata).length;
  return { mintLen, totalLen: mintLen + metadataLen };
}

export function metadataDe(mint: PublicKey, negocio: PublicKey, nombre: string, simbolo: string): TokenMetadata {
  return { mint, updateAuthority: negocio, name: nombre, symbol: simbolo, uri: '', additionalMetadata: [] };
}

/*
Crear el token de cashback en UNA transaccion:
  1. cuenta del mint (espacio de mint + extensiones; rent que ya cubre la metadata)
  2-3. extensiones que deben inicializarse ANTES del mint
  4. el mint: decimales y mint authority = negocio, sin freeze authority
  5. metadata embebida en el propio mint
  6-7. ATA de reserva del negocio y emision inicial  <- MINT

Firman: el negocio (paga y es autoridad) y el keypair nuevo del mint.
*/
export function ixsCrearToken(negocio: PublicKey, mint: PublicKey, metadata: TokenMetadata, lamports: number): TransactionInstruction[] {
  const { mintLen } = tamanoMint(metadata);
  const reserva = ata(mint, negocio);
  return [
    SystemProgram.createAccount({ fromPubkey: negocio, newAccountPubkey: mint, space: mintLen, lamports, programId: TOKEN_2022_PROGRAM_ID }),
    createInitializeMetadataPointerInstruction(mint, negocio, mint, TOKEN_2022_PROGRAM_ID),
    // PermanentDelegate: el negocio puede mover tokens de CUALQUIER cuenta de este mint (para recuperar cashback)
    createInitializePermanentDelegateInstruction(mint, negocio, TOKEN_2022_PROGRAM_ID),
    createInitializeMintInstruction(mint, DECIMALES, negocio, null, TOKEN_2022_PROGRAM_ID),
    createInitializeInstruction({
      programId: TOKEN_2022_PROGRAM_ID, metadata: mint, updateAuthority: negocio, mint, mintAuthority: negocio,
      name: metadata.name, symbol: metadata.symbol, uri: metadata.uri,
    }),
    createAssociatedTokenAccountIdempotentInstruction(negocio, reserva, negocio, mint, TOKEN_2022_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID),
    createMintToCheckedInstruction(mint, reserva, negocio, aBase(RESERVA_INICIAL), DECIMALES, [], TOKEN_2022_PROGRAM_ID),
  ];
}

/*
Cashback de una venta: crea la ATA del cliente si no existe y transfiere desde
la reserva del negocio  <- TRANSFER. Firma el negocio, owner de la reserva.
*/
export function ixsCashback(negocio: PublicKey, mint: PublicKey, cliente: PublicKey, cantidad: bigint): TransactionInstruction[] {
  const destino = ata(mint, cliente);
  return [
    createAssociatedTokenAccountIdempotentInstruction(negocio, destino, cliente, mint, TOKEN_2022_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID),
    createTransferCheckedInstruction(ata(mint, negocio), mint, destino, negocio, cantidad, DECIMALES, [], TOKEN_2022_PROGRAM_ID),
  ];
}

/*
Recuperar cashback en una devolucion: mueve tokens de la cuenta del CLIENTE a la
reserva sin la firma del cliente. Solo funciona porque el negocio es el
PermanentDelegate del mint; sin esa extension, Token-2022 rechazaria la firma.
*/
export function ixRecuperar(negocio: PublicKey, mint: PublicKey, cliente: PublicKey, cantidad: bigint): TransactionInstruction {
  return createTransferCheckedInstruction(ata(mint, cliente), mint, ata(mint, negocio), negocio, cantidad, DECIMALES, [], TOKEN_2022_PROGRAM_ID);
}
```

### 5.2 `src/solana/lealtad.ts` (combina con el programa y envía)

**Cambios respecto al template:**

| Template | `lealtad.ts` |
|---|---|
| `sendTx` con `tx.partialSign(mintKp)` | `wallet.sendTransaction(tx, connection, { signers })` |
| Confirmación sin revisar errores | `confirmarEnvio` de `tx.ts` |
| `fnGetATAInfo` | `saldoBase` y `saldoCashback` (0 si la ATA no existe) |
| — | `<accion>ConCashback`: instrucción del programa vía `aWeb3` + `ixsCashback` en una transacción |
| — | `<reversion>ConCashback`: reversión + `ixRecuperar` en una transacción |

**Reglas de adaptación:**

- Renombra `registrarVentaConCashback` y `hacerDevolucionConCashback` según las instrucciones del proyecto.
- Construye la instrucción del programa **exactamente como lo hace `acciones.ts`**: mismos validadores, misma derivación con `pdas.ts` y mismo `createNoopSigner` para la autoridad. Después conviértela con `aWeb3`.
- La instrucción del programa va **primero** y las de Token-2022 después.
- Antes de enviar, comprueba la reserva (`saldoBase` del negocio ≥ cashback) y llama a `comprobarPrograma(connection)`.
- En la reversión, **lee el importe de la cuenta antes de revertir** (`fetchMaybe<Cuenta>`) y recupera `min(cashback calculado, saldo actual del beneficiario)`.
- Conserva los mensajes de error en español y el `try/catch` alrededor de `localStorage`.
- No importes nada de `acciones.ts`.

**Ejemplo verificado:**

```ts
import { Keypair, PublicKey, Transaction, type Connection, type TransactionInstruction } from '@solana/web3.js';
import { getAccount, TokenAccountNotFoundError, TOKEN_2022_PROGRAM_ID } from '@solana/spl-token';
import { address, createNoopSigner } from '@solana/kit';
import { getRegistrarVentaInstruction, getHacerDevolucionInstruction, fetchMaybeVenta } from '../../clients/js/src/generated';
import { cadena } from './pdas';
import { rpc } from './conexion';
import { aWeb3, confirmarEnvio, type WalletFirma, type OpcionesEnvio } from './tx';
import { comprobarDevnet, comprobarPrograma } from './seguridad';
import { negocioValido, idValido, skuValido, descripcionValida, montoValido, texto } from './validaciones';
import { ata, aTokens, cashbackBase, ixsCrearToken, ixsCashback, ixRecuperar, metadataDe, tamanoMint } from './cashback';

/*
CASHBACK — operaciones con firma

Une las instrucciones de cashback.ts con las del programa del registro en una
sola transaccion. Una transaccion es atomica: si cualquiera de sus instrucciones
falla, ninguna se aplica. Por eso una venta nunca queda sin su cashback, ni un
cashback sin su venta.
*/

export type ConfigCashback = { mint: string; porcentaje: number };

// La configuracion vive en el navegador, por wallet. localStorage puede no estar
// disponible (modo privado, iframes), asi que todo acceso va en try/catch.
const clave = (wallet: string) => 'cashback:' + wallet;
export function leerConfig(wallet: string): ConfigCashback | null {
  try { const valor = localStorage.getItem(clave(wallet)); return valor ? JSON.parse(valor) : null; } catch { return null; }
}
export function guardarConfig(wallet: string, config: ConfigCashback) {
  try { localStorage.setItem(clave(wallet), JSON.stringify(config)); } catch { /* sin almacenamiento disponible */ }
}

function publica(valor: string, etiqueta: string): PublicKey {
  try { return new PublicKey(valor.trim()); } catch { throw new Error(etiqueta + ' no es una dirección válida de Solana.'); }
}

/** Envia varias instrucciones en una transaccion firmada por la wallet (y firmantes extra, como un mint nuevo). */
async function enviarTx(ixs: TransactionInstruction[], wallet: WalletFirma, connection: Connection, opciones: OpcionesEnvio = {}, firmantes: Keypair[] = []) {
  if (!wallet.publicKey) throw new Error('Conecta tu wallet primero.');
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
  const tx = new Transaction({ feePayer: wallet.publicKey, blockhash, lastValidBlockHeight }).add(...ixs);
  opciones.onEstado?.('firma');
  const firma = await wallet.sendTransaction(tx, connection, { signers: firmantes, preflightCommitment: 'confirmed' });
  opciones.onEstado?.('confirmacion');
  return confirmarEnvio(connection, { signature: firma, blockhash, lastValidBlockHeight });
}

/** Saldo en unidades base de la ATA de una wallet; 0 si la cuenta todavia no existe. */
async function saldoBase(connection: Connection, mint: PublicKey, owner: PublicKey): Promise<bigint> {
  try { return (await getAccount(connection, ata(mint, owner), 'confirmed', TOKEN_2022_PROGRAM_ID)).amount; }
  catch (error) { if (error instanceof TokenAccountNotFoundError) return 0n; throw error; }
}

export async function saldoCashback(connection: Connection, mint: string, wallet: string): Promise<number> {
  return aTokens(await saldoBase(connection, publica(mint, 'El token'), publica(wallet, 'La wallet')));
}

/** Crea el token de cashback (Token-2022 + metadata + PermanentDelegate) y su reserva inicial. */
export async function crearTokenCashback(wallet: WalletFirma, connection: Connection, nombreNegocio: string, simbolo: string, opciones?: OpcionesEnvio) {
  if (!wallet.publicKey) throw new Error('Conecta tu wallet primero.');
  await comprobarDevnet(connection);
  const negocio = wallet.publicKey;
  const mint = Keypair.generate(); // el mint es una cuenta nueva: su keypair firma solo esta vez
  const metadata = metadataDe(mint.publicKey, negocio, 'Cashback ' + negocioValido(nombreNegocio), texto(simbolo, 'El símbolo', 10));
  const renta = await connection.getMinimumBalanceForRentExemption(tamanoMint(metadata).totalLen);
  const firma = await enviarTx(ixsCrearToken(negocio, mint.publicKey, metadata, renta), wallet, connection, opciones, [mint]);
  return { firma, mint: mint.publicKey.toBase58() };
}

/** registrar_venta + cashback en una sola transaccion. */
export async function registrarVentaConCashback(
  wallet: WalletFirma, connection: Connection, config: ConfigCashback,
  nombreNegocio: string, idCliente: number, sku: string, descripcion: string, monto: number, destino: string,
  opciones?: OpcionesEnvio,
) {
  if (!wallet.publicKey) throw new Error('Conecta tu wallet primero.');
  nombreNegocio = negocioValido(nombreNegocio); idCliente = idValido(idCliente);
  sku = skuValido(sku); descripcion = descripcionValida(descripcion); monto = montoValido(monto);
  const mint = publica(config.mint, 'El token de cashback');
  const cliente = publica(destino, 'La wallet de recompensa');
  if (cliente.equals(wallet.publicKey)) throw new Error('La recompensa debe ir a una wallet distinta de la del negocio.');

  const cantidad = cashbackBase(monto, config.porcentaje);
  if (cantidad === 0n) throw new Error('El importe es muy bajo para generar cashback con ese porcentaje.');
  if (await saldoBase(connection, mint, wallet.publicKey) < cantidad) throw new Error('La reserva de cashback no alcanza para esta venta.');
  await comprobarPrograma(connection);

  const owner = createNoopSigner(address(wallet.publicKey.toBase58()));
  const { registro, cliente: cuentaCliente, venta } = cadena(nombreNegocio, owner.address, idCliente, sku);
  const ixVenta = aWeb3(getRegistrarVentaInstruction({ owner, registro, cliente: cuentaCliente, venta, idCliente, sku, descripcion, monto }));

  const firma = await enviarTx([ixVenta, ...ixsCashback(wallet.publicKey, mint, cliente, cantidad)], wallet, connection, opciones);
  return { firma, cashback: aTokens(cantidad) };
}

/*
hacer_devolucion + recuperacion del cashback en una sola transaccion.
Se recupera el porcentaje ACTUAL del monto de la venta, limitado al saldo del
cliente (si ya gasto sus tokens, solo se recupera lo que tenga).
*/
export async function hacerDevolucionConCashback(
  wallet: WalletFirma, connection: Connection, config: ConfigCashback,
  nombreNegocio: string, idCliente: number, sku: string, destino: string,
  opciones?: OpcionesEnvio,
) {
  if (!wallet.publicKey) throw new Error('Conecta tu wallet primero.');
  nombreNegocio = negocioValido(nombreNegocio); idCliente = idValido(idCliente); sku = skuValido(sku);
  const mint = publica(config.mint, 'El token de cashback');
  const cliente = publica(destino, 'La wallet de recompensa');
  await comprobarPrograma(connection);

  const owner = createNoopSigner(address(wallet.publicKey.toBase58()));
  const { registro, cliente: cuentaCliente, venta } = cadena(nombreNegocio, owner.address, idCliente, sku);
  const cuentaVenta = await fetchMaybeVenta(rpc, venta);
  if (!cuentaVenta.exists) throw new Error('Esa venta no existe o ya fue devuelta.');

  const disponible = await saldoBase(connection, mint, cliente);
  const calculado = cashbackBase(cuentaVenta.data.monto, config.porcentaje);
  const recuperar = calculado < disponible ? calculado : disponible;

  const ixs = [aWeb3(getHacerDevolucionInstruction({ owner, registro, cliente: cuentaCliente, venta, idCliente, sku }))];
  if (recuperar > 0n) ixs.push(ixRecuperar(wallet.publicKey, mint, cliente, recuperar));

  const firma = await enviarTx(ixs, wallet, connection, opciones);
  return { firma, recuperado: aTokens(recuperar) };
}
```

### 5.3 `src/components/Cashback.tsx` (nueva vista)

Casi **igual en cualquier proyecto**. Adapta el valor inicial (`NEGOCIO_INICIAL` o su equivalente en `config/interfaz.ts`), el prefijo del nombre del token y los textos del dominio. Reutiliza las clases CSS existentes del proyecto: `panel`, `two-columns`, `button`, `notice`, `help`, etc.

**Ejemplo verificado:**

```tsx
import { useEffect, useState } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { NEGOCIO_INICIAL } from '../config/interfaz';
import { traducir, enlaceTransaccion } from '../solana/tx';
import { crearTokenCashback, guardarConfig, leerConfig, saldoCashback, type ConfigCashback } from '../solana/lealtad';
import { RESERVA_INICIAL } from '../solana/cashback';

const formato = (valor: number) => valor.toLocaleString('es-MX', { maximumFractionDigits: 2 });
const enlaceCuenta = (dir: string) => 'https://explorer.solana.com/address/' + dir + '?cluster=devnet';

export function Cashback() {
  const wallet = useWallet();
  const { connection } = useConnection();
  const dueno = wallet.publicKey?.toBase58() ?? '';
  const [config, setConfig] = useState<ConfigCashback | null>(null);
  const [negocio, setNegocio] = useState(NEGOCIO_INICIAL);
  const [simbolo, setSimbolo] = useState('CBK');
  const [mintExistente, setMintExistente] = useState('');
  const [reserva, setReserva] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [fase, setFase] = useState('');
  const [firma, setFirma] = useState('');
  const [error, setError] = useState('');
  const [consulta, setConsulta] = useState('');
  const [saldoConsulta, setSaldoConsulta] = useState<number | null>(null);

  useEffect(() => { setConfig(dueno ? leerConfig(dueno) : null); setFirma(''); setError(''); }, [dueno]);
  useEffect(() => {
    setReserva(null);
    if (config && dueno) saldoCashback(connection, config.mint, dueno).then(setReserva).catch((e) => setError(traducir(e)));
  }, [config, dueno, connection, firma]);

  function actualizar(nueva: ConfigCashback | null) {
    if (nueva) guardarConfig(dueno, nueva);
    else { try { localStorage.removeItem('cashback:' + dueno); } catch { /* sin almacenamiento */ } }
    setConfig(nueva);
  }

  async function crear(evento: React.FormEvent) {
    evento.preventDefault(); setOcupado(true); setError(''); setFirma(''); setFase('Preparando token…');
    try {
      const r = await crearTokenCashback(wallet, connection, negocio, simbolo, { onEstado: (e) => setFase(e === 'firma' ? 'Revisa la solicitud en tu wallet…' : 'Esperando confirmación de la red…') });
      actualizar({ mint: r.mint, porcentaje: config?.porcentaje ?? 5 }); setFirma(r.firma);
    } catch (e) { setError(traducir(e)); } finally { setOcupado(false); setFase(''); }
  }

  async function consultar(evento: React.FormEvent) {
    evento.preventDefault(); setSaldoConsulta(null); setError('');
    try { setSaldoConsulta(await saldoCashback(connection, config!.mint, consulta)); } catch (e) { setError(traducir(e)); }
  }

  return <>
    <div className="section-heading"><div><p className="eyebrow">TOKEN-2022 · SPL</p><h2>Cashback del negocio</h2></div><span className="tag">Token de recompensa</span></div>
    {!wallet.publicKey ? <section className="panel"><p className="help">Conecta la wallet que es autoridad de tu registro para configurar el cashback.</p></section> :
    <div className="two-columns">
      <section className="panel">
        <div className="panel-heading"><h3>Token de cashback</h3><span className="small-note">Con firma</span></div>
        {!config ? <>
          <form onSubmit={crear}><fieldset disabled={ocupado}>
            <label>Nombre del negocio<input value={negocio} onChange={(e) => setNegocio(e.target.value)} required /></label>
            <label>Símbolo<input value={simbolo} maxLength={10} onChange={(e) => setSimbolo(e.target.value)} required /></label>
            <p className="help">Crea un token Token-2022 con metadata, 2 decimales y una reserva de {formato(RESERVA_INICIAL)} tokens. Tu wallet será la autoridad del mint y su delegado permanente.</p>
            <button className="button primary">{ocupado ? 'Creando…' : 'Crear token y reserva'}</button>
          </fieldset></form>
          <details className="technical-details"><summary>Usar un token que ya creaste</summary>
            <label>Dirección del mint<input value={mintExistente} onChange={(e) => setMintExistente(e.target.value)} spellCheck={false} /></label>
            <button className="button secondary" disabled={!mintExistente.trim()} onClick={() => actualizar({ mint: mintExistente.trim(), porcentaje: 5 })}>Usar este token</button>
          </details>
        </> : <>
          <p className="label">Mint</p><a href={enlaceCuenta(config.mint)} target="_blank" rel="noreferrer"><code className="address">{config.mint}</code></a>
          <p className="balance">{reserva === null ? '—' : formato(reserva)} <span>tokens en reserva</span></p>
          <label>Porcentaje de cashback por compra<input type="number" min="0.5" max="100" step="0.5" value={config.porcentaje} onChange={(e) => { const p = Number(e.target.value); if (p > 0 && p <= 100) actualizar({ ...config, porcentaje: p }); }} /></label>
          <p className="help">Una compra de 100 regresa {formato(config.porcentaje)} tokens al cliente.</p>
          <button className="text-button" onClick={() => actualizar(null)}>Configurar otro token</button>
        </>}
        {ocupado && <p className="notice information" role="status">{fase}</p>}
        {firma && <p className="notice success" role="status"><strong>Token creado.</strong><br/><a href={enlaceTransaccion(firma)} target="_blank" rel="noreferrer">Ver transacción en Explorer</a></p>}
        {error && <p className="notice error" role="alert">{error}</p>}
      </section>
      <section className="panel">
        <div className="panel-heading"><h3>Saldo de un cliente</h3><span className="small-note">Sin firma</span></div>
        <form onSubmit={consultar}><fieldset disabled={!config}>
          <label>Wallet del cliente<input value={consulta} onChange={(e) => { setConsulta(e.target.value); setSaldoConsulta(null); }} spellCheck={false} autoComplete="off" required /></label>
          <button className="button">Consultar cashback</button>
        </fieldset></form>
        {saldoConsulta !== null && <p className="public-balance">{formato(saldoConsulta)} <span>tokens</span></p>}
      </section>
    </div>}
    <aside className="explanation"><strong>Venta y cashback en una sola transacción.</strong><p>Al registrar una venta con wallet de recompensa, la transacción incluye la instrucción de tu programa, la creación de la cuenta de token del cliente y la transferencia desde la reserva. Si una falla, no se aplica ninguna.</p></aside>
  </>;
}
```

### 5.4 Formulario de operaciones y `App.tsx`

**Reglas:**

- En el formulario, agrega un campo **opcional** en la operación de compra con la etiqueta `¿Dónde quieres recibir tu recompensa?` y la ayuda `Si la dejas vacía, ... sin cashback.`. Si existe la reversión, agrega uno opcional `Wallet que recibió la recompensa`.
- Si el campo está vacío, se llama a la función original de `acciones.ts`. **El flujo original no debe cambiar.**
- Si el campo tiene valor y no hay configuración, lanza `Configura primero el token en la sección Cashback.`.
- Muestra la cantidad enviada o recuperada en el aviso de éxito.
- En `App.tsx`, agrega `'cashback'` al tipo de vista, un botón en el menú con las mismas reglas de `disabled` que los demás y la vista `<Cashback />`.

**Ejemplo verificado (diff de la referencia):**

```diff
diff --git a/src/App.tsx b/src/App.tsx
index 9ed6530..23d6c93 100644
--- a/src/App.tsx
+++ b/src/App.tsx
@@ -3,6 +3,7 @@ import { useConnection, useWallet } from '@solana/wallet-adapter-react';
 import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
 import { Conexion } from './components/Conexion';
 import { Registro } from './components/Registro';
+import { Cashback } from './components/Cashback';
 import { Icono } from './components/Icono';
 import aula from './config/aula.json';
 import programa from './config/programa.json';
@@ -11,7 +12,7 @@ import { ENDPOINT } from './solana/conexion';
 import { comprobarDevnet } from './solana/seguridad';

 export default function App() {
-  const [vista, setVista] = useState<'conexion' | 'registro'>(aula.pantallaInicial === 'conexion' ? 'conexion' : 'registro');
+  const [vista, setVista] = useState<'conexion' | 'registro' | 'cashback'>(aula.pantallaInicial === 'conexion' ? 'conexion' : 'registro');
   const [revision, setRevision] = useState(0);
   const [ocupado, setOcupado] = useState(false);
   const { publicKey } = useWallet();
@@ -31,13 +32,14 @@ export default function App() {
       <nav aria-label="Secciones de la aplicación">
         <button className={vista === 'conexion' ? 'nav-item selected' : 'nav-item'} disabled={ocupado} onClick={() => setVista('conexion')}><Icono tipo="conexion" /> Conexión</button>
         <button className={vista === 'registro' ? 'nav-item selected' : 'nav-item'} disabled={ocupado || soloDia3} onClick={() => setVista('registro')}><Icono tipo="registro" /> Registro de ventas{soloDia3 && <small>Día 4</small>}</button>
+        <button className={vista === 'cashback' ? 'nav-item selected' : 'nav-item'} disabled={ocupado || soloDia3} onClick={() => setVista('cashback')}><Icono tipo="vacio" /> Cashback</button>
       </nav>
       <div className="sidebar-bottom"><p>Aprende construyendo.</p><span>Datos de práctica · Solana Devnet</span><a href="https://github.com/WayLearnLatam" target="_blank" rel="noreferrer">Comunidad y recursos</a></div>
     </aside>
     <div className="main-area">
       <header className="topbar"><div><span className="topbar-title">{TITULO_APP}</span><span className={errorRed ? 'network-badge warning' : 'network-badge'}>{red}</span></div><WalletMultiButton>{publicKey ? publicKey.toBase58().slice(0, 4) + '…' + publicKey.toBase58().slice(-4) : 'Conectar wallet'}</WalletMultiButton></header>
       <main>
-        {vista === 'conexion' ? <Conexion revision={revision} /> : <Registro onCambio={() => setRevision((valor) => valor + 1)} onOcupado={setOcupado} />}
+        {vista === 'conexion' ? <Conexion revision={revision} /> : vista === 'cashback' ? <Cashback /> : <Registro onCambio={() => setRevision((valor) => valor + 1)} onOcupado={setOcupado} />}
         <footer className="app-footer"><span>RPC: {new URL(ENDPOINT).hostname}</span><details><summary>{programa.esReferencia ? 'Programa de referencia' : 'Programa configurado'}</summary><code className="address">{programa.programId}</code></details></footer>
       </main>
     </div>
diff --git a/src/components/Registro.tsx b/src/components/Registro.tsx
index 0e9297a..782e4f9 100644
--- a/src/components/Registro.tsx
+++ b/src/components/Registro.tsx
@@ -7,6 +7,7 @@ import { leerRegistro, type RegistroUI } from '../solana/lecturas';
 import { negocioValido } from '../solana/validaciones';
 import { ErrorTransaccion, ErrorConfirmacionPendiente, enlaceTransaccion, traducir, type OpcionesEnvio } from '../solana/tx';
 import { crearRegistro, crearCliente, registrarVenta, cambiarMonto, hacerDevolucion } from '../solana/acciones';
+import { leerConfig, registrarVentaConCashback, hacerDevolucionConCashback } from '../solana/lealtad';

 type Operacion = 'registro' | 'cliente' | 'venta' | 'monto' | 'devolucion';
 const operaciones: { id: Operacion; texto: string }[] = [
@@ -31,6 +32,8 @@ export function Registro({ onCambio, onOcupado }: { onCambio: () => void; onOcup
   const [sku, setSku] = useState('CAF01');
   const [descripcion, setDescripcion] = useState('Cafe americano');
   const [monto, setMonto] = useState('50');
+  const [recompensa, setRecompensa] = useState('');
+  const [mensajeCashback, setMensajeCashback] = useState('');
   const [ocupado, setOcupado] = useState(false);
   const [fase, setFase] = useState('');
   const [firma, setFirma] = useState('');
@@ -63,19 +66,28 @@ export function Registro({ onCambio, onOcupado }: { onCambio: () => void; onOcup

   async function ejecutar(evento: React.FormEvent) {
     evento.preventDefault();
-    setOcupado(true); setFase('Preparando operación…'); setFirma(''); setFirmaFallida(''); setErrorOperacion(''); setAviso('');
+    setOcupado(true); setFase('Preparando operación…'); setFirma(''); setFirmaFallida(''); setErrorOperacion(''); setAviso(''); setMensajeCashback('');
     const nombreNegocio = negocio.trim();
     const direccionWallet = walletDireccion;
     const opciones: OpcionesEnvio = { onEstado: (estado) => setFase(estado === 'firma' ? 'Revisa la solicitud en tu wallet…' : 'Esperando confirmación de la red…') };
     try {
       const id = Number(idCliente), importe = Number(monto);
+      const config = leerConfig(direccionWallet);
+      const conCashback = !!recompensa.trim();
+      if (conCashback && !config) throw new Error('Configura primero el token en la sección Cashback.');
       let resultado: string;
       switch (op) {
         case 'registro': resultado = await crearRegistro(wallet, connection, nombreNegocio, opciones); break;
         case 'cliente': resultado = await crearCliente(wallet, connection, nombreNegocio, nombre, opciones); break;
-        case 'venta': resultado = await registrarVenta(wallet, connection, nombreNegocio, id, sku, descripcion, importe, opciones); break;
+        case 'venta':
+          if (conCashback) { const r = await registrarVentaConCashback(wallet, connection, config!, nombreNegocio, id, sku, descripcion, importe, recompensa, opciones); resultado = r.firma; setMensajeCashback('Cashback enviado: ' + r.cashback + ' tokens.'); }
+          else resultado = await registrarVenta(wallet, connection, nombreNegocio, id, sku, descripcion, importe, opciones);
+          break;
         case 'monto': resultado = await cambiarMonto(wallet, connection, nombreNegocio, id, sku, importe, opciones); break;
-        case 'devolucion': resultado = await hacerDevolucion(wallet, connection, nombreNegocio, id, sku, opciones); break;
+        case 'devolucion':
+          if (conCashback) { const r = await hacerDevolucionConCashback(wallet, connection, config!, nombreNegocio, id, sku, recompensa, opciones); resultado = r.firma; setMensajeCashback('Cashback recuperado: ' + r.recuperado + ' tokens.'); }
+          else resultado = await hacerDevolucion(wallet, connection, nombreNegocio, id, sku, opciones);
+          break;
       }
       setFirma(resultado); setFase('Operación confirmada correctamente.'); onCambio();
       try { await cargar(nombreNegocio, direccionWallet); }
@@ -119,6 +131,8 @@ export function Registro({ onCambio, onOcupado }: { onCambio: () => void; onOcup
             {(op === 'venta' || op === 'monto' || op === 'devolucion') && <div className="two-fields"><label>ID del cliente<input type="number" min="1" max="65535" step="1" value={idCliente} onChange={(e) => setIdCliente(e.target.value)} required /></label><label>SKU<input value={sku} onChange={(e) => setSku(e.target.value)} required /></label></div>}
             {op === 'venta' && <label>Descripción<input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} required /></label>}
             {(op === 'venta' || op === 'monto') && <label>{op === 'monto' ? 'Nuevo importe' : 'Importe'}<input type="number" min="1" max="4294967295" step="1" value={monto} onChange={(e) => setMonto(e.target.value)} required /><span className="help">Unidades enteras del ejercicio. No representa una transferencia de SOL.</span></label>}
+            {op === 'venta' && <label>¿Dónde quieres recibir tu recompensa? <small>(opcional)</small><input value={recompensa} onChange={(e) => setRecompensa(e.target.value)} placeholder="Wallet del cliente" spellCheck={false} autoComplete="off" /><span className="help">Si la dejas vacía, la venta se registra sin cashback.</span></label>}
+            {op === 'devolucion' && <label>Wallet que recibió la recompensa <small>(opcional)</small><input value={recompensa} onChange={(e) => setRecompensa(e.target.value)} placeholder="Wallet del cliente" spellCheck={false} autoComplete="off" /><span className="help">Si la indicas, el negocio recupera el cashback de esta venta.</span></label>}
             {op === 'devolucion' && <p className="notice subtle">Esta operación quita la venta del historial y cierra su cuenta. No realiza un reembolso comercial.</p>}
             <button className="button primary" type="submit" disabled={!negocio.trim()}>{ocupado ? 'Operación en curso…' : operaciones.find((item) => item.id === op)!.texto}</button>
           </fieldset>
@@ -126,7 +140,7 @@ export function Registro({ onCambio, onOcupado }: { onCambio: () => void; onOcup
         {!wallet.publicKey && <p className="help">Conecta tu wallet de práctica para realizar operaciones.</p>}
         {esOtraAutoridad && wallet.publicKey && <p className="notice subtle">Estás consultando otra autoridad. Para escribir, utiliza el registro de la wallet conectada.</p>}
         {ocupado && <p className="notice information" role="status">{fase}</p>}
-        {firma && <p className="notice success" role="status"><strong>Operación confirmada.</strong><br/><a href={enlaceTransaccion(firma)} target="_blank" rel="noreferrer">Ver transacción en Explorer</a></p>}
+        {firma && <p className="notice success" role="status"><strong>Operación confirmada.</strong>{mensajeCashback && <> {mensajeCashback}</>}<br/><a href={enlaceTransaccion(firma)} target="_blank" rel="noreferrer">Ver transacción en Explorer</a></p>}
         {errorOperacion && <p className="notice error" role="alert">{errorOperacion}{firmaFallida && <><br/><a href={enlaceTransaccion(firmaFallida)} target="_blank" rel="noreferrer">Revisar transacción en Explorer</a></>}</p>}
         {aviso && <p className="notice subtle">{aviso}</p>}
       </section>
```

## 6. Fase 4 · Verificación

1. Desde la raíz del proyecto: `npm run verificar`. Deben pasar el typecheck, las pruebas existentes y el build. Si el proyecto no tiene ese script, usa `npx tsc -b` y `npm run build`.
2. **Opcional, recomendado:** prueba de tokens en LiteSVM, sin Devnet. Copia la prueba de la sección 6.1 a `.prueba/cashback.litesvm.test.ts`, adapta el **caso 8** a la instrucción de compra del proyecto (Codama + `aWeb3` + `cadena` o el equivalente de `pdas.ts`) y ejecuta:

   ```bash
   npm install --no-save litesvm@1.6.2
   npx tsx .prueba/cashback.litesvm.test.ts
   ```

   Deben salir 8 líneas `OK`. Elimina `.prueba/` antes del commit.
3. Entrega al usuario la **lista de pruebas en Devnet** (sección 6.2) adaptada a su dominio. No afirmes que funciona en Devnet si no lo ejecutaste.

### 6.1 Prueba de referencia con LiteSVM

```ts
import assert from "node:assert/strict";
import { LiteSVM } from "litesvm";
import { getTransactionDecoder, address, lamports, createNoopSigner } from "@solana/kit";
import { Keypair, PublicKey, SystemProgram, Transaction, type TransactionInstruction } from "@solana/web3.js";
import { TOKEN_2022_PROGRAM_ID, unpackAccount, unpackMint, getPermanentDelegate, getMetadataPointerState, getExtensionData, ExtensionType } from "@solana/spl-token";
import { unpack as unpackMetadata } from "@solana/spl-token-metadata";
import { ata, cashbackBase, aTokens, ixsCrearToken, ixsCashback, ixRecuperar, metadataDe, tamanoMint, RESERVA_INICIAL, aBase } from "../src/solana/cashback";
import { getRegistrarVentaInstruction } from "../clients/js/src/generated";
import { cadena } from "../src/solana/pdas";
import { aWeb3 } from "../src/solana/tx";

const svm = new LiteSVM().withDefaultPrograms();
const negocio = Keypair.generate(), mintKp = Keypair.generate(), cliente = Keypair.generate(), intruso = Keypair.generate();
for (const k of [negocio, intruso]) svm.airdrop(address(k.publicKey.toBase58()), lamports(10_000_000_000n));

function enviar(ixs: TransactionInstruction[], pagador: Keypair, ...extra: Keypair[]) {
  const tx = new Transaction({ feePayer: pagador.publicKey, recentBlockhash: svm.latestBlockhash() }).add(...ixs);
  tx.sign(pagador, ...extra);
  const r: any = svm.sendTransaction(getTransactionDecoder().decode(tx.serialize()) as any);
  svm.expireBlockhash();
  const ok = typeof r.err !== "function";
  return { ok, logs: (ok ? r.logs() : r.meta().logs()) as string[] };
}
const cuenta = (dir: PublicKey) => { const a: any = svm.getAccount(address(dir.toBase58())); return a.exists ? { data: Buffer.from(a.data), owner: new PublicKey(a.programAddress), lamports: Number(a.lamports), executable: false } : null; };
const saldo = (owner: PublicKey) => { const info = cuenta(ata(mintKp.publicKey, owner)); return info ? unpackAccount(ata(mintKp.publicKey, owner), info as any, TOKEN_2022_PROGRAM_ID).amount : 0n; };

// 1. Crear token con metadata + permanent delegate + reserva
const meta = metadataDe(mintKp.publicKey, negocio.publicKey, "Cashback Cafe Buho", "CBK");
const renta = Number(svm.minimumBalanceForRentExemption(BigInt(tamanoMint(meta).totalLen)));
let r = enviar(ixsCrearToken(negocio.publicKey, mintKp.publicKey, meta, renta), negocio, mintKp);
assert.ok(r.ok, r.logs.join("\n"));
const mint = unpackMint(mintKp.publicKey, cuenta(mintKp.publicKey) as any, TOKEN_2022_PROGRAM_ID);
const md = unpackMetadata(getExtensionData(ExtensionType.TokenMetadata, mint.tlvData)!);
assert.equal(md.name, "Cashback Cafe Buho"); assert.equal(md.symbol, "CBK");
assert.ok(getPermanentDelegate(mint)!.delegate.equals(negocio.publicKey));
assert.ok(getMetadataPointerState(mint)!.metadataAddress!.equals(mintKp.publicKey));
assert.equal(mint.decimals, 2); assert.equal(mint.freezeAuthority, null);
assert.equal(saldo(negocio.publicKey), aBase(RESERVA_INICIAL));
console.log("1 OK  token creado:", md.name, md.symbol, "| reserva:", aTokens(saldo(negocio.publicKey)));

// 2. Venta (stand-in: instruccion del System Program) + cashback 5% de 45 = 2.25, atomico
const cb = cashbackBase(45, 5); assert.equal(cb, 225n);
r = enviar([SystemProgram.transfer({ fromPubkey: negocio.publicKey, toPubkey: intruso.publicKey, lamports: 1 }), ...ixsCashback(negocio.publicKey, mintKp.publicKey, cliente.publicKey, cb)], negocio);
assert.ok(r.ok, r.logs.join("\n")); assert.equal(saldo(cliente.publicKey), 225n);
console.log("2 OK  cashback 5% de 45 =", aTokens(saldo(cliente.publicKey)), "(ATA creada en la misma tx)");

// 3. Atomicidad: si la primera instruccion falla, no hay cashback
r = enviar([SystemProgram.transfer({ fromPubkey: negocio.publicKey, toPubkey: intruso.publicKey, lamports: 10n ** 15n as any }), ...ixsCashback(negocio.publicKey, mintKp.publicKey, cliente.publicKey, cb)], negocio);
assert.ok(!r.ok); assert.equal(saldo(cliente.publicKey), 225n);
console.log("3 OK  la venta falla -> el cashback tampoco se aplica (saldo sigue en", aTokens(saldo(cliente.publicKey)) + ")");

// 4. Segunda compra: ATA ya existe (idempotente)
r = enviar(ixsCashback(negocio.publicKey, mintKp.publicKey, cliente.publicKey, cashbackBase(30, 5)), negocio);
assert.ok(r.ok); assert.equal(saldo(cliente.publicKey), 375n);
console.log("4 OK  segunda compra (ATA existente):", aTokens(saldo(cliente.publicKey)));

// 5. Reserva insuficiente -> falla toda la tx
r = enviar(ixsCashback(negocio.publicKey, mintKp.publicKey, cliente.publicKey, aBase(RESERVA_INICIAL + 1)), negocio);
assert.ok(!r.ok); assert.ok(r.logs.some((l) => /insufficient funds/i.test(l)));
console.log("5 OK  reserva insuficiente -> rechazada:", r.logs.find((l) => /insufficient/i.test(l)));

// 6. Devolucion: el negocio recupera 2.25 de la cuenta del cliente SIN su firma (PermanentDelegate)
r = enviar([ixRecuperar(negocio.publicKey, mintKp.publicKey, cliente.publicKey, cb)], negocio);
assert.ok(r.ok, r.logs.join("\n")); assert.equal(saldo(cliente.publicKey), 150n);
console.log("6 OK  recuperado con PermanentDelegate, saldo cliente:", aTokens(saldo(cliente.publicKey)));

// 7. Un tercero no puede recuperar (no es delegado permanente ni owner)
r = enviar([ixRecuperar(intruso.publicKey, mintKp.publicKey, cliente.publicKey, 1n)], intruso);
assert.ok(!r.ok); assert.equal(saldo(cliente.publicKey), 150n);
console.log("7 OK  un tercero no puede mover los tokens del cliente");

// 8. Tamano de la tx real: registrar_venta (Codama + aWeb3) + cashback, una sola firma
const owner = createNoopSigner(address(negocio.publicKey.toBase58()));
const c = cadena("Cafe WayLearn D1", owner.address, 1, "CAF01");
const venta = aWeb3(getRegistrarVentaInstruction({ owner, ...c, idCliente: 1, sku: "CAF01", descripcion: "Cafe americano de la casa con leche", monto: 45 }));
const tx = new Transaction({ feePayer: negocio.publicKey, recentBlockhash: svm.latestBlockhash() }).add(venta, ...ixsCashback(negocio.publicKey, mintKp.publicKey, cliente.publicKey, cb));
tx.sign(negocio);
const bytes = tx.serialize().length;
assert.ok(bytes <= 1232); assert.equal(tx.signatures.length, 1);
console.log("8 OK  venta + cashback:", tx.instructions.length, "instrucciones,", bytes, "bytes (limite 1232), firmas:", tx.signatures.length);
```

### 6.2 Pruebas en Devnet (referencia)

| # | Acción | Resultado esperado |
|---|---|---|
| 1 | Cashback → Crear token y reserva | Una firma; mint visible y 1,000,000 tokens en reserva |
| 2 | Porcentaje en 5 | "Una compra de 100 regresa 5 tokens al cliente" |
| 3 | Compra de 45 con wallet de recompensa | "Cashback enviado: 2.25 tokens"; una transacción con 3 instrucciones |
| 4 | Saldo de la wallet beneficiaria | 2.25 |
| 5 | Repetir una compra que el programa rechace (por ejemplo, un duplicado) con recompensa | Falla y el saldo **no cambia** (atomicidad) |
| 6 | Reversión con la wallet beneficiaria | "Cashback recuperado: 2.25 tokens"; saldo en 0 sin firma del beneficiario |
| 7 | Compra sin wallet de recompensa | Igual que antes de la integración |

## 7. Reglas invariantes

**Siempre:**
- Lee los archivos del proyecto antes de escribir. Todo nombre sale de ahí.
- Muestra el Mapa del proyecto y espera confirmación.
- Usa `TOKEN_2022_PROGRAM_ID` en **todas** las llamadas de `@solana/spl-token`.
- Envía la instrucción del programa y las de tokens en **una sola transacción**, con la instrucción del programa primero.
- Construye la instrucción del programa como en `acciones.ts` y conviértela con `aWeb3`.
- Usa `transferChecked`, `mintToChecked` y ATA idempotente.
- Firma solo con la wallet del navegador y, al crear el token, con el keypair del mint pasado en `signers`.
- Conserva el flujo original cuando el campo de recompensa está vacío.
- Ejecuta `npm run verificar` y reporta con honestidad lo que se ejecutó.

**Nunca:**
- Modificar el programa on-chain, el IDL, `clients/js/src/generated` ni `src/solana/acciones.ts`.
- Escribir llaves privadas o frases semilla en el código o en archivos del repositorio.
- Usar el programa SPL Token clásico para este token.
- Enviar el cashback en una transacción separada de la compra.
- Inicializar el mint antes que sus extensiones.
- Dejar que el cálculo del cashback use `number` con importes `u64`.

## 8. Errores frecuentes

Los mensajes de Token-2022 de esta tabla se reprodujeron con LiteSVM.

| Síntoma | Causa | Solución |
|---|---|---|
| `InvalidAccountData` al crear el token | Extensiones inicializadas después del mint, o `space` que incluye la metadata | Respeta el orden y usa `space = mintLen` con `lamports` del tamaño total |
| `insufficient funds` en Token-2022 | La reserva no alcanza | Validar con `saldoBase` antes de enviar |
| `Missing signature for public key` al crear el token | No se pasó el keypair del mint en `signers` | `wallet.sendTransaction(tx, connection, { signers: [mint] })` |
| La recuperación falla con `owner does not match` (`custom program error: 0x4`) | El mint no tiene `PermanentDelegate` o el delegado es otra wallet | Crear el token con la extensión y la wallet correcta |
| `Transaction too large` | Demasiadas cuentas en la instrucción del programa | Medir con la prueba de LiteSVM (límite 1232 bytes) |
| `Do not know how to serialize a BigInt` | Importe `u64` sin convertir | Usar la variante `bigint` y `aTokens` para mostrar |
| "Configura primero el token…" | No hay configuración en `localStorage` para esa wallet | Crear el token o pegar su mint |
| Venta original deja de funcionar | Se cambió el flujo sin recompensa | Restaurar la llamada original de `acciones.ts` cuando el campo esté vacío |

## 9. Referencia técnica

### 9.1 Token-2022 en este diseño

| Concepto | Detalle |
|---|---|
| Orden al crear el mint | `createAccount` → extensiones (`MetadataPointer`, `PermanentDelegate`) → `initializeMint` → metadata → ATA de reserva → `mintToChecked` |
| Espacio y renta | `space = getMintLen([extensiones])`; `lamports` para `mintLen + TYPE_SIZE + LENGTH_SIZE + pack(metadata).length` |
| ATA | `getAssociatedTokenAddressSync(mint, owner, false, TOKEN_2022_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID)` |
| Unidades | Base = tokens × 10^decimales (2) |
| Firmas | Negocio (payer, mint authority, owner de la reserva, delegado permanente) y keypair del mint solo al crearlo |
| Tamaño de la transacción de referencia | 3 instrucciones, 583 bytes, una firma |

### 9.2 Variante para importes `u64` o `u128`

Equivalente a la versión verificada para importes enteros positivos (se comprobaron 31,438 combinaciones con resultado idéntico):

```ts
export function cashbackBase(monto: number | bigint, porcentaje: number): bigint {
  if (!(porcentaje > 0 && porcentaje <= 100)) throw new Error('El porcentaje de cashback debe estar entre 0 y 100.');
  return (BigInt(monto) * BigInt(Math.round(porcentaje * 100)) * 10n ** BigInt(DECIMALES)) / 10000n;
}
```

### 9.3 Sin instrucción de reversión

Si el usuario decide quitar `PermanentDelegate`:

- Usa `getMintLen([ExtensionType.MetadataPointer])`.
- Elimina `createInitializePermanentDelegateInstruction`.
- Elimina `ixRecuperar` y la función de reversión de `lealtad.ts`.
- Ajusta el texto de ayuda de `Cashback.tsx`.
- En la prueba de LiteSVM, elimina los casos 6 y 7 y la verificación de `getPermanentDelegate`.

## 10. Entregable final

Responde al usuario con:

1. El Mapa del proyecto confirmado.
2. Los archivos creados y modificados (rutas).
3. Los comandos que ejecutaste y su resultado: `npm run verificar` y, si aplica, LiteSVM.
4. La lista de pruebas en Devnet adaptada a su dominio, pendiente de ejecutar.
5. Las limitaciones:
   - La configuración vive en `localStorage`.
   - La wallet del beneficiario no se guarda on-chain.
   - La reversión usa el porcentaje vigente.
   - `PermanentDelegate` implica confiar en el negocio.
   - El cálculo del cashback ocurre en el cliente.
6. Una sugerencia de commit, verificando antes con `git status` que `.prueba/` no aparezca:

   ```bash
   git add -A && git commit -m "Agrega cashback con Token-2022"
   ```
