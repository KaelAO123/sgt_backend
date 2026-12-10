class TareaError(Exception):
    """Excepción base para errores de dominio."""
    pass

class TituloInvalidoError(TareaError):
    pass

class TareaNoEncontradaError(TareaError):
    pass