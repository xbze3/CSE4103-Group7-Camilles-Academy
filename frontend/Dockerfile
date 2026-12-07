# Frontend for Camille's Academy: a production build of the Next.js app.
# Built and run by docker-compose.yml at the repository root.

FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Where /api requests are forwarded. Next fixes this when it builds, so it is a build argument.
ARG BACKEND_URL=http://backend:4000
ENV BACKEND_URL=${BACKEND_URL}
ENV NEXT_OUTPUT=standalone
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# The build downloads the Atkinson Hyperlegible font from Google Fonts, so it needs internet access.
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
# Adds each visitor's real address to X-Forwarded-For before Next.js passes /api requests on,
# so the backend's login limits cannot be dodged with a made-up header (DEF-13).
COPY --from=build --chown=node:node /app/forward-client-address.mjs ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=6 \
  CMD node -e "fetch('http://127.0.0.1:3000/login').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "--import", "./forward-client-address.mjs", "server.js"]
