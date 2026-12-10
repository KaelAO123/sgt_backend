import pytest
from app.domain.entities.tarea import Tarea
from app.domain.exceptions import TituloInvalidoError, TareaNoEncontradaError
from app.application.services import GestionTareasService, FiltroTareasService

# --- Fake Repository para no usar PostgreSQL ---
class FakeTareaRepository:
    def __init__(self):
        self.tareas = {}
    
    def guardar(self, tarea):
        self.tareas[tarea.id] = tarea
        return tarea
    
    def obtener_por_id(self, tarea_id):
        return self.tareas.get(tarea_id)
    
    def actualizar(self, tarea):
        self.tareas[tarea.id] = tarea
        return tarea
        
    def obtener_pendientes(self, skip=0, limit=10, search=None):
        return [t for t in self.tareas.values() if not t.completada]

def test_crear_tarea_exitosa():
    tarea = Tarea.crear("Comprar pan", "Ir a la panadería")
    assert tarea.titulo == "Comprar pan"
    assert tarea.completada is False
    assert tarea.id is not None

def test_crear_tarea_titulo_vacio_falla():
    with pytest.raises(TituloInvalidoError):
        Tarea.crear("   ", "Solo espacios")

def test_completar_tarea_es_idempotente():
    tarea = Tarea.crear("Test", None)
    fecha_original = tarea.fecha_actualizacion
    
    tarea.completar() # Primera vez
    fecha_primera_completada = tarea.fecha_actualizacion
    
    tarea.completar() # Segunda vez
    # Verificamos que la fecha no cambió en el segundo intento
    assert tarea.fecha_actualizacion == fecha_primera_completada

@pytest.fixture
def service():
    repo = FakeTareaRepository()
    return GestionTareasService(repo)

def test_registrar_tarea_service(service):
    tarea = service.registrar_tarea("Nueva tarea", "Descripción")
    assert tarea.titulo == "Nueva tarea"

def test_modificar_tarea_inexistente_falla(service):
    import uuid
    with pytest.raises(TareaNoEncontradaError):
        service.modificar_tarea(uuid.uuid4(), "Nuevo titulo", "Nueva desc")