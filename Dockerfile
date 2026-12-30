FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY public ./public
COPY data ./data
ENV HOST=0.0.0.0
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
