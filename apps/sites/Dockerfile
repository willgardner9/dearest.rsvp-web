# The CI job builds the server and puts the files in dist/.
# This image only runs those files. It does not install packages.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/server/server.mjs"]
