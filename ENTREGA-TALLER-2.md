# Taller 2 · Registro de ventas con cashback

Rama de entrega: `taller-2-cashback`. Proyecto educativo para Solana Devnet.

## Estado real de la entrega

La integración está implementada y la venta con cashback ya se confirmó en Devnet: **45 unidades al 5 % entregaron 2,25 EMI al cliente**. Están verificadas la creación y emisión, la transferencia junto con la venta, el saldo del beneficiario por RPC y el rechazo de duplicado por simulación. La devolución con recuperación y una nueva venta sin recompensa siguen pendientes de demostración.

**[Abrir el recorrido de evidencias →](./evidencias/taller-2/README.md)**

El recorrido incluye **seis capturas originales ordenadas**: reserva inicial en Solflare, configuración inicial en la app, Phantom antes de recibir, venta confirmada, recepción de 2,25 EMI y reserva final de 999.997,75 EMI. Se acompañan de transacciones y respuestas RPC verificables.

La guía y el prompt originales incluidos en la raíz son material de referencia. La implementación vigente está en `src/`. Las pruebas del proyecto base se conservan en `PRUEBAS-Y-EVIDENCIAS.md`.

## Instalación y ejecución

Desde esta rama, con Node `>=22.12 <25` (22 o 24):

```bash
npm ci
npm run verificar
npm run dev
```

Abre la dirección que muestra Vite y conecta Solflare en Devnet. Necesitas SOL de prueba en la wallet del negocio y la dirección pública de otra wallet para recibir los tokens. El cliente no firma estas operaciones. No necesitas exportar claves privadas.

El programa configurado es `89emu6MGc7YpdrX6u2vKxZ2Ydg9EygB8EyfmU4EzBAm6`. Su IDL y cliente Codama están incluidos. Para un despliegue diferente, sigue la sección de importación de IDL del README. No ejecutes `clase:*` sobre tus cambios: esos comandos reemplazan las acciones del registro.

## Token propio encontrado y evidencia verificable

