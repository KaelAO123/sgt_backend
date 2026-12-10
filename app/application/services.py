from uuid import UUID
from app.application.interfaces import TareaRepository
from app.domain.entities.tarea import Tarea
from app.domain.exceptions import TareaNoEncontradaError

class GestionTareasService:
    def __init__(self, repo: TareaRepository):
        self.repo = repo

    def registrar_tarea(self, titulo: str, descripcion: str | None) -> Tarea:
        nueva_tarea = Tarea.crear(titulo, descripcion)
        return self.repo.guardar(nueva_tarea)

    def modificar_tarea(self, tarea_id: UUID, titulo: str, descripcion: str | None) -> Tarea:
        tarea = self.repo.obtener_por_id(tarea_id)
        if not tarea:
            raise TareaNoEncontradaError(f"La tarea con ID {tarea_id} no existe.")
        tarea.modificar(titulo, descripcion)
        return self.repo.actualizar(tarea)

    def marcar_completada(self, tarea_id: UUID) -> Tarea:
        tarea = self.repo.obtener_por_id(tarea_id)
        if not tarea:
            raise TareaNoEncontradaError(f"La tarea con ID {tarea_id} no existe.")
        tarea.completar()
        return self.repo.actualizar(tarea)

class FiltroTareasService:
    def __init__(self, repo: TareaRepository):
        self.repo = repo

    def consultar_pendientes(self, skip: int = 0, limit: int = 10, search: str = None) -> list[Tarea]:
        return self.repo.obtener_pendientes(skip=skip, limit=limit, search=search)
