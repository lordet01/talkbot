FROM python:3.12-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 HF_HUB_OFFLINE=1 OMP_NUM_THREADS=4 OPENBLAS_NUM_THREADS=1
RUN pip install --disable-pip-version-check --no-cache-dir --only-binary=:all: faster-whisper==1.2.1
COPY recognize.py /srv/recognize.py
USER 1000:1000
CMD ["python","/srv/recognize.py"]
