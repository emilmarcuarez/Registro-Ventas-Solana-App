# Evidencias · Cashback Emii

**Solana Devnet · Token-2022 · Rama `taller-2-cashback`**

Una venta de **45 unidades** entrega **2,25 EMI** a la wallet del cliente con un porcentaje del **5 %**. La venta y la transferencia se ejecutan en una misma transacción.

| Comprobación | Resultado |
| --- | --- |
| Creación y emisión | Confirmadas: 1.000.000 EMI, 2 decimales y extensiones del taller. |
| Venta con recompensa | Confirmada y finalizada; cliente 1, SKU `CBK45`. |
| Saldo del beneficiario | 2,25 EMI verificados por RPC y documentados en la captura de Phantom. |
| Venta duplicada | Rechazada en simulación RPC, sin firmas ni envío. Saldos sin cambios. |
| Devolución con recuperación | Pendiente de ejecutar con la wallet. |
| Venta sin recompensa | Pendiente de demostrar en este recorrido. |

## 1. Reserva inicial del negocio

![Solflare muestra Cashback Emii con una reserva inicial de un millón de EMI](./capturas/01-solflare-reserva-inicial.png)

Captura original del usuario, anterior a la venta. Corresponde a la wallet del negocio. La cadena confirma la emisión de 100.000.000 unidades base con dos decimales.

### Configuración inicial en la aplicación

![La app muestra un millón de tokens en reserva y cashback configurado al cinco por ciento](./capturas/02-app-reserva-inicial.png)

La app muestra el mint seleccionado, **1.000.000 tokens en reserva** y **5 % de cashback**. Es el estado anterior a la venta.

### Wallet del cliente antes de recibir

![Phantom antes de recibir la recompensa, sin Cashback Emii visible en la lista](./capturas/03-phantom-antes.png)

En esta captura todavía no aparece Cashback Emii en Phantom. La ausencia en la lista visual, por sí sola, no demuestra saldo cero; la auditoría RPC y la creación de la ATA en la transacción respaldan el estado inicial.

