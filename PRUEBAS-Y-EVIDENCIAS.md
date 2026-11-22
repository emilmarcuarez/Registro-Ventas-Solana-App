# Pruebas y evidencias en Solana Devnet

- **Red:** Solana Devnet
- **Program ID:** `89emu6MGc7YpdrX6u2vKxZ2Ydg9EygB8EyfmU4EzBAm6`
- **Solana Explorer del programa:** https://explorer.solana.com/address/89emu6MGc7YpdrX6u2vKxZ2Ydg9EygB8EyfmU4EzBAm6?cluster=devnet
- **Autoridad de pruebas (Solana Playground):** `AxnZ6QxrPToCrwkLNvpWKpcWHvkAXG5bCRxBjM7SCyrE`
- **Negocio de prueba:** `Emi Cafe Venezuela 3`

## 1. Casos positivos comprobados en Devnet

| # | Caso | Estado inicial | Operación ejecutada | Resultado esperado | Resultado observado y comprobación en cuentas | Transacción en Solana Explorer (Devnet) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Crear Registro | Negocio `Emi Cafe Venezuela 3` inexistente | `crear_registro("Emi Cafe Venezuela 3")` | Se crea PDA `Registro` con `id_counter = 0` y `clientes = []` | Cuenta `Registro` creada y consultada en cadena | [Ver tx](https://explorer.solana.com/tx/zTUJoPrjvzx5pH3bKYusLSK9zL3enbTVkbBe8mb1Jrywzir81UGaq3qqRx8eEE7xv8ns6UB4bu92qzgmnMLvqmN?cluster=devnet) |
| 2 | Crear Cliente #1 y #2 | Registro existente con `id_counter = 0` | `crear_cliente("Ana")` y `crear_cliente("Luis")` | Se crean PDAs de Cliente #1 y #2, se agregan a `registro.clientes` e `id_counter = 2` | Ana recibió ID `1`; Luis recibió ID `2` (PDA `31bUhgKvyn4EJJ3Ui7suGiKXF8Nw6YsMcMnq8RJ8DpUu`) | [Cliente #1](https://explorer.solana.com/tx/xR8czxJ7YBVWEfQ5xz1z9wcXY7LrEbQmkodjp981rNoqLXREhWsXzjrPdQfTDawUnPCtkA8D214JY7NtJMU4xq9?cluster=devnet) · [Cliente #2](https://explorer.solana.com/tx/4pbfE31kqpr478MKXMyQcU38zENj3FraryoZRYGVNecb6SdVcAqC67nHjdHufroq8Eqe7jjitZovRTrdqaWRNpUn?cluster=devnet) |
| 3 | Registrar venta válida | Cliente #1 (`Ana`) con `compras = 0` | `registrar_venta(1, "CAF01", "Cafe americano", 50)` | Se crea PDA `Venta`, se agrega al historial de Cliente #1 y `compras = 1` | Venta creada y vinculada al Cliente #1 | [Ver tx](https://explorer.solana.com/tx/2jMKd2Bu3M4cGxHDLhz699xVNYE7qJ15UPXCaABp74xbNjSXhssTXSMQT3xGGD2DNU6VV3ZiYUJ1JPX6grs8c1YX?cluster=devnet) |
| 4 | Corregir importe | Venta `CAF01` de Cliente #1 con `monto = 50` | `cambiar_monto(1, "CAF01", 65)` | Cambia `venta.monto` a `65` conservando la misma PDA y relación | Monto actualizado a `65` en la misma cuenta `Venta` | [Ver tx](https://explorer.solana.com/tx/5f2vc79c9qVQDWSbSawqfSfE3G5cZ5JcS6pvzT81n7A8ApqfXFxwuNrYnBQ1JicyKw6iLwhX8LwHzNRPUrfWbPBF?cluster=devnet) |
| 5 | Aporte propio: Renombrar cliente | Cliente #1 llamado `"Ana"` | `renombrar_cliente(1, "Ana Maria")` | Se actualiza `cliente.nombre` on-chain validando autoridad y PDA | Cliente #1 actualizado a `"Ana Maria"` (confirmado después por rechazo `NombreSinCambios` al reenviar `"Ana Maria"`) | [Ver tx](https://explorer.solana.com/tx/3hoK8tw9qFPEbtRu8xUjvE7dPyBtAMiTQHEiWXNd6Vmjgt2cDtg9yYLnf4pwHrUtBadNVKc2bmcqtECQ5KxKbfLQ?cluster=devnet) |
| 6 | Realizar devolución válida | Venta `CAF01` activa en Cliente #1 (`compras = 1`) | `hacer_devolucion(1, "CAF01")` | Se cierra PDA `Venta` (`close = owner`), se retira de `historial` y `compras = 0` | Venta cerrada y cliente listo para baja | [Ver tx](https://explorer.solana.com/tx/2Ah4raiKhytq53UtYr6w7GuHKRcWdkXKQ1qNoz9wBRkqtzGkDT6kM727SUt5wq6H8YZSUunhz3gm3Gs9dUVNGiQg?cluster=devnet) |
| 7 | Dar de baja un cliente vacío + `id_counter` sin retroceso | Cliente #1 con `compras = 0`, `id_counter = 2` | `eliminar_cliente(1)` y luego `crear_cliente("Sofia")` | Se cierra PDA de Cliente #1, se retira su referencia, `id_counter` permanece en `2` y el siguiente cliente recibe ID `3` | `getAccountInfo(cliente1) === null`; `idCounter` siguió en `2`; Sofia recibió ID `3` (PDA `5gMxUWBDBXH5QxB7rvj2QNzzEeSuifrxqXN7H17mjTsx`) y el negocio quedó con 2 clientes activos (`Luis` #2 y `Sofia` #3) | [Baja #1](https://explorer.solana.com/tx/5MrRUjHvcVU6dD4svVyfQBm1sktiagjCsDuBeJ77NP3fxcjpTyFcGVSt3u4MVXWJh42q9pVeghV4ZGZmAS4hcgc6?cluster=devnet) · [Nuevo cliente #3](https://explorer.solana.com/tx/2yLSJx4WNZvBhb1JqQhTrrfYeBbAQFyiHTmWCZtNsU7jyqtw1arYFNXbVenq4tbacKUcg5EcTSPwbRgNFAXkkSAH?cluster=devnet) |

