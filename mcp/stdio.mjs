#!/usr/bin/env node
/**
 * FlawGate Stdio MCP Server (`mcp/stdio.mjs`)
 * Works with Antigravity, Cursor, Claude Desktop, Claude Code, and any stdio MCP host.
 * Supports standard newline-delimited JSON-RPC framing.
 */

import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { handleMcpMessage } from './protocol.mjs';

export function startStdioServer() {
  const rl = createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch (err) {
      const errResp = {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: `Parse error: ${err.message}` },
      };
      process.stdout.write(`${JSON.stringify(errResp)}\n`);
      return;
    }

    const resp = handleMcpMessage(msg);
    if (resp) {
      process.stdout.write(`${JSON.stringify(resp)}\n`);
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startStdioServer();
}
