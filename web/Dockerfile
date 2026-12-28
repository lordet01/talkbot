FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-kor tesseract-ocr-eng \
 && tesseract --list-langs | grep -qx kor && rm -rf /var/lib/apt/lists/*
WORKDIR /srv/web
COPY web/package*.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY sites/talkbot-mini/dist/ /srv/sites/talkbot-mini/dist/
COPY web/*.mjs ./
COPY web/public ./public
ARG APP_BUILT_AT
ENV APP_BUILT_AT=${APP_BUILT_AT}
USER 1000:1000
CMD ["node","server.mjs"]
