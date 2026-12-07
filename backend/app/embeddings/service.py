import threading

_MODEL_NAME = "all-MiniLM-L6-v2"
_model = None
_model_lock = threading.Lock()


def _get_embedding_model():
    global _model
    if _model is None:
        with _model_lock:
            if _model is None:
                try:
                    from sentence_transformers import SentenceTransformer

                    _model = SentenceTransformer(_MODEL_NAME)
                except Exception as exc:
                    raise RuntimeError(
                        f"Failed to load embedding model '{_MODEL_NAME}': {exc}"
                    ) from exc
    return _model


class EmbeddingService:
    def generate_embedding(self, text: str) -> list[float]:
        model = _get_embedding_model()
        embedding = model.encode(text)
        return embedding.tolist()
