# Backend API for Camille's Academy. Built and run by docker-compose.yml at the repository root.
FROM node:22-bookworm-slim

ENV NODE_ENV=production NPM_CONFIG_UPDATE_NOTIFIER=false
WORKDIR /app

# Production dependencies only. argon2 ships prebuilt binaries for this image, so no compiler is needed.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY knexfile.js ./
COPY src ./src
COPY docker-entrypoint.sh ./

# Uploaded resources and submissions live here (a named volume in docker-compose.yml).
RUN mkdir -p /app/uploads && chown -R node:node /app/uploads && chmod +x docker-entrypoint.sh
USER node

EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=6 \
  CMD node -e "fetch('http://127.0.0.1:4000/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Applies any pending migrations, then starts the API.
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "src/server.js"]
