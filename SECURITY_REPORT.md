# Reporte de Seguridad — prueba-tecnica-fexton

**Fecha:** 2026-06-19  
**Calificación general: 4.5 / 10**

El proyecto usa tecnologías seguras por defecto (Prisma con prepared statements, Zod para validación de schemas), pero carece de capas fundamentales de seguridad: CORS abierto a todo el mundo, la API key queda expuesta en el bundle del cliente, no hay rate limiting ni headers de seguridad HTTP.

---

## Resumen ejecutivo

| Severidad | Cantidad |
|-----------|----------|
| CRÍTICO   | 1        |
| ALTO      | 2        |
| MEDIO     | 2        |
| BAJO      | 4        |
| **Total** | **9**    |

---

## Vulnerabilidades y correcciones

---

### [CRÍTICO-01] CORS abierto a cualquier origen

**Archivo:** `back_end/src/proxy.ts` — línea 5

**Código vulnerable:**
```typescript
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',   // cualquier dominio puede llamar la API
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Api-Key',
};
```

**Riesgo:** Cualquier sitio web malicioso puede hacer peticiones autenticadas a la API desde el navegador de un usuario legítimo (CSRF). Con credenciales en cookies esto sería explotable directamente; con API key en header es una puerta de entrada para robar respuestas de la API desde páginas de phishing.

**Corrección:**
```typescript
// back_end/src/proxy.ts

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'http://localhost:3001')
  .split(',')
  .map(o => o.trim());

function getCorsHeaders(request: NextRequest) {
  const origin = request.headers.get('origin') || '';
  const allowedOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Api-Key',
    'Access-Control-Allow-Credentials': 'true',
    'Vary': 'Origin',
  };
}
```

Agregar en `.env`:
```env
ALLOWED_ORIGINS=https://mi-frontend.com,https://staging.mi-frontend.com
```

---

### [ALTO-01] API key expuesta en el bundle del cliente

**Archivo:** `front_end/services/productService.ts` — línea 10

**Código vulnerable:**
```typescript
const API_KEY = process.env.NEXT_PUBLIC_API_KEY || '';
// NEXT_PUBLIC_* es visible en el código fuente del navegador (bundle JS)
```

**Riesgo:** Cualquier persona que abra las DevTools del navegador puede leer la API key en el JavaScript descargado, reutilizarla y hacer llamadas directas a la API sin restricción.

**Corrección:** Crear un route handler en el propio frontend que actúe como proxy hacia el backend. La API key nunca sale del servidor.

```typescript
// front_end/app/api/proxy/[...path]/route.ts  (NUEVO ARCHIVO)
import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.BACKEND_URL!;   // sin NEXT_PUBLIC_
const API_KEY = process.env.API_KEY!;            // sin NEXT_PUBLIC_

export async function GET(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const url = `${BACKEND_URL}/api/${path.join('/')}?${req.nextUrl.searchParams}`;
  const res = await fetch(url, { headers: { 'X-Api-Key': API_KEY } });
  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}
// Repetir para POST, PUT, DELETE según necesidad
```

```typescript
// front_end/services/productService.ts — línea 9
// Antes:
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const API_KEY = process.env.NEXT_PUBLIC_API_KEY || '';

// Después: apuntar al proxy interno (misma URL del frontend)
const API_BASE = '/api/proxy';
// Sin API_KEY aquí — el proxy del servidor la inyecta
```

`.env.local` del frontend (nunca en el bundle):
```env
BACKEND_URL=http://localhost:3000
API_KEY=supersecreta123
```

---

### [ALTO-02] Sin rate limiting — vulnerable a DoS y fuerza bruta

**Archivos:** todas las rutas en `back_end/src/app/api/`

**Riesgo:** No existe límite de peticiones por IP ni por API key. Un atacante puede:
- Hacer miles de búsquedas en segundos saturando la base de datos SQLite
- Intentar adivinar la API key por fuerza bruta (aunque es improbable, la puerta está abierta)
- Lanzar un DoS económico contra el servidor

**Corrección:** Implementar rate limiting en el middleware.

```bash
# Instalar en back_end
npm install @upstash/ratelimit @upstash/redis
# Alternativa sin Redis (en memoria, válido para un solo servidor):
npm install lru-cache
```

```typescript
// back_end/src/proxy.ts — agregar al inicio de la función proxy()

// Rate limiter simple en memoria (sustituir por Redis en producción multi-instancia)
import { LRUCache } from 'lru-cache';

const rateLimitCache = new LRUCache<string, number[]>({ max: 5000 });
const RATE_LIMIT = 60;          // máximo de peticiones
const RATE_WINDOW_MS = 60_000;  // por minuto

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (rateLimitCache.get(ip) || []).filter(t => now - t < RATE_WINDOW_MS);
  timestamps.push(now);
  rateLimitCache.set(ip, timestamps);
  return timestamps.length > RATE_LIMIT;
}

export function proxy(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0] ?? 'unknown';

  if (isRateLimited(ip)) {
    return new NextResponse(
      JSON.stringify({ error: true, message: 'Demasiadas peticiones. Intente más tarde.' }),
      { status: 429, headers: { 'Retry-After': '60', 'content-type': 'application/json' } }
    );
  }
  // ... resto del código
}
```

---

### [MEDIO-01] Paginación sin límites máximos — potencial agotamiento de memoria

**Archivo:** `back_end/src/app/api/products/route.ts` — líneas 11-12

**Código vulnerable:**
```typescript
const page = Number(searchParams.get("page")) || 1;
const limit = Number(searchParams.get("limit")) || 10;
// Un cliente puede pedir limit=1000000
```

**Riesgo:** Una petición con `limit=1000000` hace que Prisma intente cargar millones de registros en memoria, provocando un crash del servidor (OOM) o respuestas extremadamente lentas.

