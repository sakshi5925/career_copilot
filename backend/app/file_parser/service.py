import os
import re

from pypdf import PdfReader
from pypdf.errors import PdfReadError


class FileParser:
    SUPPORTED_EXTENSIONS = frozenset({".pdf", ".txt"})

    def parse(self, file_path: str) -> str:

        extension = os.path.splitext(file_path)[1].lower()

        if extension not in self.SUPPORTED_EXTENSIONS:
            raise ValueError("Unsupported file type")

        if extension == ".txt":

            try:
                with open(file_path, "r", encoding="utf-8") as file:
                    text = file.read()
            except UnicodeDecodeError as exc:
                raise ValueError(
                    "Text files must contain valid UTF-8 content."
                ) from exc

            if "\x00" in text:
                raise ValueError("Text file contains invalid binary content.")

            return self._clean_text(text)

        elif extension == ".pdf":

            with open(file_path, "rb") as file:
                header = file.read(1024)
                file.seek(0, os.SEEK_END)
                file_size = file.tell()
                file.seek(max(file_size - 1024, 0))
                trailer = file.read()

            if b"%PDF-" not in header:
                raise ValueError("File content does not match PDF format.")

            if b"%%EOF" not in trailer:
                raise ValueError("PDF document is incomplete.")

            try:
                reader = PdfReader(file_path)

                pages = []

                for page in reader.pages:
                    page_text = page.extract_text() or ""
                    pages.append(page_text)

                text = "\n\n".join(pages)
            except (PdfReadError, EOFError, ValueError) as exc:
                raise ValueError(
                    "PDF document is malformed or cannot be read."
                ) from exc

            return self._clean_text(text)

        raise ValueError("Unsupported file type")

    def _clean_text(self, text: str) -> str:

        # --------------------------------
        # 1. Normalize common PDF artifacts
        # --------------------------------

        text = text.replace("\u00a0", " ")

        # Common words that PDF extraction may split incorrectly.
        replacements = {
            "T echnology": "Technology",
            "F rameworks": "Frameworks",
            "Y ugant": "Yugant",
            "V adodara": "Vadodara",
            "E-V oting": "E-Voting",
            "T ext-to-Speech": "Text-to-Speech",
            "F unctions": "Functions",
            "T ools": "Tools",
        }

        for old, new in replacements.items():
            text = text.replace(old, new)

        # --------------------------------
        # 2. Fix number + word spacing
        # --------------------------------

        # Example:
        # supporting1,038 -> supporting 1,038
        # serve48,940 -> serve 48,940
        # curated20+regional -> curated 20+regional

        text = re.sub(
            r"([A-Za-z])(\d)",
            r"\1 \2",
            text
        )

        # Example:
        # 20+regional -> 20+ regional
        # 600+DSA -> 600+ DSA

        text = re.sub(
            r"(\d\+)([A-Za-z])",
            r"\1 \2",
            text
        )

        # --------------------------------
        # 3. Fix common word boundaries
        # --------------------------------

        # Example:
        # customersand -> customers and
        # usingSupabase -> using Supabase

        text = re.sub(
            r"([a-z])([A-Z][a-z]+)",
            r"\1 \2",
            text
        )

        # --------------------------------
        # 4. Normalize repeated spaces
        # --------------------------------

        text = re.sub(r"[ \t]+", " ", text)

        # --------------------------------
        # 5. Clean individual lines
        # --------------------------------

        lines = []

        for line in text.splitlines():

            line = line.strip()

            if line:
                lines.append(line)

        return "\n".join(lines)