- Wallet del negocio: `HP6Rvc9a4tt9YQyLAjQBwQTELuKGuYzsa1cHe3GnzPW3`.
- Nombre y símbolo: **Cashback Emii · EMI**.
- [Mint en Devnet](https://explorer.solana.com/address/EFBfvCXShtC53jKTsJBPJhL1JYaFtDb6mUmKXA1hF9NK?cluster=devnet): `EFBfvCXShtC53jKTsJBPJhL1JYaFtDb6mUmKXA1hF9NK`.
- [ATA de reserva](https://explorer.solana.com/address/7D1mTHm8rUWBTrqjRS7ZddYaYxCh5dWsNV5eMPqT5L5h?cluster=devnet): `7D1mTHm8rUWBTrqjRS7ZddYaYxCh5dWsNV5eMPqT5L5h`.
- [Creación y emisión confirmadas](https://explorer.solana.com/tx/32PVrAF3sqbZd8dBeYozAPjFshYsnWAHmptZjpA1Q4nLddMVmQLBSNBjwr86TCK3qznp6vrNmYBi2jE4EBwvqEMa?cluster=devnet), slot `526038370`, estado `finalized`, `err: null`.
- Suministro: `100000000` unidades base = **1.000.000 tokens**, con **2 decimales**. Reserva después de la venta: **999.997,75 EMI**; saldo del beneficiario: **2,25 EMI**.
- Extensiones verificadas: `MetadataPointer`, `TokenMetadata` y `PermanentDelegate`. La metadata apunta al propio mint; URI vacío. Mint authority y delegado: wallet del negocio. Freeze authority: `null`.

La transacción contiene creación de cuenta, inicialización de extensiones, inicialización del mint, metadata, ATA idempotente y emisión `MintToChecked`. Hay dos firmantes: negocio y cuenta nueva del mint.

La consulta actualizada del historial de la reserva devuelve la creación y la [venta con cashback confirmada](https://explorer.solana.com/tx/31uBaqnkm59vXVweXpsvPv5b15ojAsRyjWZ1cTKsNR6Mbih3RSMPJpaYi5RoEpSQEVpfHy52B4RUoKjavAMaNi4?cluster=devnet), slot `527754915`, estado `finalized`, `err: null`. El beneficiario es `8WkRZbTRaDexQ8TfbdbQEZht39Nd3kxHZyZP6xLuaEJJ`, con ATA `4PnwwHQBj9dvPV7s8apYWwibTYVy1WThyDCHJdmu1ZAC`.

La transacción reúne Registro, creación idempotente de ATA y `TransferChecked` por 225 unidades base. También contiene dos instrucciones de Compute Budget; son parte de la misma transacción. El suministro no aumenta al transferir la recompensa.

El duplicado de `CBK45` se comprobó con una **simulación RPC sin firma ni envío**, que devuelve `already in use` y `InstructionError [0, Custom 0]`. Los saldos consultados antes y después permanecieron iguales. Esto prueba el rechazo en simulación, no una transacción fallida procesada por la red. Los resultados están en [rechazo-duplicado.json](./evidencias/taller-2/rechazo-duplicado.json).

Las respuestas públicas completas están en [auditoria-devnet.json](./evidencias/taller-2/auditoria-devnet.json), con su instante de consulta. Para actualizar la evidencia sin firmar ni enviar transacciones:

```bash
node scripts/auditar-cashback.mjs
```

## Cómo funciona la implementación

| Archivo | Responsabilidad |
| --- | --- |
| `src/solana/cashback.ts` | Cantidades, ATA e instrucciones de creación, emisión, transferencia y recuperación con Token-2022. |
| `src/solana/lealtad.ts` | Configuración local, validaciones, lectura de saldos, composición y confirmación de transacciones. |
| `src/components/Cashback.tsx` | Creación o selección del mint, porcentaje, reserva y consulta del cliente. |
| `src/components/Registro.tsx` | Campo opcional de beneficiario y selección del flujo de venta o devolución. |
| `src/App.tsx` | Navegación y bloqueo del cambio de vista durante la creación del token. |

Una venta de monto 45 al 5 % entrega 2,25 tokens (225 unidades base). La transacción incluye registrar la venta, crear la ATA del beneficiario si no existe y transferir desde la reserva. El negocio firma. No se emiten tokens nuevos por cada venta.

En una devolución se lee el monto antes de cerrar la cuenta Venta. Se calcula la recompensa con el porcentaje actual y se recupera el menor valor entre esa cantidad y el saldo actual del cliente. La recuperación usa el delegado permanente, sin firma del cliente. Si el saldo es cero, la devolución puede ejecutarse sin transferencia.

## Autoridades y límites

- El programa del registro valida sus cuentas, permisos y operaciones; Token-2022 valida los movimientos y autoridades del token. El frontend calcula el porcentaje y agrupa las instrucciones.
- El negocio conserva la autoridad de emisión: la reserva inicial no es un suministro máximo. También es delegado permanente y puede mover o quemar tokens de cualquier cuenta de ese mint. El cliente no puede revocar ese permiso. No se configura autoridad de congelación.
- La atomicidad abarca las instrucciones de una transacción: si alguna falla, se revierten sus cambios de estado. Una transacción procesada con error puede cobrar comisión. El programa no obliga a entregar cashback en toda venta; el campo vacío conserva el flujo original.
- Venta no guarda mint, porcentaje, beneficiario ni importe histórico de cashback. La devolución utiliza los datos y configuración actuales; cambiar cualquiera puede alterar la recuperación. Corregir el monto no ajusta tokens ya transferidos.
- Mint y porcentaje seleccionados viven en `localStorage`, por wallet, sin separación por negocio. Borrar la configuración o cambiar de navegador no borra las cuentas de Devnet. Reutiliza el mint documentado con la wallet correspondiente.
- El importe de venta es un dato entero del ejercicio, no un pago. Los tokens no garantizan canje ni valor monetario.

## Recorrido de pruebas y pasos pendientes

No hace falta crear otro token. Conecta la wallet del negocio indicada arriba y usa **Cashback → Usar un token que ya creaste** con el mint documentado. Mantén 5 % hasta terminar. En Registro usa el negocio exacto y un cliente existente de esa autoridad; crea uno si lo necesitas. El nombre del token no determina el nombre del registro.

La prueba realizada utilizó negocio `Emi Cafe Venezuela 3`, cliente `1` (Ana888), SKU `CBK45`, descripción `Prueba cashback`, monto `45` y porcentaje `5 %`. Esa venta está activa: para otra venta válida utiliza un SKU diferente; para comprobar un duplicado conserva `CBK45`.

| Paso | Acción y resultado esperado | Evidencia propia / estado |
| --- | --- | --- |
| 1 | Crear mint y emitir reserva | Verificado: enlace de creación arriba. |
| 2 | Consultar saldo inicial de reserva y beneficiario | Reserva inicial de 1.000.000 verificada. La ATA del beneficiario se creó en la venta; antes no existía. |
| 3 | Venta de 45 al 5 % con beneficiario | Confirmada y finalizada: firma y movimientos arriba. |
| 4 | Consultar saldo del cliente sin firmar | Verificado por RPC: 225 unidades base = 2,25 EMI, con captura de recepción en Phantom incorporada. Falta la captura de consulta en la propia app. |
| 5 | Repetir venta activa con mismo cliente y SKU | Rechazo verificado por simulación RPC de `CBK45`, con logs y saldos sin cambios. No se envió una transacción. |
| 6 | Devolver venta con mismo mint, porcentaje y beneficiario | Pendiente: firma y saldos; recuperar 2,25 si siguen disponibles y comprobar cierre de Venta. |
| 7 | Registrar otra venta con recompensa vacía | Pendiente: firma y comprobación de que no hubo transferencia de tokens. |

En Explorer verifica que la venta con recompensa incluye tu programa, Associated Token Program y `TransferChecked` de Token-2022 en la misma transacción. No confundir instrucciones internas con transacciones separadas. Si la simulación rechaza el duplicado sin enviarlo, documenta el mensaje; no inventes un enlace de transacción.

Después de ejecutar el recorrido, añade las firmas y capturas a esta tabla y vuelve a ejecutar la auditoría. No envíes el proyecto como completamente demostrado mientras estos pasos sigan pendientes.

Para reproducir la prueba de rechazo mientras `CBK45` siga activa:

```bash
node --import tsx scripts/comprobar-duplicado-cashback.ts
```

Para completar la devolución, usa cliente `1`, SKU `CBK45` y el beneficiario `8WkRZbTRaDexQ8TfbdbQEZht39Nd3kxHZyZP6xLuaEJJ`, conservando este mint y el 5 %. Después consulta el saldo y guarda la firma. No se ha ejecutado esa operación automáticamente.

## Verificación local

`npm run verificar` ejecuta TypeScript, pruebas, comprobación del contrato IDL y build. Las pruebas de `tests/cashback.test.ts` comprueban cantidades, redondeo, emisión a la reserva y dirección/autoridad de las transferencias construidas. No ejecutan Token-2022 ni sustituyen las operaciones firmadas en Devnet.

Resultado de la revisión del 29 de noviembre de 2026: comando completado con código 0, **13/13 pruebas aprobadas**, IDL coherente y build generado (494 módulos). Se ejecutó con Node 26.12.0 disponible en el entorno, fuera del rango declarado; para reproducir la entrega usa Node 22 o 24. El build avisó del tamaño del bundle y la dependencia bigint utilizó su implementación JavaScript al no disponer del binding nativo; no impidieron completar la verificación.

## Entrega

Enlace de la variante: https://github.com/emilmarcuarez/Registro-Ventas-Solana-App/tree/taller-2-cashback

Completa las evidencias pendientes antes de enviar ese enlace al formulario del taller. La rama `main` conserva el proyecto anterior.
