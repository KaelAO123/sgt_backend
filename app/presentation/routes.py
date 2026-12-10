from fastapi import APIRouter, Depends, HTTPException, status, Query
from typing import Optional
from sqlalchemy.orm import Session
from uuid import UUID

from app.infrastructure.database import SessionLocal
from app.infrastructure.repositories import SQLAlchemyTareaRepository
from app.application.services import GestionTareasService, FiltroTareasService
from app.domain.exceptions import TituloInvalidoError, TareaNoEncontradaError
from app.presentation.schemas import TareaCreateRequest, TareaResponse

router = APIRouter(prefix="/api/v1/tareas", tags=["Tareas"])

# Inyección de dependencias de la base de datos
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# --- ENDPOINTS ---

@router.post("", response_model=TareaResponse, status_code=status.HTTP_201_CREATED)
def registrar_tarea(payload: TareaCreateRequest, db: Session = Depends(get_db)):
    repo = SQLAlchemyTareaRepository(db)
    service = GestionTareasService(repo)
    try:
        tarea = service.registrar_tarea(payload.titulo, payload.descripcion)
        return tarea
    except TituloInvalidoError as e:
        raise HTTPException(status_code=422, detail=str(e))

@router.put("/{tarea_id}", response_model=TareaResponse)
def modificar_tarea(tarea_id: UUID, payload: TareaCreateRequest, db: Session = Depends(get_db)):
    repo = SQLAlchemyTareaRepository(db)
    service = GestionTareasService(repo)
    try:
        tarea = service.modificar_tarea(tarea_id, payload.titulo, payload.descripcion)
        return tarea
    except TareaNoEncontradaError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except TituloInvalidoError as e:
        raise HTTPException(status_code=422, detail=str(e))

@router.patch("/{tarea_id}/completar", response_model=TareaResponse)
def completar_tarea(tarea_id: UUID, db: Session = Depends(get_db)):
    repo = SQLAlchemyTareaRepository(db)
    service = GestionTareasService(repo)
    try:
        tarea = service.marcar_completada(tarea_id)
        return tarea
    except TareaNoEncontradaError as e:
        raise HTTPException(status_code=404, detail=str(e))

@router.get("/pendientes", response_model=list[TareaResponse])
def consultar_pendientes(
    skip: int = Query(0, description="Número de registros a omitir"),
    limit: int = Query(10, description="Número máximo de registros a devolver"),
    search: Optional[str] = Query(None, description="Término de búsqueda en título o descripción"),
    db: Session = Depends(get_db)
):
    repo = SQLAlchemyTareaRepository(db)
    service = FiltroTareasService(repo)
    return service.consultar_pendientes(skip=skip, limit=limit, search=search)
