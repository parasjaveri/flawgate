/**
 * FlawGate Cloudflare Worker / Edge Remote MCP Connector (`mcp/worker.mjs`)
 * Zero Node-specific dependencies: deploys globally on Cloudflare Workers free tier
 * for ChatGPT Connectors, Claude Remote MCP, Cursor, and Antigravity.
 *
 * Deploy: npx wrangler deploy mcp/worker.mjs --name flawgate-mcp --compatibility-date 2026-01-01
 */

import { ENGINE_VERSION, listPacks, getPack } from '../core/index.mjs';
import { handleMcpMessage, renderCompactWikiProtocol, SERVER_INFO } from './protocol.mjs';

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, mcp-session-id',
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...CORS_HEADERS,
      'content-type': 'application/json; charset=utf-8',
    },
  });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      return jsonResponse({
        ok: true,
        server: SERVER_INFO,
        version: ENGINE_VERSION,
        mcpEndpoint: `${url.origin}/mcp`,
        arenas: listPacks().map((p) => ({
          id: p.id,
          name: p.name,
          protocolUrl: `${url.origin}/${p.id}.txt`,
        })),
      });
    }

    const wikiMatch = url.pathname.match(/^\/(?:wiki\/)?([a-z0-9-]+)\.txt$/);
    if (request.method === 'GET' && wikiMatch) {
      const pack = getPack(wikiMatch[1]);
      if (!pack) return jsonResponse({ error: `Unknown arena "${wikiMatch[1]}".` }, 404);
      return new Response(renderCompactWikiProtocol(pack), {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': 'public, max-age=300',
        },
      });
    }

    if (request.method === 'POST' && url.pathname === '/mcp') {
      let payload;
      try {
        payload = await request.json();
      } catch (err) {
        return jsonResponse(
          { jsonrpc: '2.0', id: null, error: { code: -32700, message: `Parse error: ${err.message}` } },
          400
        );
      }

      if (Array.isArray(payload)) {
        const responses = payload.map((m) => handleMcpMessage(m)).filter(Boolean);
        return jsonResponse(responses, 200);
      }

      const response = handleMcpMessage(payload);
      if (!response) {
        return new Response(null, { status: 202, headers: CORS_HEADERS });
      }
      return jsonResponse(response, 200);
    }

    return jsonResponse({ error: 'Not found. Connect MCP clients to POST /mcp.' }, 404);
  },
};
