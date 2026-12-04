# Finanzas

Sistema de finanzas personales: PWA (móvil y escritorio) sobre Supabase, desplegada en Cloudflare en `finanzas.megabrisas.com`.

Se construye **módulo por módulo**; cada uno se diseña, se revisa, se prueba y luego se pasa al siguiente.

| # | Módulo | Estado |
|---|---|---|
| 1 | Cuentas + movimientos | ✅ DB, dominio, adaptadores, tests · ⏳ pantallas |
| 2 | Categorías | — |
| 3 | Quincenas + ingresos | — |
| 4 | Presupuesto por sobres | — |
| 5 | Deudas (amortización, orden de abono) | — |
| 6 | Metas y fondo de emergencia | — |
| 7 | Cierre y cuadre | — |

## Principios financieros

- **Un solo libro de movimientos** es la fuente de verdad. Los saldos se calculan; nunca se escriben a mano.
- **Plan ≠ realidad.** Lo que se planea (presupuesto) y lo que pasó (movimientos) viven separados.
- **Dinero en céntimos enteros.** Sin decimales binarios. Nunca se suman ₡ y $.
- **Deudas como cuentas.** Pagar una deuda es una transferencia (baja el BAC y baja la deuda), no un gasto.
- **Saldo de apertura.** Se arranca desde una fecha con saldos reales; no hace falta reconstruir el pasado.

### Convención de saldos

| Tipo | El saldo es… | Entra | Sale |
|---|---|---|---|
| Activo | dinero disponible | suma | resta |
| Deuda | lo que se debe | resta (abono) | suma (el acreedor puso la plata) |

| Movimiento | Origen | Destino |
|---|---|---|
| Ingreso | — | activo |
| Gasto | activo o deuda (compra financiada) | — |
| Transferencia | cualquiera | cualquiera distinta (si cambia la moneda, se indica el monto recibido) |

## Arquitectura (hexagonal)

```
src/
├─ domain/         Reglas puras. Sin Supabase, sin UI, sin fechas del sistema.
├─ application/    Puertos (interfaces) y casos de uso.
├─ adapters/
│   ├─ memoria/    Implementación en memoria (tests, desarrollo sin red)
│   └─ supabase/   Implementación real contra la base de datos
└─ ui/             (próximo) Pantallas móvil y escritorio
supabase/migrations/   Esquema versionado
tests/                 Dominio, casos de uso y mapeo
```

- **Escrituras** pasan por el dominio (`crearMovimiento` valida todo).
- **Lecturas de saldos** usan la vista SQL `saldos_cuentas` a través del puerto `ConsultaSaldos`.
- **Defensa en dos niveles:** el dominio valida y la base lo vuelve a exigir (CHECK, triggers, llaves foráneas compuestas, RLS). Los códigos de error son los mismos en ambos lados.
- El escenario de `tests/application/casos-de-uso.test.ts` se verificó también contra la vista SQL: las cifras deben coincidir.

## Base de datos

Proyecto Supabase `control-acceso-staging` (reutilizado; el historial de migraciones anterior a `20261204014133` pertenece al proyecto viejo y se limpió con `limpieza_control_acceso`).

- RLS en todas las tablas: cada usuario ve solo sus filas. `anon` no tiene acceso.
- Tras cambiar columnas, regenerar `src/adapters/supabase/tipos-db.ts`.

## Desarrollo

```bash
npm install
npm run check     # tipos + tests
npm run test:watch
```
