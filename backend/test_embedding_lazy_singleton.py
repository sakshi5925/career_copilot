import sys
import types
from unittest.mock import MagicMock

import app.main  # noqa: F401
import app.embeddings.service as emb_module
from app.embeddings.service import EmbeddingService


def test_app_main_does_not_load_torch_or_sentence_transformers():
    assert "sentence_transformers" not in sys.modules
    assert "torch" not in sys.modules
    assert emb_module._model is None


def test_embedding_service_lazy_singleton_and_shared_across_instances():
    emb_module._model = None

    fake_model = MagicMock()
    fake_vector = MagicMock()
    fake_vector.tolist.return_value = [0.1] * 384
    fake_model.encode.return_value = fake_vector

    fake_st_cls = MagicMock(return_value=fake_model)
    fake_st_mod = types.ModuleType("sentence_transformers")
    fake_st_mod.SentenceTransformer = fake_st_cls

    original_mod = sys.modules.get("sentence_transformers")
    sys.modules["sentence_transformers"] = fake_st_mod
    try:
        svc_resume = EmbeddingService()
        svc_conv = EmbeddingService()
        assert emb_module._model is None
        fake_st_cls.assert_not_called()

        vec1 = svc_resume.generate_embedding("hello")
        vec2 = svc_conv.generate_embedding("world")

        assert len(vec1) == 384
        assert len(vec2) == 384
        fake_st_cls.assert_called_once_with("all-MiniLM-L6-v2")
        assert fake_model.encode.call_count == 2
    finally:
        emb_module._model = None
        if original_mod is not None:
            sys.modules["sentence_transformers"] = original_mod
        else:
            sys.modules.pop("sentence_transformers", None)


def test_embedding_model_load_failure_raises_runtime_error():
    emb_module._model = None

    fake_st_cls = MagicMock(side_effect=OSError("disk full"))
    fake_st_mod = types.ModuleType("sentence_transformers")
    fake_st_mod.SentenceTransformer = fake_st_cls

    original_mod = sys.modules.get("sentence_transformers")
    sys.modules["sentence_transformers"] = fake_st_mod
    try:
        svc = EmbeddingService()
        try:
            svc.generate_embedding("test")
            assert False, "Expected RuntimeError"
        except RuntimeError as exc:
            assert "Failed to load embedding model" in str(exc)
    finally:
        emb_module._model = None
        if original_mod is not None:
            sys.modules["sentence_transformers"] = original_mod
        else:
            sys.modules.pop("sentence_transformers", None)


if __name__ == "__main__":
    test_app_main_does_not_load_torch_or_sentence_transformers()
    test_embedding_service_lazy_singleton_and_shared_across_instances()
    test_embedding_model_load_failure_raises_runtime_error()
    print("All embedding lazy singleton tests passed!")
