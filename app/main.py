from pathlib import Path
from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from app.presentation.routes import router as tareas_router

app = FastAPI(
    title="Sistema de Gestión de Tareas Personales",
    description="API REST para la gestión de tareas",
    version="1.0.0"
)

app.include_router(tareas_router)

# Servir frontend estático en /app
frontend_path = Path(__file__).parent.parent / "frontend"
app.mount("/app", StaticFiles(directory=frontend_path, html=True), name="frontend")

@app.get("/")
def health_check():
    return {"status": "ok", "mensaje": "Sistema operando correctamente"}

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "error": "Error interno del servidor",
            "mensaje": "Ha ocurrido un problema inesperado. Por favor, intente más tarde.",
            "path": request.url.path
        }
    )