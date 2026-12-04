# Reparo

[![CI](https://github.com/Nacho12123/reparo/actions/workflows/ci.yml/badge.svg)](https://github.com/Nacho12123/reparo/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.165-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

**Sistema de reportes y mantención de infraestructura escolar con clasificación por IA.**

🔗 **Demo en vivo:** https://nacho12123.github.io/reparo/ (entra con cualquiera de los perfiles de demostración)

En muchos colegios, los problemas de infraestructura se informan de palabra, por correo o en un cuaderno. Los reportes se pierden, nadie sabe qué es urgente y no hay datos para planificar. Reparo resuelve eso:

1. **Un docente reporta** el problema en segundos, con foto y ubicación.
2. **La IA sugiere la categoría y la prioridad** mientras escribe, y detecta riesgos como cables expuestos, humo o inundaciones.
3. **Administración asigna** la incidencia a una persona de mantención.
4. **Mantención la resuelve** y todo queda en un historial con fechas y responsables.
5. **El panel muestra métricas**: pendientes, críticas sin resolver, tiempo medio de resolución y los lugares con más problemas.

![Panel con el plano del establecimiento](docs/panel.png)

## Funcionalidades

| | |
|---|---|
| **Tres roles** | Docente (reporta), Mantención (resuelve lo asignado) y Administración (asigna, prioriza y ve métricas). Cada uno ve solo lo que le corresponde. |
| **Clasificación con IA** | Usa cualquier modelo compatible con la API de OpenAI (DeepSeek, OpenAI, Groq…). Sin clave de API funciona con reglas automáticas. Si el modelo falla, vuelve a las reglas, y nunca puede bajar la prioridad de un riesgo crítico detectado. |
| **Sugerencia en vivo** | La categoría y la urgencia aparecen mientras se escribe el reporte, y la persona puede corregirlas. |
| **Historial completo** | Cada cambio de estado, asignación y comentario queda registrado con autor y fecha. |
| **Fotos seguras** | Se valida el contenido real del archivo (no solo la extensión) y su tamaño. |
| **Plano del establecimiento** | Muestra las incidencias pendientes de cada edificio y marca los que tienen problemas críticos. Al tocar un edificio se abren sus incidencias. |
| **Panel de métricas** | Indicadores, críticas que requieren atención, tendencia semanal y distribución por categoría y prioridad. |

| Reportar con sugerencia de IA | Lista ordenada por urgencia |
|---|---|
| ![Reportar](docs/reportar.png) | ![Incidencias](docs/incidencias.png) |

## Arquitectura

```
frontend/   React 19 + TypeScript + Vite, con diseño propio (sin librerías de UI ni de gráficos)
backend/    FastAPI + SQLAlchemy 2 + PostgreSQL, autenticación JWT con roles
            app/classifier.py   reglas + LLM con respaldo automático
            app/routers/        auth, ubicaciones, incidencias y métricas
            tests/              pruebas de API, permisos y clasificador (pytest)
docker-compose.yml   PostgreSQL + API + frontend servido con nginx
.github/workflows/   CI: tests del backend, lint, tests y build del frontend
```

La documentación interactiva de la API (Swagger) queda en `/docs` del backend.

**Sobre la demo en vivo:** GitHub Pages solo sirve archivos estáticos, así que la demo se compila con `VITE_DEMO=true`. En ese modo, el frontend usa una API simulada (`frontend/src/demo/`) con las mismas reglas de permisos, clasificación, historial y métricas que el backend, y guarda los cambios en el navegador. Las dos APIs comparten el mismo contrato (`frontend/src/apiTypes.ts`).

## Cómo ejecutarlo

### Con Docker

```bash
cp .env.example .env      # define SECRET_KEY y, si quieres, AI_API_KEY
docker compose up --build
```

Abre http://localhost:8080.

### En desarrollo

```bash
# Backend (usa SQLite si no defines DATABASE_URL)
cd backend
pip install -r requirements-dev.txt
uvicorn app.main:app --reload

# Frontend, en otra terminal
cd frontend
npm install
npm run dev
```

Abre http://localhost:5173. Vite reenvía las llamadas `/api` al backend.

### Usuarios de demostración

Al iniciar con la base vacía se carga un liceo ficticio con 12 ubicaciones y 36 incidencias de las últimas 8 semanas. La contraseña de todos es `demo1234`, y la pantalla de ingreso tiene botones para entrar directo.

| Rol | Correo |
|---|---|
| Administración | admin@reparo.cl |
| Mantención | tecnico@reparo.cl |
| Docente | docente@reparo.cl |

## Pruebas

```bash
cd backend && pytest          # API, permisos por rol, flujo completo, fotos y clasificador
cd frontend && npm test       # utilidades y componentes con Vitest + Testing Library
```

## Próximos pasos

- Plano interactivo del establecimiento para marcar la ubicación exacta.
- Notificaciones por correo al asignar y resolver.
- Migraciones con Alembic y despliegue del backend real (por ejemplo, en Render).
- Clasificación a partir de la foto con un modelo de visión.

## Autor

**Luis Cartes** · [GitHub](https://github.com/Nacho12123) · [LinkedIn](https://linkedin.com/in/luis-cartes-510464421)