[Ver creación del token en Explorer](https://explorer.solana.com/tx/32PVrAF3sqbZd8dBeYozAPjFshYsnWAHmptZjpA1Q4nLddMVmQLBSNBjwr86TCK3qznp6vrNmYBi2jE4EBwvqEMa?cluster=devnet)

## 2. Venta confirmada y entrega al cliente

| Dato | Valor |
| --- | --- |
| Negocio | Emi Cafe Venezuela 3 |
| Cliente del registro | 1 · Ana888 |
| SKU / descripción | CBK45 · Prueba cashback |
| Importe / porcentaje | 45 / 5 % |
| Recompensa | 225 unidades base = 2,25 EMI |
| Beneficiario | `8WkRZbTRaDexQ8TfbdbQEZht39Nd3kxHZyZP6xLuaEJJ` |
| ATA del beneficiario | `4PnwwHQBj9dvPV7s8apYWwibTYVy1WThyDCHJdmu1ZAC` |
| Cuenta Venta | `3nLpoZ8m3dg5ufkLWBQBLw4ZSMXSC5j77WamUFnoHLwJ` |
| Estado | finalized · err: null · slot 527754915 |

[Ver venta y cashback en Explorer](https://explorer.solana.com/tx/31uBaqnkm59vXVweXpsvPv5b15ojAsRyjWZ1cTKsNR6Mbih3RSMPJpaYi5RoEpSQEVpfHy52B4RUoKjavAMaNi4?cluster=devnet)

### Venta y recompensa confirmadas en la app

![Venta CBK45 de 45 unidades para el cliente 1 confirmada con 2,25 tokens de cashback enviados](./capturas/04-venta-confirmada.png)

El formulario conserva cliente **1**, SKU **CBK45**, importe **45** y la wallet beneficiaria. El mensaje indica **«Operación confirmada. Cashback enviado: 2.25 tokens»**. El enlace de Explorer anterior permite verificar el resultado en la red.

### Recompensa recibida en Phantom

![Phantom muestra Cashback Emii con un saldo de 2,25 EMI](./capturas/05-phantom-cashback-recibido.png)

El cliente ve **Cashback Emii: 2,25 EMI**. El mismo saldo está confirmado por el RPC en su ATA; esta captura corresponde a la recepción de la venta, no a una devolución.

### Reserva del negocio después de la venta

![La aplicación muestra la reserva final de 999.997,75 tokens y mantiene el cinco por ciento](./capturas/06-app-reserva-final.png)

La reserva baja a **999.997,75 EMI** y el porcentaje permanece en **5 %**. La diferencia es exactamente la recompensa entregada: **1.000.000 − 2,25 = 999.997,75**.

| Cuenta | Antes de la venta | Después de la venta |
| --- | ---: | ---: |
| Reserva del negocio | 1.000.000 EMI | 999.997,75 EMI |
| ATA del beneficiario | No existía | 2,25 EMI |
| Suministro total | 1.000.000 EMI | 1.000.000 EMI |

Explorer muestra la instrucción del programa Registro, la creación idempotente de ATA y `TransferChecked`. La transacción también incluye dos instrucciones de Compute Budget. El negocio es el único firmante de esta venta; el beneficiario no necesita firmar para recibir.

## 3. Rechazo del duplicado

Se simuló una segunda venta para el mismo negocio, cliente `1` y SKU `CBK45`, incluyendo otra recompensa de 225 unidades base. El programa rechazó la creación de una cuenta Venta que ya existe:

```text
InstructionError: [0, { Custom: 0 }]
Allocate: account Address ... already in use
```

La consulta de saldos antes y después dio **999.997,75 EMI en reserva** y **2,25 EMI para el cliente**. La simulación no se firmó ni se envió, y no cobró comisiones. No se presenta como una transacción fallida registrada en cadena.

[Ver respuesta y logs completos](./rechazo-duplicado.json)

La aplicación ahora realiza esta simulación antes de abrir la wallet y traduce el rechazo de cuenta duplicada a un mensaje comprensible. El intento anterior con `CAF01` también correspondía a una venta activa, distinta de `CBK45`.

## 4. Índice y procedencia de las capturas

Se revisaron individualmente los siete archivos aportados. Las seis capturas distintas se copiaron sin recortes, retoques ni alteraciones; la coincidencia con los originales se comprobó mediante SHA-256.

| Orden | Original | Archivo publicado | Qué demuestra |
| --- | --- | --- | --- |
| 1 | `4.png` | [01-solflare-reserva-inicial.png](./capturas/01-solflare-reserva-inicial.png) | Token visible en la wallet del negocio con 1M EMI. |
| 2 | `6.png` | [02-app-reserva-inicial.png](./capturas/02-app-reserva-inicial.png) | Reserva inicial en la app y configuración del 5 %. |
| 3 | `3.png` | [03-phantom-antes.png](./capturas/03-phantom-antes.png) | Vista de la wallet receptora antes de recibir. |
| 4 | `1.png` | [04-venta-confirmada.png](./capturas/04-venta-confirmada.png) | Venta CBK45 confirmada y cashback enviado. |
| 5 | `2.png` | [05-phantom-cashback-recibido.png](./capturas/05-phantom-cashback-recibido.png) | Recepción de 2,25 EMI en Phantom. |
| 6 | `5.png` | [06-app-reserva-final.png](./capturas/06-app-reserva-final.png) | Reserva reducida a 999.997,75 EMI. |

`User attachment.png` tiene el mismo SHA-256 que `2.png`; se publica una sola copia. Las imágenes de la entrega base (renombrar, baja y Playground) permanecen en [PRUEBAS-Y-EVIDENCIAS.md](../../PRUEBAS-Y-EVIDENCIAS.md).

## 5. Datos públicos y reproducción

- [Auditoría RPC: mint, reserva e historial de transacciones](./auditoria-devnet.json).
- [Simulación del duplicado y comparación de saldos](./rechazo-duplicado.json).
- [Implementación, instalación, autoridades y límites](../../ENTREGA-TALLER-2.md).

Desde la raíz, estos comandos solo consultan o simulan; no usan claves ni envían operaciones:

```bash
node scripts/auditar-cashback.mjs
node --import tsx scripts/comprobar-duplicado-cashback.ts
```

Los JSON contienen direcciones públicas, firmas públicas, logs y datos del RPC. `TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb` es el identificador público de Token-2022, no una credencial.

## 6. Pendiente para cerrar la demostración

1. Consultar el beneficiario en la propia pantalla Cashback y guardar la captura.
2. Devolver `CBK45` con el mismo mint, 5 % y beneficiario; guardar firma y saldos.
3. Registrar otra venta con recompensa vacía y comprobar que no mueve tokens.

No se han marcado como ejecutadas estas operaciones pendientes.
