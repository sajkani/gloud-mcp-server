#!/usr/bin/env node

import express from 'express';
import cors from 'cors';
import { GcloudTool } from './tools/gcloud.js';
import { GCSTool } from './tools/gcs.js';
import { GCETool } from './tools/gce.js';

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(express.json());

const gcloudTool = new GcloudTool();
const gcsTool = new GCSTool();
const gceTool = new GCETool();

// Helper function to execute a tool
async function executeTool(toolName: string, args: any) {
  if (gcloudTool.hasTool(toolName)) {
    return await gcloudTool.executeTool(toolName, args);
  } else if (gcsTool.hasTool(toolName)) {
    return await gcsTool.executeTool(toolName, args);
  } else if (gceTool.hasTool(toolName)) {
    return await gceTool.executeTool(toolName, args);
  }
  return null;
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'gcloud-mcp' });
});

// List all available tools
app.get('/tools', (req, res) => {
  try {
    const tools = [
      ...gcloudTool.getTools(),
      ...gcsTool.getTools(),
      ...gceTool.getTools(),
    ];
    res.json({ tools });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

// Execute a tool
app.post('/tools/:toolName/execute', async (req, res) => {
  try {
    const { toolName } = req.params;
    const args = req.body;

    const result = await executeTool(toolName, args);
    if (!result) {
      return res.status(404).json({
        error: `Unknown tool: ${toolName}`,
      });
    }

    // Convert MCP response format to HTTP response
    if ('isError' in result && result.isError) {
      return res.status(500).json({
        error: result.content[0]?.text || 'Unknown error',
        content: result.content,
      });
    } else {
      return res.json({
        success: true,
        content: result.content,
      });
    }
  } catch (error) {
    return res.status(500).json({
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

// POST /tools/:toolName - Direct tool execution (client expected format)
app.post('/tools/:toolName', async (req, res) => {
  try {
    const { toolName } = req.params;
    const args = req.body;

    const result = await executeTool(toolName, args);
    if (!result) {
      return res.status(404).json({
        error: `Unknown tool: ${toolName}`,
      });
    }

    if ('isError' in result && result.isError) {
      return res.status(500).json({
        error: result.content[0]?.text || 'Unknown error',
        content: result.content,
      });
    } else {
      return res.json({
        success: true,
        content: result.content,
      });
    }
  } catch (error) {
    return res.status(500).json({
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

// POST /call - Simple MCP call format: {"tool":"name","arguments":{}}
app.post('/call', async (req, res) => {
  try {
    const { tool, arguments: args } = req.body;

    if (!tool) {
      return res.status(400).json({
        error: 'Tool name is required in "tool" field',
      });
    }

    const result = await executeTool(tool, args || {});
    if (!result) {
      return res.status(404).json({
        error: `Unknown tool: ${tool}`,
      });
    }

    if ('isError' in result && result.isError) {
      return res.status(500).json({
        error: result.content[0]?.text || 'Unknown error',
        content: result.content,
      });
    } else {
      return res.json({
        success: true,
        content: result.content,
      });
    }
  } catch (error) {
    return res.status(500).json({
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

// POST /mcp/call - MCP call endpoint (different from /mcp)
app.post('/mcp/call', async (req, res) => {
  try {
    const { name, tool, arguments: args } = req.body;
    const toolName = name || tool;

    if (!toolName) {
      return res.status(400).json({
        error: 'Tool name is required in "name" or "tool" field',
      });
    }

    const result = await executeTool(toolName, args || {});
    if (!result) {
      return res.status(404).json({
        error: `Unknown tool: ${toolName}`,
      });
    }

    if ('isError' in result && result.isError) {
      return res.status(500).json({
        error: result.content[0]?.text || 'Unknown error',
        content: result.content,
      });
    } else {
      return res.json({
        success: true,
        content: result.content,
      });
    }
  } catch (error) {
    return res.status(500).json({
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

// MCP JSON-RPC compatible endpoint
app.post('/mcp', async (req, res) => {
  try {
    const { method, params } = req.body;

    if (method === 'tools/list') {
      const tools = [
        ...gcloudTool.getTools(),
        ...gcsTool.getTools(),
        ...gceTool.getTools(),
      ];
      return res.json({
        jsonrpc: '2.0',
        id: req.body.id,
        result: { tools },
      });
    } else if (method === 'tools/call') {
      const { name, arguments: args } = params;

      const result = await executeTool(name, args);
      if (!result) {
        return res.status(400).json({
          jsonrpc: '2.0',
          id: req.body.id,
          error: {
            code: -32601,
            message: `Unknown tool: ${name}`,
          },
        });
      }

      if ('isError' in result && result.isError) {
        return res.json({
          jsonrpc: '2.0',
          id: req.body.id,
          error: {
            code: -32000,
            message: result.content[0]?.text || 'Execution error',
          },
        });
      } else {
        return res.json({
          jsonrpc: '2.0',
          id: req.body.id,
          result,
        });
      }
    } else {
      return res.status(400).json({
        jsonrpc: '2.0',
        id: req.body.id,
        error: {
          code: -32601,
          message: `Unknown method: ${method}`,
        },
      });
    }
  } catch (error) {
    return res.status(500).json({
      jsonrpc: '2.0',
      id: req.body.id,
      error: {
        code: -32603,
        message: error instanceof Error ? error.message : String(error),
      },
    });
  }
});

app.listen(PORT, () => {
  console.log(`Google Cloud MCP Server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`Tools list: http://localhost:${PORT}/tools`);
});
