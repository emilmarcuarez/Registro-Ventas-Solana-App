# Taller 2 · Tokens SPL y Token Extensions: cashback para el Registro de Ventas

Guía paso a paso para agregar a **Registro-Ventas-Solana-App** un sistema de **cashback**. El negocio crea su propio token Token-2022 y, en cada venta, regresa al cliente un porcentaje configurable del importe, **en la misma transacción** que registra la venta. En una devolución, el negocio recupera ese cashback gracias a la extensión **PermanentDelegate**.

El código se construye adaptando funciones del repositorio **Solana-Token-SPL-Template**.

> Material de referencia del taller. Sus ejemplos no acreditan pruebas realizadas en este proyecto. Consulta `ENTREGA-TALLER-2.md` para el estado real y las evidencias propias. Los archivos de `src/` son la implementación vigente; los bloques de esta guía son orientativos.

## Objetivo

Al terminar, la app tendrá:

- Una sección **Cashback** para crear el token (Token-2022 con metadata, 2 decimales y una reserva inicial), configurar el porcentaje y consultar el saldo de cualquier cliente.
- Un campo opcional **"¿Dónde quieres recibir tu recompensa?"** al registrar una venta. Si se llena, la venta y el cashback se ejecutan en una sola transacción, con una sola firma.
- Un campo opcional **"Wallet que recibió la recompensa"** en la devolución, que recupera el cashback de esa venta.

## Conceptos que se practican

| Concepto | Dónde aparece |
|---|---|
| Mint, decimales y unidades base | Creación del token: 1 token = 100 unidades base |
| Mint authority | La wallet del negocio, la misma que es autoridad del registro |
| ATA (Associated Token Account) | Reserva del negocio y cuenta de token de cada cliente |
| Mint y transfer | Emisión inicial a la reserva y transferencia de cashback al cliente |
| Token Extensions | `MetadataPointer` + `TokenMetadata` (metadata embebida) y `PermanentDelegate` (recuperación) |
| Transacción con varios programas | Programa del registro + Associated Token Program + Token-2022 |
| Atomicidad | Si la venta falla, no hay cashback, y si el cashback falla, no hay venta |

## Decisiones de diseño

| Decisión | Motivo |
|---|---|
| El programa on-chain no cambia | El cashback se compone en el cliente: la transacción combina la instrucción del programa con instrucciones de Token-2022. |
| Venta y cashback en una sola transacción | Atomicidad: una venta nunca queda sin su cashback, ni un cashback sin su venta. |
| Cashback = porcentaje del importe | Configurable desde la interfaz; con 2 decimales permite cantidades como 2.25. |
| La reserva se emite una vez y el cashback se **transfiere** desde ella | Se practican mint y transfer, y el negocio controla el total disponible. |
| `PermanentDelegate` = wallet del negocio | Permite recuperar el cashback en una devolución sin la firma del cliente. |
| Sin freeze authority | No se necesita para el caso de uso; una autoridad menos. |
| Las funciones de `cashback.ts` solo arman instrucciones | Se pueden combinar con las del programa y probar sin red. |
| Configuración (mint y porcentaje) en `localStorage` por wallet | No requiere backend ni cambios al programa. |
| `acciones.ts` no se modifica | Los comandos `clase:*` de la app lo reemplazan. |

## Requisitos

- Node.js 22.12 o superior, menor que 25.
- Programa del registro desplegado en Devnet y su IDL exportado desde Solana Playground.
- Un registro creado desde la app con al menos un cliente.
- Wallet del navegador con SOL de Devnet: es la del negocio y la autoridad del registro.
- La dirección pública de **otra wallet**, que hará de cliente y recibirá el cashback.

## Estructura final

