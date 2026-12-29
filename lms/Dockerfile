# Run the compiled API + UI alongside a separate MySQL Server.
FROM node:24-bookworm-slim
WORKDIR /opt/edusync
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY --chown=node:node server/ server/
COPY --chown=node:node scripts/ scripts/
COPY --chown=node:node database/ database/
COPY --chown=node:node dist/ dist/
COPY --chown=node:node shared.js ./
USER node
ENV HOST=0.0.0.0 PORT=3000
EXPOSE 3000
CMD ["node", "server/index.js"]
