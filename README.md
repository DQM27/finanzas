# Finanzas

Sistema de finanzas personales: PWA (móvil y escritorio) en **Angular 22 + TypeScript 6.0** sobre Supabase, desplegada en Cloudflare en `finanzas.megabrisas.com`.

Se construye **módulo por módulo**; cada uno se diseña, se revisa, se prueba y luego se pasa al siguiente.

| # | Módulo | Estado |
|---|---|---|
| 1 | Cuentas + movimientos | ✅ |
| 2 | Categorías (grupo → categoría, necesidad/gusto, resumen del mes) | ✅ |
| 3A | Calendario de pagos, quincena de pago a pago, ingresos esperados vs recibidos, flujo | ✅ |
| 3B | Extras y cálculo del neto (deducciones con vigencia) | — |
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

### Quincenas (3A)

- La quincena de **gasto** va de un pago al día anterior del siguiente (no del 1 al 15).
- El calendario (cortes, reportar antes de, pago; oficial o estimado) es configuración editable.
- **Plan ≠ realidad:** ingresos esperados (fijos por quincena y puntuales) se comparan **por categoría** con los ingresos registrados.
- **Flujo de caja:** recibido + préstamos recibidos − gastado − pagado a deudas = sobra. Las compras a crédito se muestran aparte: son gasto pero no salen de la cuenta.

### Categorías

- Dos niveles: **grupo → categoría**. El tipo (gasto o ingreso) vive en el grupo; la categoría lo hereda.
- **Obligatoria** en ingresos y gastos; **prohibida** en transferencias (mover plata entre cuentas propias no es consumo).
- Toda categoría de gasto es **necesidad** o **gusto** (base de 50/30/20).
- Se **archivan**, no se borran. El catálogo inicial (`domain/catalogo-inicial.ts`) se crea la primera vez que entra la persona.

## Arquitectura (hexagonal)

```
src/
├─ domain/         Reglas puras. Sin Supabase, sin Angular, sin fechas del sistema.
├─ application/    Puertos (interfaces) y casos de uso.
├─ adapters/
│   ├─ memoria/    Implementación en memoria (tests y modo demo)
│   └─ supabase/   Implementación real contra la base de datos
├─ app/            Angular (adaptador de entrada)
│   ├─ core/       Tokens de inyección (puertos), raíz de composición, estado, guards
│   ├─ compartido/ Componentes base: TablaFinanciera, Monto, CampoMonto, SelectorCuenta…
│   └─ paginas/    Entrar, Inicio, Movimientos, Registrar, Cuentas
└─ environments/   supabase (producción) / memoria (demo)
supabase/migrations/   Esquema versionado
tests/                 Núcleo: dominio, casos de uso, mapeo y formato (Vitest, sin Angular)
```

### Angular sobre el hexágono

- Cada puerto es un `InjectionToken` (`core/tokens.ts`). `provideFinanzas()` (`core/proveedores.ts`) es la **única** pieza que conoce los adaptadores concretos.
- Las pantallas solo hablan con `EstadoService`, que llama a los casos de uso. Nunca a Supabase.
- **Composición:** las pantallas usan componentes base. `TablaFinanciera` encapsula Tabulator; ninguna pantalla lo importa. Los totales se suman en céntimos exactos y por moneda.
- Celular: listas compactas y navegación inferior. Escritorio (≥ 900 px): barra lateral y tablas con grupos y totales.
- Componentes *standalone*, *signals*, sin Zone.js, `OnPush`, plantillas estrictas, formularios tipados, carga diferida por pantalla.
- **TypeScript 7:** Angular 22 exige TS 6.0. Cuando Angular lo soporte, se actualiza con `ng update`.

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
npm start            # contra Supabase (requiere iniciar sesión con Google)
npm run start:demo   # datos ficticios en memoria, sin red
npm run check        # tipos + tests del núcleo + tests de componentes + build
```

## Despliegue (Cloudflare Workers)

- `wrangler.jsonc`: sirve `dist/finanzas/browser` como archivos estáticos en `finanzas.megabrisas.com`; toda ruta desconocida devuelve `index.html` (la resuelve Angular).
- `public/_headers`: CSP estricta (sin scripts en línea; conexiones solo a Supabase), HSTS, anti-iframe y caché correcta del service worker.
- El *inline critical CSS* de Angular está desactivado en producción porque mete un script en línea que la CSP bloquearía.
- Cloudflare compila y publica en cada push a `main` (Workers Builds): build `npm run build`, deploy `npx wrangler deploy`.
- Supabase → Auth → URL Configuration: Site URL `https://finanzas.megabrisas.com`; redirects `https://finanzas.megabrisas.com/**` y `http://localhost:4200/**`.