```
proyecto/
├── Solana-Token-SPL-Template/        ← referencia (solo se leen sus funciones)
└── Registro-Ventas-Solana-App/       ← rama taller-2-cashback
    ├── package.json                  ← + @solana/spl-token, @solana/spl-token-metadata
    └── src/
        ├── App.tsx                   ← + vista Cashback en el menú
        ├── components/
        │   ├── Cashback.tsx          ← NUEVO: crear token, porcentaje, saldo
        │   └── Registro.tsx          ← + campo de recompensa en venta y devolución
        └── solana/
            ├── cashback.ts           ← NUEVO: instrucciones de Token-2022 (sin red)
            └── lealtad.ts            ← NUEVO: combina con el programa y envía
```

## Flujo

```
Configuración (una vez)
  El dueño crea el token "Cashback <negocio>" (Token-2022 + metadata + PermanentDelegate)
  → mint authority = wallet del dueño (la misma autoridad del registro)
  → emite una reserva inicial a su ATA                                  ← MINT

Cada venta con recompensa (una transacción, una firma)
  1. registrar_venta                    programa del registro (Codama + aWeb3)
  2. crear ATA del cliente si no existe Associated Token Program (idempotente)
  3. transferChecked reserva → cliente  Token-2022                      ← TRANSFER

Devolución con recompensa (una transacción, una firma)
  1. hacer_devolucion                   programa del registro
  2. transferChecked cliente → reserva  Token-2022, firmado por el delegado permanente
```

---

## Paso 1. Clonar los repositorios en la misma carpeta

```bash
mkdir proyecto && cd proyecto
git clone https://github.com/WayLearnLatam/Registro-Ventas-Solana-App.git
git clone https://github.com/WayLearnLatam/Solana-Token-SPL-Template.git
```

Basta con clonar el template: solo se usa como referencia, no se instala ni se hace fork.

## Paso 2. Preparar la app y crear la rama del taller

```bash
cd Registro-Ventas-Solana-App
git checkout -b taller-2-cashback
npm install
npm run configurar:idl -- ./tmp-idl/registro.json   # importa tu IDL; agrega --program-id TU_PROGRAM_ID si el IDL no lo incluye
npm run cliente
```

> ℹ️ Usa `npm install` en lugar de `npm ci`: el `package-lock.json` del repositorio no está sincronizado.

## Paso 3. Instalar las dependencias de tokens

```bash
npm install @solana/spl-token@^0.4.15 @solana/spl-token-metadata@^0.1.6
```

Usan `@solana/web3.js`, el mismo SDK con el que firma el wallet adapter de la app. Es la misma combinación que el template.

## Paso 4. Crear `src/solana/cashback.ts` adaptando el template

Abre `../Solana-Token-SPL-Template/src/App.tsx` y ubica `fnCreateMint` y `fnTransferTokens`.

**Cambios respecto al template:**

| Template | `cashback.ts` | Motivo |
|---|---|---|
| Cada función arma **y envía** la transacción | Solo **devuelve instrucciones** | Así se pueden combinar con `registrar_venta` en una sola transacción |
| `fnCreateMint`: extensión `MetadataPointer` | `MetadataPointer` + **`PermanentDelegate`** | Permite recuperar el cashback en devoluciones |
| Freeze authority = wallet | `null` | No se necesita; una autoridad menos |
| Decimales configurables (9 por defecto) | Fijos en **2** | Los porcentajes dan cantidades como 2.25 |
| La ATA del payer se crea vacía | Se crea y en la misma transacción se **emite la reserva** (`mintToChecked`) | Mint y reserva en un solo paso |
| `fnTransferTokens`: consulta con `getAccount` si existe la ATA destino | `createAssociatedTokenAccountIdempotentInstruction` | No consulta la red; si la cuenta ya existe, no falla |
| `createTransferInstruction` | `createTransferCheckedInstruction` | Valida mint y decimales; es lo recomendado en Token-2022 |
| No existe | `ixRecuperar` | Transferencia inversa firmada por el delegado permanente |

> **Orden obligatorio al crear el mint:** primero se inicializan las extensiones (`MetadataPointer`, `PermanentDelegate`), después el mint y al final la metadata. El `space` de la cuenta es el del mint con sus extensiones, pero los `lamports` deben cubrir también la metadata, que se escribe después.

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

