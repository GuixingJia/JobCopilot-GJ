import pytest
from unittest.mock import MagicMock, patch
from io import BytesIO
from zipfile import ZipFile

from app.services.file_parser import (
    download_file_bytes,
    _extract_text_from_pdf,
    _extract_text_from_docx,
    _extract_text_from_plain,
    extract_resume_text,
)


@patch("httpx.get")
def test_download_file_bytes_success(mock_get):
    mock_response = MagicMock()
    mock_response.content = b"file content"
    mock_response.raise_for_status.return_value = None
    mock_get.return_value = mock_response

    result = download_file_bytes("http://test.com/file")
    assert result == b"file content"
    mock_get.assert_called_once_with(
        "http://test.com/file", timeout=30.0, follow_redirects=True
    )


@patch("httpx.get")
def test_download_file_bytes_failure(mock_get):
    mock_response = MagicMock()
    mock_response.raise_for_status.side_effect = Exception("HTTP Error")
    mock_get.return_value = mock_response

    with pytest.raises(Exception, match="HTTP Error"):
        download_file_bytes("http://test.com/file")


def test_download_file_bytes_from_storage_url(tmp_path, monkeypatch):
    monkeypatch.setenv("FILE_STORAGE_PATH", str(tmp_path))
    target = tmp_path / "resumes" / "myfile.pdf"
    target.parent.mkdir(parents=True)
    target.write_bytes(b"local pdf content")

    result = download_file_bytes("/api/storage/download?key=myfile.pdf&expiry=123456")
    assert result == b"local pdf content"


def test_download_file_bytes_from_nested_storage_url(tmp_path, monkeypatch):
    monkeypatch.setenv("FILE_STORAGE_PATH", str(tmp_path))
    target = tmp_path / "conversations" / "conversation-1" / "attachment.pdf"
    target.parent.mkdir(parents=True)
    target.write_bytes(b"nested local pdf content")

    result = download_file_bytes(
        "/api/storage/download?key=conversations%2Fconversation-1%2Fattachment.pdf"
    )
    assert result == b"nested local pdf content"


def test_download_file_bytes_rejects_storage_path_traversal(tmp_path, monkeypatch):
    monkeypatch.setenv("FILE_STORAGE_PATH", str(tmp_path))

    with pytest.raises(FileNotFoundError, match="Could not resolve"):
        download_file_bytes("/api/storage/download?key=..%2Foutside.pdf")


def test_download_file_bytes_from_object_key(tmp_path, monkeypatch):
    monkeypatch.setenv("FILE_STORAGE_PATH", str(tmp_path))
    target = tmp_path / "resumes" / "2026" / "05" / "03" / "uuid_file.pdf"
    target.parent.mkdir(parents=True)
    target.write_bytes(b"nested file content")

    result = download_file_bytes("uuid_file.pdf")
    assert result == b"nested file content"


def test_download_file_bytes_local_not_found(tmp_path, monkeypatch):
    monkeypatch.setenv("FILE_STORAGE_PATH", str(tmp_path))
    with pytest.raises(ValueError, match="Unsupported attachment reference"):
        download_file_bytes("nonexistent.pdf")


@patch("app.services.file_parser.PdfReader")
def test_extract_text_from_pdf(mock_reader_class):
    mock_reader = MagicMock()
    mock_page1 = MagicMock()
    mock_page1.extract_text.return_value = "Page 1 text"
    mock_page2 = MagicMock()
    mock_page2.extract_text.return_value = "Page 2 text"
    mock_reader.pages = [mock_page1, mock_page2]
    mock_reader_class.return_value = mock_reader

    result = _extract_text_from_pdf(b"fake pdf bytes")
    assert result == "Page 1 text\nPage 2 text"


def _build_pdf(*page_texts: str) -> bytes:
    """Build a minimal valid PDF with one Helvetica text line per page."""
    page_count = len(page_texts)
    font_id = 3 + 2 * page_count
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [%s] /Count %d >>"
        % (b" ".join(b"%d 0 R" % (3 + 2 * i) for i in range(page_count)), page_count),
    ]
    for index, text in enumerate(page_texts):
        content = b"BT /F1 24 Tf 72 720 Td (%s) Tj ET" % text.encode("ascii")
        objects.append(
            b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            b"/Contents %d 0 R /Resources << /Font << /F1 %d 0 R >> >> >>"
            % (4 + 2 * index, font_id)
        )
        objects.append(
            b"<< /Length %d >>\nstream\n%s\nendstream" % (len(content), content)
        )
    objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")

    pdf = bytearray(b"%PDF-1.4\n")
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(len(pdf))
        pdf += b"%d 0 obj\n%s\nendobj\n" % (number, body)
    xref_offset = len(pdf)
    pdf += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objects) + 1)
    for offset in offsets:
        pdf += b"%010d 00000 n \n" % offset
    pdf += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (
        len(objects) + 1,
        xref_offset,
    )
    return bytes(pdf)


def test_extract_text_from_real_pdf():
    # Parses an actual PDF (no PdfReader mock) so pypdf upgrades are exercised.
    pdf_bytes = _build_pdf("Senior Python Engineer", "Kubernetes and FastAPI")

    result = _extract_text_from_pdf(pdf_bytes)

    assert result == "Senior Python Engineer\nKubernetes and FastAPI"


def test_extract_text_from_docx():
    xml_content = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
            <w:p><w:r><w:t>Hello</w:t></w:r></w:p>
            <w:p><w:r><w:t>World</w:t></w:r></w:p>
        </w:body>
    </w:document>
    """

    zip_buffer = BytesIO()
    with ZipFile(zip_buffer, "w") as zip_file:
        zip_file.writestr("word/document.xml", xml_content)

    docx_bytes = zip_buffer.getvalue()

    result = _extract_text_from_docx(docx_bytes)
    assert result == "Hello World"


def test_extract_text_from_plain():
    result = _extract_text_from_plain(b"Hello World")
    assert result == "Hello World"


@patch("app.services.file_parser._extract_text_from_pdf")
def test_extract_resume_text_pdf(mock_extract):
    mock_extract.return_value = "pdf text"
    assert extract_resume_text(b"bytes", "pdf") == "pdf text"
    assert extract_resume_text(b"bytes", "application/pdf") == "pdf text"


@patch("app.services.file_parser._extract_text_from_docx")
def test_extract_resume_text_docx(mock_extract):
    mock_extract.return_value = "docx text"
    assert extract_resume_text(b"bytes", "docx") == "docx text"
    assert (
        extract_resume_text(
            b"bytes",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        )
        == "docx text"
    )


@patch("app.services.file_parser._extract_text_from_plain")
def test_extract_resume_text_plain(mock_extract):
    mock_extract.return_value = "plain text"
    assert extract_resume_text(b"bytes", "txt") == "plain text"
    assert extract_resume_text(b"bytes", "text/plain") == "plain text"
    assert extract_resume_text(b"bytes", "md") == "plain text"


def test_extract_resume_text_unsupported():
    with pytest.raises(ValueError, match="Unsupported resume format: unknown"):
        extract_resume_text(b"bytes", "unknown")