## 2. Casos de rechazo on-chain (solicitudes controladas desde `programa/client/client.ts`)

Estos rechazos se detectan en simulación previa por las restricciones del programa en Rust (no modifican el estado en cadena):

| # | Caso de rechazo | Estado inicial | Operación intentada | Regla evaluada | Error exacto observado y estado verificado |
| --- | --- | --- | --- | --- | --- |
| 8 | Wallet no autorizada | Registro propiedad de `AxnZ6Qxr...SCyrE` | `cambiar_monto` firmado por `F27Rt8RycAjodhis2MwJreZtu6cJcPPeGuh2GrHMdrKp` | `has_one = owner @ Errores::NoOwner` | `AnchorError caused by account: registro. Error Code: NoOwner. Error Number: 6000. Error Message: Error, no eres el owner del registro.` Los datos del negocio permanecieron intactos. |
| 9 | Presentar venta ajena al cliente | `CAF01` pertenece a Cliente #1 (`2MThCyd...g8cq`), no a Cliente #2 (`HFxV3wK...Lpdh`) | `cambiar_monto(2, "CAF01", 99)` pasando PDA de Cliente #2 con la PDA de venta de Cliente #1 | Derivación PDA `seeds = [b"venta", cliente.key(), sku]` | `AnchorError caused by account: venta. Error Code: ConstraintSeeds. Error Number: 2006. Error Message: A seeds constraint was violated.` |
| 10 | Baja de cliente con ventas activas | Cliente #1 tiene `CAF01` activa (`compras = 1`) | `eliminar_cliente(1)` | `constraint = cliente.compras == 0 && cliente.historial.is_empty()` | `AnchorError caused by account: cliente. Error Code: ClienteConVentasActivas. Error Number: 6002. Error Message: Error, no se puede dar de baja un cliente con ventas activas.` La cuenta siguió activa hasta devolver `CAF01`. |
| 11 | Aporte propio: Venta con monto `0` | Cliente #1 activo | `registrar_venta(1, "CER01", "Prueba cero", 0)` | `require!(monto > 0, Errores::MontoInvalido)` | `AnchorError ... Error Code: MontoInvalido. Error Number: 6004. Error Message: Error, el monto debe ser mayor a cero.` |
| 12 | Aporte propio: Renombrar al mismo nombre | Cliente #1 ya se llama `"Ana Maria"` | `renombrar_cliente(1, "Ana Maria")` | `require!(cliente.nombre != nuevo_nombre, Errores::NombreSinCambios)` | `AnchorError ... Error Code: NombreSinCambios. Error Number: 6010. Error Message: Error, el nuevo nombre es igual al nombre actual.` |

