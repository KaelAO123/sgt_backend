from pydantic import BaseModel, Field, field_validator, ConfigDict
from uuid import UUID
from datetime import datetime

class TareaCreateRequest(BaseModel):
    titulo: str = Field(..., min_length=1, max_length=200)
    descripcion: str | None = Field(None, max_length=1000)

    @field_validator('titulo')
    def validar_titulo(cls, v):
        if not v.strip():
            raise ValueError("El título no puede estar vacío ni contener solo espacios.")
        return v

class TareaResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    titulo: str
    descripcion: str | None
    completada: bool
    fecha_creacion: datetime
    fecha_actualizacion: datetime