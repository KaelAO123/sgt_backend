<h1 align="center">Sistema de Gestión de Tareas Personales (SGT)</h1>

<p align="center">
  <strong>Proyecto de la asignatura Aseguramiento de la Calidad del Software (QSA)</strong>
</p>

Aplicación web para registrar, editar, buscar y completar tareas personales. El backend es una API REST en **FastAPI** con arquitectura por capas y patrón Repository sobre **PostgreSQL**. El frontend usa HTML, JavaScript y Tailwind CSS, sin paso de compilación, y lo sirve el mismo FastAPI en `/app/`.

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white" alt="Python 3.12">
  <img src="https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white" alt="FastAPI 0.115">
  <img src="https://img.shields.io/badge/SQLAlchemy-2.0-D71F00?logo=sqlalchemy&logoColor=white" alt="SQLAlchemy 2.0">
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL 16">
  <img src="https://img.shields.io/badge/pruebas-11-2EA44F" alt="11 pruebas">
  <img src="https://img.shields.io/badge/cobertura-91%25-2EA44F" alt="Cobertura 91 %">
  <img src="https://img.shields.io/badge/complejidad-A%20(1.7)-2EA44F" alt="Complejidad A (1.7)">
</p>

## Contenido

- [Capturas](#capturas)
- [Qué hace](#qué-hace)
- [Arquitectura](#arquitectura)
- [Instalación local](#instalación-local)
- [API](#api)
- [Pruebas y calidad](#pruebas-y-calidad)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Limitaciones](#limitaciones)
- [Autores](#autores)

## Capturas

<table>
  <tr>
    <td align="center" width="70%"><img src="docs/capturas/escritorio.png" alt="Pantalla principal en escritorio"><br><sub>Formulario, pendientes y completadas en escritorio</sub></td>
    <td align="center" width="30%"><img src="docs/capturas/celular.png" alt="Pantalla principal en celular"><br><sub>La misma pantalla en celular</sub></td>
  </tr>
</table>

## Qué hace

| Función | Detalle |
| --- | --- |
| Registrar | Título obligatorio (hasta 200 caracteres) y descripción opcional (hasta 1000). No acepta títulos con solo espacios |
| Editar | Cambia el título y la descripción desde la misma tarjeta |
| Completar | Pasa la tarea a la sección verde de completadas. La operación es idempotente: repetirla no cambia nada |
| Buscar | Filtra las pendientes por título o descripción, sin distinguir mayúsculas |
| Paginar | Muestra 10 pendientes y trae el resto con **Cargar más** |
| Avisar errores | Informa dentro de la página si falla la conexión y permite reintentar |

## Arquitectura

Monolito modular por capas. El dominio no conoce FastAPI ni SQLAlchemy, por lo que sus reglas se prueban sin base de datos.

```mermaid
flowchart TD
    F["Frontend<br/>HTML, JS y Tailwind"] -->|HTTP / JSON| P["Presentación<br/>rutas y esquemas Pydantic"]
    P --> A["Aplicación<br/>servicios de gestión y filtro"]
    A --> D["Dominio<br/>entidad Tarea y reglas"]
    P --> I["Infraestructura<br/>repositorio SQLAlchemy"]
    I --> D
    I --> B[("PostgreSQL")]
```

| Capa | Carpeta | Responsabilidad |
| --- | --- | --- |
| Presentación | `app/presentation/` | Endpoints, validación de entrada y códigos HTTP |
| Aplicación | `app/application/` | Casos de uso: `GestionTareasService` y `FiltroTareasService` |
| Dominio | `app/domain/` | Entidad `Tarea`, validaciones, idempotencia y excepciones |
| Infraestructura | `app/infrastructure/` | Conexión, modelo de la tabla y `SQLAlchemyTareaRepository` |

## Instalación local

Necesitas Python 3.12, Git y PostgreSQL (o Docker).

**1. Clonar e instalar**

```bash
git clone https://github.com/KaelAO123/sgt_backend.git
cd sgt_backend
python3 -m venv .venv
source .venv/bin/activate        # En Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

**2. Crear la base de datos**

Con PostgreSQL instalado:

```bash
createdb -h localhost -U postgres sgt
```

O con Docker:

```bash
docker run --name sgt-db -e POSTGRES_PASSWORD=tu_clave -e POSTGRES_DB=sgt -p 5432:5432 -d postgres:16
```

**3. Configurar la conexión**

Crea un archivo `.env` en la raíz. Ya está en `.gitignore`, así que no se sube al repositorio.

```ini
DATABASE_URL=postgresql+psycopg://postgres:tu_clave@localhost:5432/sgt
```

> El prefijo debe ser `postgresql+psycopg://`, porque el proyecto usa psycopg 3. Con `postgresql://` a secas, SQLAlchemy busca psycopg2 y falla.

**4. Crear la tabla**

El repositorio todavía no incluye migraciones, así que la primera vez hay que generarla:

```bash
mkdir -p alembic/versions        # En PowerShell: mkdir alembic\versions
python -m alembic revision --autogenerate -m "crear tabla tareas"
python -m alembic upgrade head
```

**5. Levantar el servidor**

```bash
python -m uvicorn app.main:app --reload
```

| Dirección | Qué es |
| --- | --- |
| http://127.0.0.1:8000/app/ | Aplicación web |
| http://127.0.0.1:8000/docs | Documentación interactiva de la API (Swagger) |
| http://127.0.0.1:8000/ | Estado del servicio |

El frontend carga Tailwind y las fuentes desde internet, por lo que necesita conexión para verse bien.

## API

Ruta base: `/api/v1/tareas`

| Método | Ruta | Qué hace | Respuestas |
| --- | --- | --- | --- |
| `POST` | `/api/v1/tareas` | Registra una tarea | `201`, `422` |
| `PUT` | `/api/v1/tareas/{id}` | Modifica título y descripción | `200`, `404`, `422` |
| `PATCH` | `/api/v1/tareas/{id}/completar` | Marca la tarea como completada | `200`, `404`, `422` |
| `GET` | `/api/v1/tareas/pendientes` | Lista las pendientes. Acepta `skip` (0), `limit` (10) y `search` | `200`, `422` |

Ejemplo:

```bash
curl -X POST http://127.0.0.1:8000/api/v1/tareas \
  -H "Content-Type: application/json" \
  -d '{"titulo": "Comprar pan", "descripcion": "Antes de las 7"}'
```

```json
{
  "id": "416295c9-3b73-4f56-8815-d08087750fe2",
  "titulo": "Comprar pan",
  "descripcion": "Antes de las 7",
  "completada": false,
  "fecha_creacion": "2026-12-10T01:40:41.119889-04:00",
  "fecha_actualizacion": "2026-12-10T01:40:41.119889-04:00"
}
```

## Pruebas y calidad

```bash
python -m pytest -q                  # pruebas
python -m pytest --cov=app           # cobertura
radon cc app -a -s                   # complejidad ciclomática
```

| Medida | Resultado |
| --- | --- |
| Pruebas | 11: 5 unitarias (dominio y servicios) y 6 de integración (API) |
| Cobertura | 91 % de `app/` |
| Complejidad de McCabe | A, con promedio de 1.7 en 40 bloques |

Las pruebas de integración usan SQLite (`test.db`) y no tocan la base de PostgreSQL, aunque `DATABASE_URL` debe estar definida para que la aplicación cargue. Cubren estos casos:

| Caso | Qué verifica |
| --- | --- |
| CP01 | Registrar una tarea devuelve `201` y queda pendiente |
| CP02 | Un título con solo espacios se rechaza con `422` |
| CP03 | Modificar una tarea guarda el nuevo título |
| CP04 | Modificar una tarea inexistente devuelve `404` |
| CP05 | Completar dos veces la misma tarea no cambia su fecha |
| CP06 | La lista de pendientes excluye las completadas |

## Estructura del proyecto

```
app/
  main.py               aplicación FastAPI, manejo de errores y montaje de /app
  config.py             lectura de DATABASE_URL desde .env
  presentation/         rutas y esquemas
  application/          servicios e interfaz del repositorio
  domain/               entidad Tarea y excepciones
  infrastructure/       conexión, modelo y repositorio
frontend/
  index.html            estructura y estilos
  app.js                lógica y llamadas a la API
alembic/                configuración de migraciones
tests/                  pruebas unitarias y de integración
docs/capturas/          imágenes de este README
```

## Limitaciones

- Las tareas completadas se guardan en la base, pero la API no tiene un endpoint para listarlas. En la página se ven solo hasta recargarla.
- No hay usuarios ni inicio de sesión: todos los que acceden ven las mismas tareas.
- No se pueden eliminar tareas ni volver a marcarlas como pendientes.
- El frontend no tiene pruebas automatizadas.

## Autores

- [@KaelAO123](https://github.com/KaelAO123)
- [@Erickxdps](https://github.com/Erickxdps)