## 3. Capturas de ejecución en Solana Playground (Devnet)

### Parte 1: Creación, ventas, renombre y rechazos on-chain
![Evidencia Playground Parte 1](./images/evidencia-playground-1.jpg)

### Parte 2: Devolución, baja de cliente vacío, `id_counter` sin retroceso y estado final
![Evidencia Playground Parte 2](./images/evidencia-playground-2.jpg)

## 4. Verificación del frontend y pruebas automatizadas

- **Comando `npm run verificar`:** Ejecutado correctamente (`exit code 0`): `tsc -b` sin errores, `10/10` pruebas unitarias aprobadas (`tests/integracion-cliente.test.ts`, `fail 0`), `comprobar:idl` válido (`Contrato coherente: IDL, Program ID y cliente generado.`) y `vite build` completado (`328 modules transformed`).
- **Autoridad de prueba desde la app web (Solflare en Devnet):** `HP6Rvc9a4tt9YQyLAjQBwQTELuKGuYzsa1cHe3GnzPW3` (negocio `Emi Cafe Venezuela 3`, cuenta `5h98Q8HaL3XDntts2t6mX2XGccsvEnEYJuypRmJMiUq9`).
- **Transacciones reales confirmadas desde la interfaz React en Devnet:**
  - `renombrar_cliente` (ID #1 `Ana Maria` → `Ana5oo`): [Ver en Solana Explorer](https://explorer.solana.com/tx/4Y6ZPgMiUqZYXY6DMxZytesWhAzbBg7JuRdq6s95SQqw4BwSPubEjyy5ASfR5FD9EZsyZh2HDf1guE1i3pR56khV?cluster=devnet)
  - `renombrar_cliente` (ID #1 `Ana5oo` → `Ana888`): [Ver en Solana Explorer](https://explorer.solana.com/tx/5xgXYNujAj1Crpjf31SNueZt8N6GSVLkB69iDxvQkgXzuPHQHQU3gb1CQ6NqF3Qon2ypBXQ4rU7XqYfX6qiPW62S?cluster=devnet)
  - `eliminar_cliente` (ID #2 `Luis`, sin ventas activas; `id_counter` permaneció en `2`): [Ver en Solana Explorer](https://explorer.solana.com/tx/4yZ4U2MSS8T9UHyELhFek8BRcqJxFd9jUfoW6twFvHoa9opSVbuQkzWyco3LyKrnym5cQR24jdYFh5wr3KdmUscU?cluster=devnet)
- **Rechazo on-chain comprobado desde la app web:** al intentar dar de baja al Cliente #1 con venta activa `CAF01`, la simulación previa capturó y mostró directamente `ClienteConVentasActivas: Error, no se puede dar de baja un cliente con ventas activas`.

### Capturas de la aplicación web y logs de Solana Explorer (Devnet)

#### 1. App web: Renombrar cliente confirmado y totales activos en pantalla
![App web renombrar cliente](./images/evidencia-app-renombrar.png)

#### 2. App web: Rechazo on-chain al intentar dar de baja un cliente con ventas activas (`ClienteConVentasActivas`)
![App web rechazo baja](./images/evidencia-app-rechazo-baja.png)

#### 3. Solana Explorer: Logs de `RenombrarCliente` (`Ana5oo` → `Ana888`)
![Explorer logs renombrar](./images/evidencia-explorer-renombrar-logs.jpg)

#### 4. App web: Baja exitosa de cliente vacío (ID #2) con `Último ID asignado: 2` sin retroceso
![App web baja exitosa](./images/evidencia-app-baja-exitosa.png)

#### 5. Solana Explorer: Logs de `EliminarCliente` (ID #2 dado de baja exitosamente)
![Explorer logs baja](./images/evidencia-explorer-baja-logs.jpg)
