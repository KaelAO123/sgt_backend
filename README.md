# Sistema de Gestión de Tareas Personales (SGT)

![Python](https://img.shields.io/badge/Python-3.12-blue?style=flat-square&logo=python)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115.0-009688?style=flat-square&logo=fastapi)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?style=flat-square&logo=postgresql)
![Pytest](https://img.shields.io/badge/Coverage-91%25-brightgreen?style=flat-square)
![Radon](https://img.shields.io/badge/McCabe%20Complexity-A%20(1.7)-success?style=flat-square)

Sistema web integral para la gestión de tareas personales, desarrollado como proyecto de la asignatura de **Aseguramiento de la Calidad del Software (QSA)**. El sistema implementa una arquitectura monolítica modular por capas, garantizando la separación de responsabilidades, persistencia de datos y altos estándares de calidad verificada.

---

## Arquitectura del Sistema

El proyecto está dividido en dos componentes principales:

1. **Backend (API RESTful):** Construido con FastAPI, implementando el patrón Repository y Arquitectura por Capa (Presentación, Aplicación, Dominio e Infraestructura).
2. **Frontend:** Interfaz de usuario moderna y responsiva construida con HTML5, JavaScript (Vanilla) y Tailwind CSS (vía CDN).

### Capas del Backend

* **Dominio:** Entidad `Tarea` y reglas de negocio puras (validaciones, idempotencia).
* **Aplicación:** Casos de uso y orquestación (Servicios de Gestión y Filtro).
* **Infraestructura:** Implementación de repositorios con SQLAlchemy y conexión a PostgreSQL.
* **Presentación:** Endpoints HTTP y validación de esquemas con Pydantic.

---

## Requisitos Previos

* Python 3.12+
* PostgreSQL (o Docker para levantarlo fácilmente)
* Git
* Navegador web moderno

---

## Instalación y Configuración

### 1. Clonar el repositorio

```bash
git clone https://github.com/tu-usuario/sistema-gestion-tareas.git
cd sistema-gestion-tareas