**Corrección:**
```typescript
// back_end/src/app/api/products/route.ts — líneas 11-12

const rawPage = Number(searchParams.get("page"));
const rawLimit = Number(searchParams.get("limit"));

const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 10;
```

Esto impone un máximo de 100 registros por página y previene valores negativos o NaN.

---

### [MEDIO-02] Sin headers de seguridad HTTP

**Archivo:** `back_end/next.config.ts`

**Riesgo:** Sin estos headers, los navegadores son vulnerables a:
- **Clickjacking** (falta `X-Frame-Options`)
- **MIME sniffing** (falta `X-Content-Type-Options`)
- **XSS en browsers antiguos** (falta `X-XSS-Protection`)
- **Downgrade a HTTP** (falta `Strict-Transport-Security`)

**Corrección:**
```typescript
// back_end/next.config.ts

import type { NextConfig } from "next";

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-XSS-Protection', value: '1; mode=block' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
    ].join('; '),
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
```

---

### [BAJO-01] Errores internos logueados sin estructura

**Archivos:** `back_end/src/app/api/products/route.ts` líneas 66, 110 y `back_end/src/app/api/products/[id]/route.ts` líneas 25, 74, 107

**Código actual:**
```typescript
console.error("[GET_PRODUCTS]", error);
```

**Riesgo:** En producción, `console.error` con el objeto `error` completo puede filtrar rutas de archivos internos, nombres de tablas, queries de Prisma y stack traces a sistemas de logging externos no seguros (Datadog, Sentry sin scrubbing, etc.).

**Corrección:**
```typescript
// Patrón a aplicar en todos los catch blocks

catch (error) {
  const message = error instanceof Error ? error.message : 'Error desconocido';
  // Log estructurado: solo mensaje, nunca el objeto completo en producción
  if (process.env.NODE_ENV !== 'production') {
    console.error("[GET_PRODUCTS]", error);
  } else {
    console.error("[GET_PRODUCTS]", message);
  }

  return NextResponse.json(
    { error: true, message: "Error al obtener productos" },
    { status: 500 }
  );
}
```

---

### [BAJO-02] Endpoint `/api/health` sin autenticación — information disclosure

**Archivo:** `back_end/src/proxy.ts` — línea 26 y `back_end/src/app/api/health/route.ts`

**Código:**
```typescript
if (request.nextUrl.pathname === '/api/health') {
  return withCors(NextResponse.next());  // salta la autenticación
}
```

**Riesgo menor:** El endpoint retorna `timestamp` del servidor. Aunque parece inofensivo, confirma que la API está activa y expone la zona horaria/configuración del servidor a cualquier atacante sin autenticación.

**Corrección:**
```typescript
// back_end/src/app/api/health/route.ts
export async function GET() {
  return NextResponse.json({ status: 'OK' }, { status: 200 });
  // Eliminar timestamp — no aporta valor y reduce information disclosure
}
```

---

### [BAJO-03] Error del frontend expone respuesta completa del servidor

**Archivo:** `front_end/services/productService.ts` — línea 30

**Código vulnerable:**
```typescript
async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    throw new Error(await res.text());  // expone texto completo al cliente
  }
  return res.json();
}
```

**Riesgo:** Si la API devolviera un mensaje de error con información técnica, este se propagaría directamente al estado de la UI y podría mostrarse al usuario.

**Corrección:**
```typescript
async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Error ${res.status}`;
    try {
      const body = await res.json();
      message = body?.message || message;
    } catch {
      // cuerpo no es JSON, usar mensaje genérico
    }
    throw new Error(message);
  }
  return res.json();
}
```

---

### [BAJO-04] Sin archivo `.env.example` — riesgo de credenciales hardcodeadas

**Riesgo:** No existe ningún `.env.example` ni `.env.sample`. Cuando un desarrollador configura el proyecto por primera vez puede copiar un `.env` existente con credenciales reales, o hardcodear valores en el código para que "funcione rápido".

**Corrección:** Crear los siguientes archivos:

```env
# back_end/.env.example
DATABASE_URL="file:./dev.db"
API_KEY="CHANGE_ME_USE_A_STRONG_RANDOM_KEY"
ALLOWED_ORIGINS="http://localhost:3001"
NODE_ENV="development"
```

```env
# front_end/.env.example
BACKEND_URL="http://localhost:3000"
API_KEY="CHANGE_ME_SAME_AS_BACKEND"
```

Verificar también que `.gitignore` incluya:
```
.env
.env.local
.env.production
*.db
```

---

## Plan de remediación priorizado

| Prioridad | Ticket       | Esfuerzo estimado |
|-----------|--------------|-------------------|
| 1         | CRÍTICO-01 CORS              | 30 min |
| 2         | ALTO-01 API key expuesta     | 2 h    |
| 3         | ALTO-02 Rate limiting        | 2 h    |
| 4         | MEDIO-01 Paginación segura   | 15 min |
| 5         | MEDIO-02 Security headers    | 30 min |
| 6         | BAJO-01 Logging estructurado | 1 h    |
| 7         | BAJO-02 Health endpoint      | 10 min |
| 8         | BAJO-03 Error handling FE    | 20 min |
| 9         | BAJO-04 .env.example         | 15 min |

**Tiempo total estimado de remediación: ~7 horas**

---

## Lo que el proyecto hace bien

- Usa **Prisma ORM** con prepared statements: inmune a SQL injection.
- Usa **Zod** para validar todos los inputs antes de tocar la base de datos.
- Implementa **soft delete** en lugar de borrado físico.
- Los mensajes de error de la API son genéricos (no filtran detalles técnicos al cliente).
- El schema de Prisma usa `uuid()` como ID, evitando enumeración secuencial.
- Separación correcta de backend y frontend.
