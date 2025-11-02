import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export class GcloudTool {
  private deniedCommands = [
    'gcloud auth login',
    'gcloud auth application-default login',
    'gcloud config set account',
    'gcloud config set project',
    'gcloud init',
    'gcloud interactive',
  ];

  getTools(): Tool[] {
    return [
      {
        name: 'run_gcloud_command',
        description: 'Executes a gcloud command. Some commands are restricted for security.',
        inputSchema: {
          type: 'object',
          properties: {
            command: {
              type: 'string',
              description: 'The gcloud command to execute (without the gcloud prefix)',
            },
            project: {
              type: 'string',
              description: 'Optional project ID to use for the command',
            },
          },
          required: ['command'],
        },
      },
    ];
  }

  hasTool(name: string): boolean {
    return name === 'run_gcloud_command';
  }

  async executeTool(name: string, args: any) {
    if (name === 'run_gcloud_command') {
      return await this.runGcloudCommand(args);
    }
    throw new Error(`Unknown tool: ${name}`);
  }

  private async runGcloudCommand(args: any) {
    const { command, project } = args;
    
    if (!command) {
      throw new Error('Command is required');
    }

    // Check for denied commands
    const fullCommand = `gcloud ${command}`;
    for (const denied of this.deniedCommands) {
      if (fullCommand.startsWith(denied)) {
        throw new Error(`Command '${denied}' is not allowed for security reasons`);
      }
    }

    let gcloudCommand = fullCommand;
    if (project) {
      gcloudCommand = `gcloud --project=${project} ${command}`;
    }

    try {
      const { stdout, stderr } = await execAsync(gcloudCommand, {
        timeout: 30000, // 30 second timeout
        maxBuffer: 1024 * 1024 * 10, // 10MB buffer
      });

      return {
        content: [
          {
            type: 'text',
            text: `Command: ${gcloudCommand}\n\nOutput:\n${stdout}${stderr ? `\n\nErrors:\n${stderr}` : ''}`,
          },
        ],
      };
    } catch (error: any) {
      return {
        content: [
          {
            type: 'text',
            text: `Command failed: ${gcloudCommand}\n\nError: ${error.message}`,
          },
        ],
        isError: true,
      };
    }
  }
}