## Paso 5. Crear `src/solana/lealtad.ts`: unir el cashback con el programa

**Cambios respecto al template:**

| Template | `lealtad.ts` | Motivo |
|---|---|---|
| `sendTx` hace `tx.partialSign(mintKp)` | `wallet.sendTransaction(tx, connection, { signers })` | El wallet adapter agrega las firmas extra |
| Confirma sin revisar si la transacción tuvo error | `confirmarEnvio` de `tx.ts` | Confirmar no es lo mismo que ejecutarse bien |
| `fnGetATAInfo` | `saldoBase` y `saldoCashback` | Devuelven 0 si la ATA todavía no existe |
| No existe | Combina `aWeb3(getRegistrarVentaInstruction(...))` con `ixsCashback` | Es lo que hace atómica la venta con su cashback |

Puntos clave:

- La instrucción del programa se arma con Codama y un `createNoopSigner`, igual que en `acciones.ts`, y se convierte con `aWeb3` de `tx.ts`.
- Antes de enviar se validan los datos con `validaciones.ts`, se comprueba la reserva y se verifica el programa con `comprobarPrograma`.
- En la devolución, el importe se lee de la cuenta `Venta` **antes** de cerrarla, y se recupera como máximo el saldo actual del cliente.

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

## Paso 6. Crear `src/components/Cashback.tsx`

Sigue el estilo de los paneles de `Conexion.tsx`: crear el token, configurar el porcentaje y consultar el saldo de un cliente.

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

## Paso 7. Modificar `src/components/Registro.tsx`

Son seis cambios.

**7.1 Import**, debajo del import de `acciones`:

```tsx
import { leerConfig, registrarVentaConCashback, hacerDevolucionConCashback } from '../solana/lealtad';
```

**7.2 Estado**, debajo de `const [monto, setMonto] = useState('50');`:

```tsx
  const [recompensa, setRecompensa] = useState('');
  const [mensajeCashback, setMensajeCashback] = useState('');
```

**7.3 Limpiar el mensaje** al inicio de `ejecutar`. Agrega `setMensajeCashback('');` al final de la primera línea:

```tsx
    setOcupado(true); setFase('Preparando operación…'); setFirma(''); setFirmaFallida(''); setErrorOperacion(''); setAviso(''); setMensajeCashback('');
```

**7.4 Leer la configuración**, debajo de `const id = Number(idCliente), importe = Number(monto);`:

```tsx
      const config = leerConfig(direccionWallet);
      const conCashback = !!recompensa.trim();
      if (conCashback && !config) throw new Error('Configura primero el token en la sección Cashback.');
```

**7.5 Reemplazar los casos `venta` y `devolucion`** del `switch`:

```tsx
        case 'venta':
          if (conCashback) { const r = await registrarVentaConCashback(wallet, connection, config!, nombreNegocio, id, sku, descripcion, importe, recompensa, opciones); resultado = r.firma; setMensajeCashback('Cashback enviado: ' + r.cashback + ' tokens.'); }
          else resultado = await registrarVenta(wallet, connection, nombreNegocio, id, sku, descripcion, importe, opciones);
          break;
```

```tsx
        case 'devolucion':
          if (conCashback) { const r = await hacerDevolucionConCashback(wallet, connection, config!, nombreNegocio, id, sku, recompensa, opciones); resultado = r.firma; setMensajeCashback('Cashback recuperado: ' + r.recuperado + ' tokens.'); }
          else resultado = await hacerDevolucion(wallet, connection, nombreNegocio, id, sku, opciones);
          break;
```

**7.6 Campos del formulario y mensaje de éxito.** Inserta estas dos líneas **antes** de `{op === 'devolucion' && <p className="notice subtle">`:

