FROM python:3.12-slim AS build
WORKDIR /app
COPY pyproject.toml ./
COPY src ./src
RUN pip install --no-cache-dir --prefix=/install .

FROM python:3.12-slim AS runtime
WORKDIR /app
COPY --from=build /install /usr/local
RUN useradd --no-create-home --shell /usr/sbin/nologin worker
USER worker
EXPOSE 9100
CMD ["python", "-m", "worker.main"]
