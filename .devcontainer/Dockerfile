FROM mcr.microsoft.com/devcontainers/python:1-3.12-bookworm

COPY docs/ /opt/lector-xml/

CMD ["python3", "-m", "http.server", "8080", "--bind", "0.0.0.0", "--directory", "/opt/lector-xml"]
