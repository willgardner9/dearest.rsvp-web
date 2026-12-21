# The CI job builds the server and puts the files in dist/.
# This image only runs those files. It does not install packages.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY dist ./dist
USER node
EXPOSE 3000
# Docker and Dokploy use this check to know that the server answers.
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT:-3000}/to/_health" || exit 1
CMD ["node", "dist/server/server.mjs"]
