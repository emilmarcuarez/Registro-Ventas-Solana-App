# Taller 3 · Reconocimientos NFT con Metaplex Core

Rama de entrega: `taller-3-reconocimientos`. Proyecto educativo para Solana Devnet.

**[Abrir el recorrido completo de evidencias con capturas →](./evidencias/taller-3/README.md)**

## Estado real de la entrega

La integración de Metaplex Core con el Registro de Ventas está implementada en `src/`, cuenta con metadata e insignia propias en `metadata-nft/` (con respaldo local para vista previa en `public/metadata-nft/`) y tiene verificadas on-chain en Solana Devnet:

1. Creación de colección Core (`5vbWxkmQ...` y `233NBkSY...`).
2. Emisión independiente de un reconocimiento pendiente (Hito 1, Asset `7TmxceJ4...`) con medición de costo de **`0.00403984 SOL`**.
3. Emisión **atómica en una sola transacción** de venta + reconocimiento (`CAF03` → Hito 3, Asset `HVnUtC4h...`, tx `WyuyQdEf...`).
4. Rechazo controlado al intentar repetir un SKU activo (`CAF01`), documentado en capturas y prevenido ahora mediante pre-simulación antes de abrir Solflare.
5. Descongelamiento on-chain del Asset #2 mediante `UpdatePlugin` (`PermanentFreezeDelegate.frozen = false`, tx `3uGcRcQe...`) firmado por la `UpdateAuthority`.

