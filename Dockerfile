FROM node:26-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG SITE_URL=https://jellycut.pro
RUN SITE_URL="$SITE_URL" JELLY_DB=/tmp/build.db npm run build && rm -rf .next/cache

FROM node:26-bookworm-slim AS runtime
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates chromium ffmpeg fonts-liberation fonts-noto-color-emoji tini \
    && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 SITE_URL=https://jellycut.pro \
    PORT=4310 HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium RENDER_WORKERS=1 RENDER_GPU=off
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json /app/next.config.mjs ./
COPY --from=build /app/public ./public
COPY --from=build /app/lib ./lib
COPY --from=build /app/engine3d ./engine3d
COPY --from=build /app/worker ./worker
COPY --from=build /app/deploy ./deploy
COPY --from=build --chown=node:node /app/.next ./.next
RUN install -d -o node -g node -m 0750 /app/data /app/public/deploy
ENV JELLYCUT_SEALED_WHOP=1
USER node
EXPOSE 4310
HEALTHCHECK --start-period=45s --interval=25s --timeout=6s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "deploy/start.mjs"]
