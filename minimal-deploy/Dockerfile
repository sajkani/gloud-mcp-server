FROM node:20-slim

WORKDIR /app

COPY minimal-mcp.js package.json ./

RUN npm install

EXPOSE 8080

CMD ["node", "minimal-mcp.js"]


