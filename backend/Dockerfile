# Production image for the Umuco Core API
FROM node:20-alpine

ENV NODE_ENV=production
WORKDIR /usr/src/app

# Install only production dependencies from the lockfile
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy the source. Secrets are never baked in: .env is excluded by .dockerignore and
# all configuration comes from environment variables at run time.
COPY --chown=node:node . .

# Uploaded files need a writable folder
RUN mkdir -p uploads/avatars uploads/contributions && chown -R node:node uploads

# Run as the unprivileged "node" user, not root
USER node

EXPOSE 5000

CMD ["npm", "start"]
