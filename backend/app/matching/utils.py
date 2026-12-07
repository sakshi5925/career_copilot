
import hashlib

def generate_job_hash(title: str, description: str) -> str:
    """
    Generate a SHA-256 hash from the job title and description.

    The hash changes whenever either matching input changes.
    """

    content = f"{title.strip()}\n{description.strip()}"

    return hashlib.sha256(
        content.encode("utf-8")
    ).hexdigest()
