from dataclasses import dataclass
from datetime import datetime, timezone
from uuid import UUID, uuid4
from app.domain.exceptions import TituloInvalidoError

@dataclass
class Tarea:
    id: UUID
    titulo: str
    descripcion: str | None
    completada: bool
    fecha_creacion: datetime
    fecha_actualizacion: datetime

    @classmethod
    def crear(cls, titulo: str, descripcion: str | None = None) -> "Tarea":
        if not titulo or not titulo.strip():
            raise TituloInvalidoError("El título no puede estar vacío o contener solo espacios.")
        
        ahora = datetime.now(timezone.utc)
        return cls(
            id=uuid4(),
            titulo=titulo.strip(),
            descripcion=descripcion.strip() if descripcion else None,
            completada=False,
            fecha_creacion=ahora,
            fecha_actualizacion=ahora
        )

    def modificar(self, nuevo_titulo: str, nueva_descripcion: str | None):
        if not nuevo_titulo or not nuevo_titulo.strip():
            raise TituloInvalidoError("El título no puede estar vacío.")
        self.titulo = nuevo_titulo.strip()
        self.descripcion = nueva_descripcion.strip() if nueva_descripcion else None
        self.fecha_actualizacion = datetime.now(timezone.utc)

    def completar(self):
        # Regla de Negocio: Idempotencia (completar algo ya completado no hace nada)
        if self.completada:
            return
        self.completada = True
        self.fecha_actualizacion = datetime.now(timezone.utc)