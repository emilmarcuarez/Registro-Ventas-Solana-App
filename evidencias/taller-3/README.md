# Evidencias · Reconocimientos NFT con Metaplex Core

**Solana Devnet · Metaplex Core (`CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d`) · Rama `taller-3-reconocimientos`**

Negocio de práctica: **Emi Cafe Venezuela 3** · PDA Registro: [`5h98Q8HaL3XDntts2t6mX2XGccsvEnEYJuypRmJMiUq9`](https://explorer.solana.com/address/5h98Q8HaL3XDntts2t6mX2XGccsvEnEYJuypRmJMiUq9?cluster=devnet) · Autoridad/Pagador: `HP6Rvc9a4tt9YQyLAjQBwQTELuKGuYzsa1cHe3GnzPW3`.

| Comprobación | Resultado |
| --- | --- |
| Creación de colección | Confirmada y finalizada en Devnet (`2fRkNgG4...` y `321opwVX...`). |
| Emisión de reconocimiento pendiente (Hito 1) | Confirmada (`4zy9hZNc...`, Asset `7TmxceJ4...`, costo medido: **0.00403984 SOL**). |
| Venta + Reconocimiento atómico en una sola tx (Hito 3) | Confirmada (`WyuyQdEf...`, SKU `CAF03`, Asset `HVnUtC4h...`, costo total: **0.00507616 SOL**). |
| Prevención de duplicado / rechazo | Comprobada en simulación de Solflare y capturada en UI al intentar repetir `CAF01`. |
| Descongelamiento por autoridad (`UpdatePlugin`) | Confirmada (`3uGcRcQe...`, Asset `HVnUtC4h...` pasa de `Congelado` a `Descongelado` con `frozen: false`). |
| Venta que no alcanza hito / devolución sin re-emisión | Pendiente de ejecutar con la wallet (por ejemplo venta #4 con SKU nuevo para Ana888 o venta #2 para MATIAS). |

---

## 1. Colección principal y reconocimiento pendiente (Hito 1)

![Colección creada y reconocimiento pendiente para Ana888](./capturas/01-coleccion-creada-y-pendiente.png)

- **Colección:** [`5vbWxkmQaMBQvgaY2i9pALEnEADzLFLzwtSX9N19QBcA`](https://explorer.solana.com/address/5vbWxkmQaMBQvgaY2i9pALEnEADzLFLzwtSX9N19QBcA?cluster=devnet)
- **Transacción de creación (`CreateCollectionV2`):** [`2fRkNgG4sufoK3Cc39GW8ivbsi7CKVG8E3FJ28GRrFkwaMXmjK9wHLKptVeigvVzDZjra7u64476QfFsPd3uQNkz`](https://explorer.solana.com/tx/2fRkNgG4sufoK3Cc39GW8ivbsi7CKVG8E3FJ28GRrFkwaMXmjK9wHLKptVeigvVzDZjra7u64476QfFsPd3uQNkz?cluster=devnet) (`slot: 527794521`, `5,400 CU`, `0.00151368 SOL`).

### Asset #1 emitido (Hito 1) y visualización en Solflare

![Reconocimiento 1 compra visible en la wallet Solflare](./capturas/02-asset-hito-1-solflare.png)

- **Asset #1 (`Reconocimiento 1 compra`):** [`7TmxceJ4YFhL3i1Ja3vsN8VRaJdpRogVDGwAL2BFBzVw`](https://explorer.solana.com/address/7TmxceJ4YFhL3i1Ja3vsN8VRaJdpRogVDGwAL2BFBzVw?cluster=devnet)
- **Transacción de emisión independiente (`CreateV2`):** [`4zy9hZNcfZNKhfomE4yfXS6L5tiNiD5MMkFukPDZhs1aZQw48rQ7Ea1EyBnjJQ7GJUKDNDFfkpzraVJaFvz9Nnzg`](https://explorer.solana.com/tx/4zy9hZNcfZNKhfomE4yfXS6L5tiNiD5MMkFukPDZhs1aZQw48rQ7Ea1EyBnjJQ7GJUKDNDFfkpzraVJaFvz9Nnzg?cluster=devnet) (`slot: 527795142`, `25,207 CU`).
- **Medición de costo de emisión individual (comparación para Taller 4):** **`0.00403984 SOL`** (`4,039,840` lamports = `4,029,840` lamports de renta del Asset + plugins + `10,000` lamports de fee).
- **Atributos on-chain verificados:** `hito = "1"`, `cliente = "1"`, `nombre = "Ana888"`, `negocio = "Emi Cafe Venezuela 3"`, `registro = "5h98Q8HaL3XDntts2t6mX2XGccsvEnEYJuypRmJMiUq9"`.
- **Estado de congelamiento:** `PermanentFreezeDelegate` con `frozen: true` y autoridad `UpdateAuthority`.

---

## 2. Segunda colección de prueba y rechazo por SKU duplicado

![Segunda colección creada en Reconocimientos](./capturas/03-coleccion-segunda-prueba.jpg)

- **Segunda colección de prueba:** [`233NBkSYdoVJfWdnhxdC2mcLMaKRXVPSxR4pUfz8eTMy`](https://explorer.solana.com/address/233NBkSYdoVJfWdnhxdC2mcLMaKRXVPSxR4pUfz8eTMy?cluster=devnet)
- **Transacción de creación:** [`321opwVXH8ctMib8iQ4uhHGVjDFnUSjDgE4AguffTYehi7PN7mK5dcyFwAvJHuAoovQkSBQyCwYdYGpPUwsAcizL`](https://explorer.solana.com/tx/321opwVXH8ctMib8iQ4uhHGVjDFnUSjDgE4AguffTYehi7PN7mK5dcyFwAvJHuAoovQkSBQyCwYdYGpPUwsAcizL?cluster=devnet) (`slot: 527798180`, `0.00151368 SOL`).

### Comprobación de rechazo al intentar reutilizar SKU activo (`CAF01`)

![Solflare indica Simulation failed al intentar reutilizar SKU activo CAF01](./capturas/04-rechazo-duplicado-solflare.jpg)

![La aplicación captura el error de la operación sin alterar el contador](./capturas/05-rechazo-duplicado-app.png)

Al intentar registrar una venta para el Cliente `#1` (`Ana888`) con el SKU `CAF01` que ya tenía activo, la simulación falla porque la cuenta PDA de esa venta ya existe (`already in use`) y no se modifica ni el contador de compras ni se emite ningún Asset. A partir de esa prueba se incorporó simulación previa (`simulateTransaction`) en `src/solana/reconocimientos.ts` para mostrar el mensaje traducido antes de abrir la wallet.

---

## 3. Venta + Reconocimiento atómico en una sola transacción (Hito 3)

![Venta CAF03 confirmada con emisión automática de Reconocimiento 3 compras en la misma transacción](./capturas/06-venta-atomica-hito-3-confirmada.jpg)

| Dato | Valor |
| --- | --- |
| Negocio | Emi Cafe Venezuela 3 |
| Cliente del registro | `1` · Ana888 (pasa de 2 a **3 compras activas**) |
| SKU / descripción / importe | `CAF03` · Ana888 · `50` unidades |
| Colección | [`233NBkSYdoVJfWdnhxdC2mcLMaKRXVPSxR4pUfz8eTMy`](https://explorer.solana.com/address/233NBkSYdoVJfWdnhxdC2mcLMaKRXVPSxR4pUfz8eTMy?cluster=devnet) |
| Asset #2 emitido (`Reconocimiento 3 compras`) | [`HVnUtC4hAq69odQPkh8iVo1jq5teucWqac2Fwn6tVVHD`](https://explorer.solana.com/address/HVnUtC4hAq69odQPkh8iVo1jq5teucWqac2Fwn6tVVHD?cluster=devnet) |
| Cuenta Venta PDA | `Be3WQNx5R3bnxZyQq4iPMe6DakdFQb6rLXbfEqFimkE5` |
| Propietario del Asset (`owner`) | `HP6Rvc9a4tt9YQyLAjQBwQTELuKGuYzsa1cHe3GnzPW3` |
| Transacción atómica | [`WyuyQdEfFxd1tRaHtQx7Psa9MBawohSMzDZwNpUJc4NSTusFfdEGpucmEerUBfAsYR2adJRkEPoqudUfBNjZRsP`](https://explorer.solana.com/tx/WyuyQdEfFxd1tRaHtQx7Psa9MBawohSMzDZwNpUJc4NSTusFfdEGpucmEerUBfAsYR2adJRkEPoqudUfBNjZRsP?cluster=devnet) |
| Estado / Slot / Cómputo / Costo | `finalized` · `err: null` · slot `527800149` · `43,752 CU` · `0.00507616 SOL` |

La transacción ejecutó en orden atómico:
1. `RegistrarVenta` en el programa `89emu6MGc7YpdrX6u2vKxZ2Ydg9EygB8EyfmU4EzBAm6` (`18,232 CU`).
2. `CreateV2` en Metaplex Core `CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d` (`25,520 CU`), creando el Asset `HVnUtC4h...` con `hito = "3"`, `cliente = "1"`, `nombre = "Ana888"` y `PermanentFreezeDelegate` congelado.

---

## 4. Descongelamiento por la autoridad de la colección (`UpdatePlugin`)

![Asset HVnUtC4h... en estado Congelado antes de descongelar](./capturas/07-asset-congelado-antes-descongelar.png)

![Firma de UpdatePlugin en Solflare para descongelar el Asset](./capturas/08-firma-descongelar-solflare.png)

![Asset descongelado confirmado en la interfaz y contador de congelados en cero](./capturas/09-asset-descongelado-confirmado.png)

| Dato | Valor |
| --- | --- |
| Asset actualizado | [`HVnUtC4hAq69odQPkh8iVo1jq5teucWqac2Fwn6tVVHD`](https://explorer.solana.com/address/HVnUtC4hAq69odQPkh8iVo1jq5teucWqac2Fwn6tVVHD?cluster=devnet) (`Reconocimiento 3 compras`) |
| Colección | [`233NBkSYdoVJfWdnhxdC2mcLMaKRXVPSxR4pUfz8eTMy`](https://explorer.solana.com/address/233NBkSYdoVJfWdnhxdC2mcLMaKRXVPSxR4pUfz8eTMy?cluster=devnet) |
| Instrucción Metaplex Core | `UpdatePlugin` (`PermanentFreezeDelegate.frozen = false`) |
| Autoridad firmante | `HP6Rvc9a4tt9YQyLAjQBwQTELuKGuYzsa1cHe3GnzPW3` (`UpdateAuthority` de la colección) |
| Transacción de descongelamiento | [`3uGcRcQeqg6PVEcMGqzDkA87ybirNKhLj2qy4qR5dNUtT3RhEvrxkT2hQkrCBBRr9bNGzGr9SGc8YCJfHijbYiSe`](https://explorer.solana.com/tx/3uGcRcQeqg6PVEcMGqzDkA87ybirNKhLj2qy4qR5dNUtT3RhEvrxkT2hQkrCBBRr9bNGzGr9SGc8YCJfHijbYiSe?cluster=devnet) |
| Estado / Slot / Cómputo / Costo | `finalized` · `err: null` · slot `527801633` · `12,594 CU` · `0.000025 SOL` (`25,000` lamports de comisión, sin cambio de renta) |

Esta prueba demuestra on-chain el comportamiento real de `PermanentFreezeDelegate` con `authority: UpdateAuthority`: el Asset nace congelado para impedir transferencias del cliente, pero el negocio conserva la facultad de descongelarlo (o volverlo a congelar) desde la pestaña **Reconocimientos**.

---

## 5. Índice de capturas y reproducción de auditoría

| Orden | Archivo | Qué demuestra |
| --- | --- | --- |
| 1 | [01-coleccion-creada-y-pendiente.png](./capturas/01-coleccion-creada-y-pendiente.png) | Creación de colección `5vbWxkmQ...` y pendiente de Hito 1 para Ana888. |
| 2 | [02-asset-hito-1-solflare.png](./capturas/02-asset-hito-1-solflare.png) | Asset #1 (`Reconocimiento 1 compra`) recibido en Solflare. |
| 3 | [03-coleccion-segunda-prueba.jpg](./capturas/03-coleccion-segunda-prueba.jpg) | Creación de segunda colección `233NBkSY...`. |
| 4 | [04-rechazo-duplicado-solflare.jpg](./capturas/04-rechazo-duplicado-solflare.jpg) | Simulación fallida al intentar duplicar venta activa `CAF01`. |
| 5 | [05-rechazo-duplicado-app.png](./capturas/05-rechazo-duplicado-app.png) | Error capturado en UI sin modificar el registro ni emitir Asset. |
| 6 | [06-venta-atomica-hito-3-confirmada.jpg](./capturas/06-venta-atomica-hito-3-confirmada.jpg) | Venta `CAF03` + `Reconocimiento 3 compras` emitidos en la misma transacción. |
| 7 | [07-asset-congelado-antes-descongelar.png](./capturas/07-asset-congelado-antes-descongelar.png) | Estado inicial `Congelado` del Asset #2 en las tarjetas de Emitidos. |
| 8 | [08-firma-descongelar-solflare.png](./capturas/08-firma-descongelar-solflare.png) | Solicitud de firma en Solflare para `UpdatePlugin` (`0.000025 SOL`). |
| 9 | [09-asset-descongelado-confirmado.png](./capturas/09-asset-descongelado-confirmado.png) | Asset #2 actualizado a `Descongelado` (`Congelados: 0`) tras confirmar en Devnet. |

Datos RPC completos en [auditoria-devnet.json](./auditoria-devnet.json). Para actualizar la auditoría sin firmar ni enviar transacciones:

```bash
node scripts/auditar-reconocimientos.mjs
```
