from typing import Protocol
from uuid import UUID
from app.domain.entities.tarea import Tarea

from typing import Protocol
from uuid import UUID
from app.domain.entities.tarea import Tarea

class TareaRepository(Protocol):
    def guardar(self, tarea: Tarea) -> Tarea: ...
    def obtener_por_id(self, tarea_id: UUID) -> Tarea | None: ...
    def actualizar(self, tarea: Tarea) -> Tarea: ...
    def obtener_pendientes(self, skip: int = 0, limit: int = 10, search: str = None) -> list[Tarea]: ...
    
    