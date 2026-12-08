FROM node:22-alpine
WORKDIR /app
COPY package.json server.json ./
COPY core/ ./core/
COPY cli/ ./cli/
COPY mcp/ ./mcp/
ENTRYPOINT ["node", "mcp/stdio.mjs"]
