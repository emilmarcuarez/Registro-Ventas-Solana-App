# Evidencias · Cashback Emii

**Solana Devnet · Token-2022 · Rama `taller-2-cashback`**

Una venta de **45 unidades** entrega **2,25 EMI** a la wallet del cliente con un porcentaje del **5 %**. La venta y la transferencia se ejecutan en una misma transacción.

| Comprobación | Resultado |
| --- | --- |
| Creación y emisión | Confirmadas: 1.000.000 EMI, 2 decimales y extensiones del taller. |
| Venta con recompensa | Confirmada y finalizada; cliente 1, SKU `CBK45`. |
| Saldo del beneficiario | 2,25 EMI verificados por RPC y mostrados por el usuario en Phantom. |
| Venta duplicada | Rechazada en simulación RPC, sin firmas ni envío. Saldos sin cambios. |
| Devolución con recuperación | Pendiente de ejecutar con la wallet. |
| Venta sin recompensa | Pendiente de demostrar en este recorrido. |

## 1. Reserva inicial del negocio

![Solflare muestra Cashback Emii con una reserva inicial de un millón de EMI](./capturas/01-solflare-reserva-inicial.png)

Captura original del usuario, anterior a la venta. Corresponde a la wallet del negocio. La cadena confirma la emisión de 100.000.000 unidades base con dos decimales.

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

El usuario aportó en la conversación la confirmación de la app y Phantom mostrando **2,25 EMI**. Los archivos originales de esas dos capturas aún deben incorporarse a esta carpeta; los resultados aquí documentados están respaldados por el RPC y la transacción enlazada.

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

## 4. Cómo interpretar las capturas anteriores

La captura inicial de la pantalla Cashback mostraba el mint en el campo «Wallet del cliente». Ese resultado de cero no demuestra el saldo del beneficiario: allí debe introducirse su wallet. La captura de Solflare con «Simulation failed» documenta un intento rechazado, no una venta confirmada. La captura inicial de Phantom es contexto anterior a la recepción, no prueba de devolución.

Las imágenes de la entrega base (renombrar, baja y Playground) permanecen en [PRUEBAS-Y-EVIDENCIAS.md](../../PRUEBAS-Y-EVIDENCIAS.md). La alerta de GitGuardian no es evidencia funcional del taller: el valor reportado era la dirección pública del programa Token-2022.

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