```tsx
            {op === 'venta' && <label>¿Dónde quieres recibir tu recompensa? <small>(opcional)</small><input value={recompensa} onChange={(e) => setRecompensa(e.target.value)} placeholder="Wallet del cliente" spellCheck={false} autoComplete="off" /><span className="help">Si la dejas vacía, la venta se registra sin cashback.</span></label>}
            {op === 'devolucion' && <label>Wallet que recibió la recompensa <small>(opcional)</small><input value={recompensa} onChange={(e) => setRecompensa(e.target.value)} placeholder="Wallet del cliente" spellCheck={false} autoComplete="off" /><span className="help">Si la indicas, el negocio recupera el cashback de esta venta.</span></label>}
```

En el aviso de éxito, cambia `<strong>Operación confirmada.</strong><br/>` por:

```tsx
<strong>Operación confirmada.</strong>{mensajeCashback && <> {mensajeCashback}</>}<br/>
```

## Paso 8. Modificar `src/App.tsx`

Son cuatro cambios.

**8.1 Import**, debajo del de `Registro`:

```tsx
import { Cashback } from './components/Cashback';
```

**8.2 Tipo de vista:** cambia `useState<'conexion' | 'registro'>` por:

```tsx
useState<'conexion' | 'registro' | 'cashback'>
```

**8.3 Botón del menú**, debajo del botón de "Registro de ventas":

```tsx
        <button className={vista === 'cashback' ? 'nav-item selected' : 'nav-item'} disabled={ocupado || soloDia3} onClick={() => setVista('cashback')}><Icono tipo="vacio" /> Cashback</button>
```

**8.4 Vista:** reemplaza la línea que elige entre `Conexion` y `Registro` por:

```tsx
        {vista === 'conexion' ? <Conexion revision={revision} /> : vista === 'cashback' ? <Cashback /> : <Registro onCambio={() => setRevision((valor) => valor + 1)} onOcupado={setOcupado} />}
```

## Paso 9. Verificar que compila

```bash
npm run verificar
```

**Resultado esperado:** el typecheck y el build terminan sin errores y las 9 pruebas existentes pasan. La advertencia de chunk mayor a 500 kB ya existía antes de este cambio.

## Paso 10. Probar en Devnet

```bash
npm run dev
```

| # | Acción | Resultado esperado |
|---|---|---|
| 1 | **Cashback** → Crear token y reserva | La wallet pide **una** firma; aparecen el mint y 1,000,000 tokens en reserva |
| 2 | Porcentaje en 5 | "Una compra de 100 regresa 5 tokens al cliente" |
| 3 | **Registro** → Registrar venta de 45 con la wallet del cliente en "¿Dónde quieres recibir tu recompensa?" | "Cashback enviado: 2.25 tokens". En Explorer, una transacción con 3 instrucciones |
| 4 | **Cashback** → Saldo de la wallet del cliente | 2.25 |
| 5 | Repetir la misma venta (mismo cliente y SKU) con recompensa | Falla porque la venta ya existe, y el saldo del cliente **sigue en 2.25** (atomicidad) |
| 6 | **Devolución** de esa venta, indicando la wallet del cliente | "Cashback recuperado: 2.25 tokens"; el saldo del cliente vuelve a 0 sin que el cliente firme |
| 7 | Venta **sin** wallet de recompensa | Se comporta igual que antes del taller |

## Paso 11. (Opcional) Prueba local sin Devnet

`cashback.litesvm.test.ts` ejecuta la lógica de tokens en una SVM local (LiteSVM) con los programas reales de Token-2022 y Associated Token. En esa prueba, la instrucción del programa del registro se sustituye por una del System Program.

```bash
npm install --no-save litesvm@1.6.2
mkdir -p .prueba && cp /ruta/a/cashback.litesvm.test.ts .prueba/
npx tsx .prueba/cashback.litesvm.test.ts
```

**Resultado esperado:** 8 líneas `OK`.

1. Se crea el token con su metadata, el delegado permanente, 2 decimales, sin freeze authority y con la reserva.
2. El cashback del 5 % de 45 es 2.25, y la ATA del cliente se crea en la misma transacción.
3. Si la primera instrucción falla, el cashback no se aplica.
4. Una segunda compra funciona aunque la ATA ya exista.
5. Si la reserva no alcanza, se rechaza toda la transacción.
6. El negocio recupera el cashback sin la firma del cliente.
7. Un tercero no puede mover los tokens del cliente.
8. La transacción real de venta con cashback tiene 3 instrucciones, 583 bytes (de un límite de 1232) y una sola firma.

