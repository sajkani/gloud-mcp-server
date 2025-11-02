FROM node:20-slim

WORKDIR /app

COPY simple-server.js package.json ./

RUN npm install

EXPOSE 8080

CMD ["node", "simple-server.js"]


