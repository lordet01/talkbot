FROM node:22-bookworm-slim
WORKDIR /srv/web
COPY web/package*.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY sites/talkbot-mini/dist/ /srv/sites/talkbot-mini/dist/
COPY web/*.mjs ./
COPY web/public ./public
USER 1000:1000
CMD ["node","server.mjs"]
