#!/usr/bin/env node
/**
 * FlawGate Local Streamable HTTP MCP + Wiki Server (`mcp/http.mjs`)
 * Exposes:
 *   POST /mcp              -> JSON-RPC 2.0 Streamable HTTP MCP endpoint
 *   GET  /health           -> JSON health + arena index
 *   GET  /wiki/:arena.txt  -> Compact plain-text protocol (<=250 tokens)
 */

import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { ENGINE_VERSION, listPacks, getPack } from '../core/index.mjs';
import { handleMcpMessage, renderCompactWikiProtocol, SERVER_INFO } from './protocol.mjs';

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type, accept, mcp-session-id',
  });
  res.end(body);
}

export function createHttpServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, POST, OPTIONS',
        'access-control-allow-headers': 'content-type, accept, mcp-session-id',
      });
      res.end();
      return;
    }

    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      sendJson(res, 200, {
        ok: true,
        server: SERVER_INFO,
        version: ENGINE_VERSION,
        endpoints: {
          mcp: '/mcp',
          wiki: '/wiki/<arena>.txt',
        },
        arenas: listPacks().map((p) => p.id),
      });
      return;
    }

    const wikiMatch = url.pathname.match(/^\/(?:wiki\/)?([a-z0-9-]+)\.txt$/);
    if (req.method === 'GET' && wikiMatch) {
      const pack = getPack(wikiMatch[1]);
      if (!pack) {
        sendJson(res, 404, { error: `Unknown arena "${wikiMatch[1]}".` });
        return;
      }
      res.writeHead(200, {
        'content-type': 'text/plain; charset=utf-8',
        'access-control-allow-origin': '*',
        'cache-control': 'public, max-age=300',
      });
      res.end(renderCompactWikiProtocol(pack));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/mcp') {
      const chunks = [];
      let total = 0;
      for await (const chunk of req) {
        total += chunk.length;
        if (total > 262144) {
          sendJson(res, 413, { error: 'Payload too large' });
          return;
        }
        chunks.push(chunk);
      }

      let payload;
      try {
        payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch (err) {
        sendJson(res, 400, {
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: `Parse error: ${err.message}` },
        });
        return;
      }

      if (Array.isArray(payload)) {
        const responses = payload.map((m) => handleMcpMessage(m)).filter(Boolean);
        sendJson(res, 200, responses);
        return;
      }

      const response = handleMcpMessage(payload);
      if (!response) {
        res.writeHead(202, { 'access-control-allow-origin': '*' });
        res.end();
        return;
      }
      sendJson(res, 200, response);
      return;
    }

    sendJson(res, 404, { error: 'Not found. Use POST /mcp or GET /health.' });
  });
}

export function startHttpServer(port = 8787) {
  const server = createHttpServer();
  server.listen(port, '127.0.0.1', () => {
    console.log(`[flawgate] Streamable HTTP MCP listening at http://127.0.0.1:${port}/mcp`);
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startHttpServer(Number(process.env.PORT || 8787));
}
