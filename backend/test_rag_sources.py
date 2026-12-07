from types import SimpleNamespace
from unittest.mock import MagicMock

import app.main  # noqa: F401 - register all SQLAlchemy mappers
from app.conversations.service import ConversationService
from app.resume.chunk_service import ResumeChunkService
from app.resume.schemas import ResumeQuestionResponse


def make_chunk(chunk_id=1, version_id=10, index=0, content="Python & FastAPI"):
    return SimpleNamespace(
        id=chunk_id,
        resume_version_id=version_id,
        chunk_index=index,
        content=content,
        chunk_metadata={"section": "skills"},
        embedding=[0.1, 0.2, 0.3],
    )


def test_answer_question_returns_sources_from_chunks():
    version_repo = MagicMock()
    version_repo.get_by_id_for_user.return_value = SimpleNamespace(id=10)
    embedding_service = MagicMock()
    embedding_service.generate_embedding.return_value = [0.1, 0.2]
    chunk_repo = MagicMock()
    chunk_repo.search_similar.return_value = [make_chunk(1, 10, 0, "Built APIs")]
    ai_service = MagicMock()
    ai_service.generate_resume_answer.return_value = "You built APIs."

    service = ResumeChunkService(
        chunk_repository=chunk_repo,
        version_repository=version_repo,
        embedding_service=embedding_service,
        ai_service=ai_service,
    )

    result = service.answer_question(resume_version_id=10, user_id=1, question="What did I build?")
    assert result["answer"] == "You built APIs."
    assert len(result["sources"]) == 1
    assert result["sources"][0] == {
        "id": 1,
        "resume_version_id": 10,
        "chunk_index": 0,
        "content": "Built APIs",
        "chunk_metadata": {"section": "skills"},
    }
    assert "embedding" not in result["sources"][0]

    # Existing /ask schema compatibility
    ask_model = ResumeQuestionResponse(**result)
    assert ask_model.answer == "You built APIs."


def test_answer_question_no_chunks_returns_empty_sources():
    version_repo = MagicMock()
    version_repo.get_by_id_for_user.return_value = SimpleNamespace(id=10)
    embedding_service = MagicMock()
    embedding_service.generate_embedding.return_value = [0.1, 0.2]
    chunk_repo = MagicMock()
    chunk_repo.search_similar.return_value = []
    ai_service = MagicMock()

    service = ResumeChunkService(
        chunk_repository=chunk_repo,
        version_repository=version_repo,
        embedding_service=embedding_service,
        ai_service=ai_service,
    )

    result = service.answer_question(resume_version_id=10, user_id=1, question="Anything?")
    assert result["sources"] == []
    assert isinstance(result["answer"], str) and len(result["answer"]) > 0
    ai_service.generate_resume_answer.assert_not_called()


def test_answer_question_ai_failure_propagates():
    version_repo = MagicMock()
    version_repo.get_by_id_for_user.return_value = SimpleNamespace(id=10)
    embedding_service = MagicMock()
    embedding_service.generate_embedding.return_value = [0.1, 0.2]
    chunk_repo = MagicMock()
    chunk_repo.search_similar.return_value = [make_chunk()]
    ai_service = MagicMock()
    ai_service.generate_resume_answer.side_effect = RuntimeError("LLM down")

    service = ResumeChunkService(
        chunk_repository=chunk_repo,
        version_repository=version_repo,
        embedding_service=embedding_service,
        ai_service=ai_service,
    )

    try:
        service.answer_question(resume_version_id=10, user_id=1, question="Skills?")
        assert False, "Expected RuntimeError"
    except RuntimeError as exc:
        assert "LLM down" in str(exc)


def test_conversation_chat_persists_messages_and_returns_sources():
    conv_repo = MagicMock()
    conv_repo.get_by_id.return_value = SimpleNamespace(id=5, user_id=1, resume_version_id=10)
    msg_repo = MagicMock()
    msg_repo.get_all_by_conversation_id.return_value = []
    msg_repo.create.side_effect = lambda m: m
    version_repo = MagicMock()
    chunk_service = MagicMock()
    chunk_service.answer_question.return_value = {
        "answer": "You know Python.",
        "sources": [{"id": 1, "resume_version_id": 10, "chunk_index": 0, "content": "Python", "chunk_metadata": None}],
    }

    service = ConversationService(
        conversation_repository=conv_repo,
        message_repository=msg_repo,
        version_repository=version_repo,
        resume_chunk_service=chunk_service,
    )

    res = service.chat(conversation_id=5, user_id=1, question="What languages?")
    assert res["user_message"].role == "user"
    assert res["assistant_message"].role == "assistant"
    assert res["assistant_message"].content == "You know Python."
    assert len(res["sources"]) == 1
    assert msg_repo.create.call_count == 2


def test_conversation_chat_malformed_rag_response_cleans_up_user_message():
    conv_repo = MagicMock()
    conv_repo.get_by_id.return_value = SimpleNamespace(id=5, user_id=1, resume_version_id=10)
    msg_repo = MagicMock()
    msg_repo.get_all_by_conversation_id.return_value = []
    msg_repo.create.side_effect = lambda m: m
    version_repo = MagicMock()
    chunk_service = MagicMock()
    chunk_service.answer_question.return_value = {"answer": "", "sources": "not-a-list"}

    service = ConversationService(
        conversation_repository=conv_repo,
        message_repository=msg_repo,
        version_repository=version_repo,
        resume_chunk_service=chunk_service,
    )

    try:
        service.chat(conversation_id=5, user_id=1, question="What languages?")
        assert False, "Expected RuntimeError"
    except RuntimeError:
        pass

    msg_repo.delete.assert_called_once()


if __name__ == "__main__":
    test_answer_question_returns_sources_from_chunks()
    test_answer_question_no_chunks_returns_empty_sources()
    test_answer_question_ai_failure_propagates()
    test_conversation_chat_persists_messages_and_returns_sources()
    test_conversation_chat_malformed_rag_response_cleans_up_user_message()
    print("All RAG sources tests passed!")
