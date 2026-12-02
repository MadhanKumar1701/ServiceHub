# syntax=docker/dockerfile:1
#
# ServiceHub — single-container production image.
#
#   Stage 1  builds the React single-page app with a Node.js LTS image.
#   Stage 2  bundles that build into the Spring Boot jar (Maven + Temurin 25).
#   Stage 3  runs only the JRE as a non-root user.
#
# The Spring Boot app serves the built assets itself, so the browser talks to
# the same origin it loaded the page from (/api/...). No separate web server.

# ---------- 1. Frontend build ----------
FROM node:22-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
# VITE_API_BASE_URL is intentionally unset: the production bundle calls the
# same-origin /api path (see frontend/src/services/api.js).
RUN npm run build

# ---------- 2. Backend build ----------
FROM maven:3.9-eclipse-temurin-25 AS backend
WORKDIR /app
COPY backend/pom.xml backend/pom.xml
COPY backend/src backend/src
COPY --from=frontend /app/frontend/dist frontend/dist
RUN mvn -B -f backend/pom.xml -Pfrontend-bundle -DskipTests package

# ---------- 3. Runtime ----------
FROM eclipse-temurin:25-jre-alpine AS runtime
WORKDIR /app

# Uploads are written here. On Render the container filesystem is ephemeral:
# files survive for the life of the instance and are lost on restart/redeploy,
# which the API answers with 404 rather than an error.
RUN addgroup -S servicehub \
 && adduser -S -G servicehub servicehub \
 && mkdir -p /app/uploads /app/uploads-private \
 && chown -R servicehub:servicehub /app

COPY --from=backend /app/backend/target/servicehub-backend-1.0.0.jar /app/app.jar

USER servicehub

ENV SERVER_PORT=8080 \
    UPLOAD_DIR=/app/uploads \
    PRIVATE_UPLOAD_DIR=/app/uploads-private \
    JAVA_OPTS="-XX:MaxRAMPercentage=65 -XX:InitialRAMPercentage=20 -XX:MaxMetaspaceSize=128m -XX:ReservedCodeCacheSize=64m -XX:+UseSerialGC -XX:+ExitOnOutOfMemoryError -Xss512k"

EXPOSE 8080

# Render provides PORT; server.port resolves PORT first, then SERVER_PORT.
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