Agrega `.prueba/` a `.gitignore` o bórrala antes del commit.

> **Atajo:** `git apply dia2-cashback.patch` sobre la rama aplica los pasos 3 a 8. Después ejecuta `npm install`.

---

## Errores frecuentes

| Síntoma | Causa probable | Solución |
|---|---|---|
| "Configura primero el token en la sección Cashback." | No hay configuración para esta wallet en este navegador | Crea el token o pega su mint en "Usar un token que ya creaste" |
| Cambié de navegador y el cashback desapareció | La configuración vive en `localStorage` | Pega el mint en "Usar un token que ya creaste" y vuelve a fijar el porcentaje |
| "La reserva de cashback no alcanza para esta venta." | La reserva tiene menos tokens que el cashback | Usa un porcentaje menor o crea otro token |
| "El importe es muy bajo para generar cashback con ese porcentaje." | El cashback redondeado da 0 unidades base | Sube el importe o el porcentaje |
| "La recompensa debe ir a una wallet distinta de la del negocio." | Se capturó la wallet del negocio como destino | Usa la wallet del cliente |
| "... no es una dirección válida de Solana." | Dirección mal copiada, con espacios o caracteres fuera de base58 | Copia de nuevo la dirección pública |
| La venta repetida falla y no se mueven tokens | Es lo esperado: la venta ya existe y la transacción es atómica | Usa otro SKU |
| "Esa venta no existe o ya fue devuelta." | La cuenta `Venta` ya se cerró o los datos no coinciden | Revisa el cliente y el SKU |
| Se recuperó menos de lo esperado | El cliente ya no tiene todo el cashback o cambió el porcentaje | Es el comportamiento esperado: se recupera como máximo su saldo actual |
| El token no se ve en la wallet del cliente | Algunas wallets no muestran tokens de Token-2022 en Devnet | Consulta el saldo en la sección Cashback o en Explorer |
| `Cannot find module '@solana/spl-token'` | Faltó el paso 3 | `npm install @solana/spl-token@^0.4.15 @solana/spl-token-metadata@^0.1.6` |

## Seguridad y alcance

- **PermanentDelegate implica confianza:** el negocio puede mover los tokens de **cualquier** cliente en cualquier momento, no solo en devoluciones. Es útil para recuperar cashback, pero el cliente debe confiar en el negocio. Conviene discutirlo en la sesión.
- **Autoridad única:** la wallet del negocio es autoridad del registro, mint authority, owner de la reserva y delegado permanente. Si esa llave se compromete, se compromete todo.
- **Lo que valida el programa y lo que valida la app:** el programa solo valida la venta. El cálculo del cashback ocurre en el cliente, así que un usuario técnico podría armar otra transacción con otra cantidad. Una versión de producción lo calcularía on-chain (ver la extensión avanzada).
- **Sin llaves privadas en el código:** firma la wallet del navegador. El keypair del mint se genera en memoria y solo firma su creación.
- **Alcance educativo:** la configuración vive en el navegador, la wallet del cliente no se guarda on-chain y la devolución usa el porcentaje vigente. No es una implementación para producción.

## Niveles y extensiones

- **Esencial:** pasos 1 a 10.
- **Intermedio:** analizar en Explorer las instrucciones de la venta con cashback y de la devolución, y discutir el modelo de confianza de PermanentDelegate.
- **Avanzado (solo para comentar):** que el programa emita el cashback por CPI dentro de `registrar_venta`, con la PDA del registro como mint authority (`invoke_signed`). El cálculo quedaría protegido on-chain, pero implica cambiar el programa, volver a desplegarlo y regenerar el IDL.
- **Puente con el Taller 1:** una tool `saldo_cashback` en el agente, que lea la ATA del cliente.