Pendiente opcional para cerrar al 100 % el recorrido: registrar una venta fuera de hito (p. ej. compra #4 con SKU nuevo) para mostrar en Explorer una transacción sin emisión de Asset.

## Evidencia verificable en Solana Devnet

- **Wallet del negocio (autoridad y pagador):** `HP6Rvc9a4tt9YQyLAjQBwQTELuKGuYzsa1cHe3GnzPW3`
- **Programa del Registro de Ventas:** `89emu6MGc7YpdrX6u2vKxZ2Ydg9EygB8EyfmU4EzBAm6`
- **PDA del Registro (`Emi Cafe Venezuela 3`):** [`5h98Q8HaL3XDntts2t6mX2XGccsvEnEYJuypRmJMiUq9`](https://explorer.solana.com/address/5h98Q8HaL3XDntts2t6mX2XGccsvEnEYJuypRmJMiUq9?cluster=devnet)
- **Programa Metaplex Core:** `CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d`
- **Colección #1:** [`5vbWxkmQaMBQvgaY2i9pALEnEADzLFLzwtSX9N19QBcA`](https://explorer.solana.com/address/5vbWxkmQaMBQvgaY2i9pALEnEADzLFLzwtSX9N19QBcA?cluster=devnet)
  - Creación (`CreateCollectionV2`): [`2fRkNgG4sufoK3Cc39GW8ivbsi7CKVG8E3FJ28GRrFkwaMXmjK9wHLKptVeigvVzDZjra7u64476QfFsPd3uQNkz`](https://explorer.solana.com/tx/2fRkNgG4sufoK3Cc39GW8ivbsi7CKVG8E3FJ28GRrFkwaMXmjK9wHLKptVeigvVzDZjra7u64476QfFsPd3uQNkz?cluster=devnet) (`slot: 527794521`, `5,400 CU`, `0.00151368 SOL`).
  - **Asset #1 (`Reconocimiento 1 compra`, pendiente):** [`7TmxceJ4YFhL3i1Ja3vsN8VRaJdpRogVDGwAL2BFBzVw`](https://explorer.solana.com/address/7TmxceJ4YFhL3i1Ja3vsN8VRaJdpRogVDGwAL2BFBzVw?cluster=devnet)
    - Emisión (`CreateV2`): [`4zy9hZNcfZNKhfomE4yfXS6L5tiNiD5MMkFukPDZhs1aZQw48rQ7Ea1EyBnjJQ7GJUKDNDFfkpzraVJaFvz9Nnzg`](https://explorer.solana.com/tx/4zy9hZNcfZNKhfomE4yfXS6L5tiNiD5MMkFukPDZhs1aZQw48rQ7Ea1EyBnjJQ7GJUKDNDFfkpzraVJaFvz9Nnzg?cluster=devnet) (`slot: 527795142`, `25,207 CU`).
    - **Medición de costo individual (para comparar con Taller 4):** **`0.00403984 SOL`** (`4,039,840` lamports = `4,029,840` de renta + `10,000` de fee).
- **Colección #2:** [`233NBkSYdoVJfWdnhxdC2mcLMaKRXVPSxR4pUfz8eTMy`](https://explorer.solana.com/address/233NBkSYdoVJfWdnhxdC2mcLMaKRXVPSxR4pUfz8eTMy?cluster=devnet)
  - Creación (`CreateCollectionV2`): [`321opwVXH8ctMib8iQ4uhHGVjDFnUSjDgE4AguffTYehi7PN7mK5dcyFwAvJHuAoovQkSBQyCwYdYGpPUwsAcizL`](https://explorer.solana.com/tx/321opwVXH8ctMib8iQ4uhHGVjDFnUSjDgE4AguffTYehi7PN7mK5dcyFwAvJHuAoovQkSBQyCwYdYGpPUwsAcizL?cluster=devnet) (`slot: 527798180`, `5,400 CU`, `0.00151368 SOL`).
  - **Asset #2 (`Reconocimiento 3 compras`, atómico con venta `CAF03`):** [`HVnUtC4hAq69odQPkh8iVo1jq5teucWqac2Fwn6tVVHD`](https://explorer.solana.com/address/HVnUtC4hAq69odQPkh8iVo1jq5teucWqac2Fwn6tVVHD?cluster=devnet)
    - Transacción atómica (`RegistrarVenta` + `CreateV2`): [`WyuyQdEfFxd1tRaHtQx7Psa9MBawohSMzDZwNpUJc4NSTusFfdEGpucmEerUBfAsYR2adJRkEPoqudUfBNjZRsP`](https://explorer.solana.com/tx/WyuyQdEfFxd1tRaHtQx7Psa9MBawohSMzDZwNpUJc4NSTusFfdEGpucmEerUBfAsYR2adJRkEPoqudUfBNjZRsP?cluster=devnet) (`slot: 527800149`, `43,752 CU`, `0.00507616 SOL`).
    - Descongelamiento (`UpdatePlugin`, `frozen: false`): [`3uGcRcQeqg6PVEcMGqzDkA87ybirNKhLj2qy4qR5dNUtT3RhEvrxkT2hQkrCBBRr9bNGzGr9SGc8YCJfHijbYiSe`](https://explorer.solana.com/tx/3uGcRcQeqg6PVEcMGqzDkA87ybirNKhLj2qy4qR5dNUtT3RhEvrxkT2hQkrCBBRr9bNGzGr9SGc8YCJfHijbYiSe?cluster=devnet) (`slot: 527801633`, `12,594 CU`, `0.000025 SOL`).

Snapshot completo en [evidencias/taller-3/auditoria-devnet.json](./evidencias/taller-3/auditoria-devnet.json), regenerable sin firmar ni enviar transacciones con:

```bash
node scripts/auditar-reconocimientos.mjs
```

## Metadata propia del proyecto (`metadata-nft/`)

- Insignia PNG (512x512): [`metadata-nft/insignia-cafe.png`](./metadata-nft/insignia-cafe.png)
- Metadata general: [`metadata-nft/metadata.json`](./metadata-nft/metadata.json)
- Metadata específica por hito: [`metadata-nft/hito-1.json`](./metadata-nft/hito-1.json), [`metadata-nft/hito-3.json`](./metadata-nft/hito-3.json), [`metadata-nft/hito-5.json`](./metadata-nft/hito-5.json)
- URL pública raw de la metadata del proyecto (disponible tras hacer `git push` de la rama `taller-3-reconocimientos`):
  `https://raw.githubusercontent.com/emilmarcuarez/Registro-Ventas-Solana-App/taller-3-reconocimientos/metadata-nft/metadata.json`

## Regla de hitos y arquitectura de la implementación

| Archivo | Responsabilidad |
| --- | --- |
| `src/solana/certificados.ts` | Regla de hitos (`HITOS = [1, 3, 5]`), detección de hito exacto, pendientes, deduplicación por `(registro, cliente, hito)` y normalización/validación de URI. |
| `src/solana/certificadoCore.ts` | Construcción de instrucciones Metaplex Core vía Umi + adaptadores `web3.js` (`ixsColeccion`, `ixsCertificado`, `ixsEstadoCongelamiento`) y consulta on-chain (`leerEmitidos`). |
| `src/solana/reconocimientos.ts` | Pre-simulación RPC, composición atómica `registrarVenta + CreateV2`, emisión de pendientes con medición en SOL, cambio de estado congelado/descongelado y configuración por wallet en `localStorage`. |
| `src/components/Certificados.tsx` | Panel de colección (botón rápido a la metadata del proyecto + vista previa en vivo con respaldo local), emisión de pendientes y tarjetas de emitidos con control de congelamiento. |
| `src/components/Registro.tsx` | Campo opcional de wallet beneficiaria en **Registrar venta** para emitir automáticamente en la misma transacción cuando se alcanza un hito. |
| `tests/certificados.test.ts` | Pruebas unitarias de hitos, deduplicación, normalización de URI e instrucciones de Metaplex Core. |

### Mejoras adicionales incorporadas (Plus de la entrega)

1. **Metadata propia e insignia PNG** en `metadata-nft/` + botón **Usar metadata del proyecto** y **Vista previa de metadata** (con respaldo local en `public/metadata-nft/` antes de publicar en GitHub).
2. **Gestión completa de `PermanentFreezeDelegate` desde la interfaz:** estado `Congelado / Descongelado`, autoridad `UpdateAuthority` y botón **Descongelar / Congelar** (`updatePlugin`).
3. **Tarjetas detalladas y resumen de colección:** conteo total de emitidos, congelados, propietarios únicos y último costo medido en SOL.
4. **Pre-simulación de transacciones compuestas (`simulateTransaction`)** en `src/solana/reconocimientos.ts` para evitar errores genéricos de wallet ante SKUs duplicados o cuentas inválidas.
5. **Pruebas unitarias (`tests/certificados.test.ts`) y script de auditoría (`scripts/auditar-reconocimientos.mjs`)**.

## Respuestas técnicas requeridas por el taller

### 1. ¿Qué datos guarda Core en la cuenta y qué viene de la URI externa?

- **En Solana (cuenta del Asset de Metaplex Core):** propietario (`owner`), referencia a la colección (`updateAuthority`), nombre del Asset (`Reconocimiento X compra`), la cadena `uri` y los plugins on-chain: `Attributes` (`hito`, `cliente`, `nombre`, `negocio`, `registro`) y `PermanentFreezeDelegate` (`frozen`, `authority`).
- **En la URI externa (JSON público en GitHub):** campos de presentación como `name`, `symbol`, `description`, `image`, `external_url` y `attributes` visuales. La imagen y el JSON **no** viven dentro de la cuenta de Solana; si cambia el archivo público en la URI, cambia lo que muestran las wallets sin alterar la cuenta on-chain.

### 2. ¿Qué verifica el programa del Registro y qué controla el frontend?

- **Programa Rust del Registro (`89emu6MGc7YpdrX6u2vKxZ2Ydg9EygB8EyfmU4EzBAm6`):** verifica la autoridad del negocio (`owner`), valida y deriva las PDAs (`Registro`, `Cliente`, `Venta`), evita SKUs duplicados activos por cliente y actualiza el contador `compras` (sumando en ventas y restando en devoluciones). **El programa del Registro no conoce ni valida reglas de NFTs.**
- **Frontend (`src/solana/reconocimientos.ts` y `certificados.ts`):** consulta el contador `compras` y los Assets emitidos en la colección **antes de enviar la transacción** para evitar duplicar `(registro, cliente, hito)`, proyecta `compras + 1` al registrar una venta con wallet beneficiaria y empaqueta ambas instrucciones en una sola transacción atómica (si falla una instrucción, no se aplica ninguna).

### 3. ¿Quién conserva la autoridad de congelamiento?

- En esta implementación, `PermanentFreezeDelegate` se inicializa con `frozen: true` y `authority: { type: 'UpdateAuthority' }`.
- Como la autoridad de actualización de la colección es la **wallet del negocio**, el cliente propietario (`owner`) no puede transferir el reconocimiento mientras esté congelado, pero **el negocio sí conserva la facultad de descongelarlo o volverlo a congelar** usando `updatePlugin` (a diferencia de un soulbound estricto con autoridad `None`, donde sería irreversible).

## Cómo ejecutar y verificar localmente

```bash
npm ci
npm run verificar
npm run dev
```

En la verificación local de esta rama se ejecutan TypeScript (`tsc -b`), las pruebas unitarias (`tests/*.test.ts`), la coherencia del contrato IDL (`npm run comprobar:idl`) y el build de producción (`vite build`).
