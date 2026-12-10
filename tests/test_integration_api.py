import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.main import app
from app.infrastructure.database import Base
from app.infrastructure.repositories import TareaModel
from app.presentation.routes import get_db

# Configurar Base de datos de prueba (SQLite en memoria)
SQLALCHEMY_DATABASE_URL = "sqlite:///./test.db"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base.metadata.create_all(bind=engine)

def override_get_db():
    try:
        db = TestingSessionLocal()
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)

@pytest.fixture(autouse=True)
def limpiar_bd():
    # Limpiar la base de datos antes de cada test
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield

def test_cp01_registrar_tarea_api():
    response = client.post("/api/v1/tareas", json={"titulo": "Tarea API", "descripcion": "Test"})
    assert response.status_code == 201
    assert response.json()["titulo"] == "Tarea API"
    assert response.json()["completada"] is False

def test_cp02_registrar_tarea_titulo_vacio():
    response = client.post("/api/v1/tareas", json={"titulo": "   ", "descripcion": "Test"})
    assert response.status_code == 422 # Pydantic rechaza

def test_cp03_modificar_tarea():
    res_crear = client.post("/api/v1/tareas", json={"titulo": "Original"})
    tarea_id = res_crear.json()["id"]
    
    response = client.put(f"/api/v1/tareas/{tarea_id}", json={"titulo": "Modificada"})
    assert response.status_code == 200
    assert response.json()["titulo"] == "Modificada"

def test_cp04_modificar_tarea_inexistente():
    import uuid
    response = client.put(f"/api/v1/tareas/{uuid.uuid4()}", json={"titulo": "Error"})
    assert response.status_code == 404

def test_cp05_completar_tarea_idempotente():
    res_crear = client.post("/api/v1/tareas", json={"titulo": "Para completar"})
    tarea_id = res_crear.json()["id"]
    
    res1 = client.patch(f"/api/v1/tareas/{tarea_id}/completar")
    res2 = client.patch(f"/api/v1/tareas/{tarea_id}/completar")
    
    assert res1.status_code == 200
    assert res2.status_code == 200
    assert res1.json()["fecha_actualizacion"] == res2.json()["fecha_actualizacion"]

def test_cp06_consultar_pendientes():
    # Crear dos tareas
    client.post("/api/v1/tareas", json={"titulo": "Pendiente 1"})
    res2 = client.post("/api/v1/tareas", json={"titulo": "Completada"})
    
    # Completar la segunda
    client.patch(f"/api/v1/tareas/{res2.json()['id']}/completar")
    
    # Consultar pendientes
    response = client.get("/api/v1/tareas/pendientes")
    assert response.status_code == 200
    pendientes = response.json()
    assert len(pendientes) == 1
    assert pendientes[0]["titulo"] == "Pendiente 1"