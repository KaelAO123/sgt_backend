import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime
from sqlalchemy.dialects.postgresql import UUID
from app.infrastructure.database import Base, SessionLocal
from app.domain.entities.tarea import Tarea

# --- Modelo de Base de Datos (SQLAlchemy) ---
class TareaModel(Base):
    __tablename__ = "tareas"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    titulo = Column(String(200), nullable=False)
    descripcion = Column(String(1000), nullable=True)
    completada = Column(Boolean, default=False, nullable=False)
    fecha_creacion = Column(DateTime(timezone=True), nullable=False)
    fecha_actualizacion = Column(DateTime(timezone=True), nullable=False)

# --- Implementación del Repositorio ---
class SQLAlchemyTareaRepository:
    def __init__(self, db_session):
        self.db = db_session

    def _to_domain(self, model: TareaModel) -> Tarea:
        return Tarea(
            id=model.id, titulo=model.titulo, descripcion=model.descripcion,
            completada=model.completada, fecha_creacion=model.fecha_creacion,
            fecha_actualizacion=model.fecha_actualizacion
        )

    def guardar(self, tarea: Tarea) -> Tarea:
        model = TareaModel(
            id=tarea.id, titulo=tarea.titulo, descripcion=tarea.descripcion,
            completada=tarea.completada, fecha_creacion=tarea.fecha_creacion,
            fecha_actualizacion=tarea.fecha_actualizacion
        )
        self.db.add(model)
        self.db.commit()
        self.db.refresh(model)
        return self._to_domain(model)

    def obtener_por_id(self, tarea_id: uuid.UUID) -> Tarea | None:
        model = self.db.query(TareaModel).filter(TareaModel.id == tarea_id).first()
        return self._to_domain(model) if model else None

    def actualizar(self, tarea: Tarea) -> Tarea:
        model = self.db.query(TareaModel).filter(TareaModel.id == tarea.id).first()
        if model:
            model.titulo = tarea.titulo
            model.descripcion = tarea.descripcion
            model.completada = tarea.completada
            model.fecha_actualizacion = tarea.fecha_actualizacion
            self.db.commit()
            self.db.refresh(model)
            return self._to_domain(model)
        return tarea

    def obtener_pendientes(self) -> list[Tarea]:
        models = self.db.query(TareaModel).filter(TareaModel.completada == False).all()
        return [self._to_domain(m) for m in models]

    def obtener_pendientes(self, skip: int = 0, limit: int = 10, search: str = None) -> list[Tarea]:
        query = self.db.query(TareaModel).filter(TareaModel.completada == False)
        
        # Filtro de búsqueda por título o descripción
        if search:
            query = query.filter(
                (TareaModel.titulo.ilike(f"%{search}%")) | 
                (TareaModel.descripcion.ilike(f"%{search}%"))
            )
            
        # Paginación
        models = query.offset(skip).limit(limit).all()
        return [self._to_domain(m) for m in models]