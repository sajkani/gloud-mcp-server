#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { GcloudTool } from './tools/gcloud.js';
import { GCSTool } from './tools/gcs.js';
import { GCETool } from './tools/gce.js';

class GoogleCloudMCPServer {
  private server: Server;
  private gcloudTool: GcloudTool;
  private gcsTool: GCSTool;
  private gceTool: GCETool;

  constructor() {
    this.server = new Server(
      {
        name: 'gcloud-mcp',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.gcloudTool = new GcloudTool();
    this.gcsTool = new GCSTool();
    this.gceTool = new GCETool();

    this.setupHandlers();
  }

  private setupHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          ...this.gcloudTool.getTools(),
          ...this.gcsTool.getTools(),
          ...this.gceTool.getTools(),
        ],
      };
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        if (this.gcloudTool.hasTool(name)) {
          return await this.gcloudTool.executeTool(name, args);
        }
        
        if (this.gcsTool.hasTool(name)) {
          return await this.gcsTool.executeTool(name, args);
        }
        
        if (this.gceTool.hasTool(name)) {
          return await this.gceTool.executeTool(name, args);
        }

        throw new Error(`Unknown tool: ${name}`);
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error executing ${name}: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    });
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Google Cloud MCP Server running on stdio');
  }
}

const server = new GoogleCloudMCPServer();
server.run().catch(console.error);
