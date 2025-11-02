import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export class GCETool {
  private deniedCommands = [
    'gcloud compute instances delete',
    'gcloud compute instances create',
    'gcloud compute instances reset',
  ];

  getTools() {
    return [
      {
        name: 'list_gce_instances',
        description: 'List Google Compute Engine instances',
        inputSchema: {
          type: 'object',
          properties: {
            project: { type: 'string', description: 'Project ID (optional)' },
            zone: { type: 'string', description: 'Zone filter (optional)' },
            status: { type: 'string', description: 'Status filter: RUNNING, STOPPED, etc. (optional)' }
          }
        }
      },
      {
        name: 'start_gce_instance',
        description: 'Start a GCE instance',
        inputSchema: {
          type: 'object',
          properties: {
            instance: { type: 'string', description: 'Instance name' },
            zone: { type: 'string', description: 'Zone where the instance is located' },
            project: { type: 'string', description: 'Project ID (optional)' }
          },
          required: ['instance', 'zone']
        }
      },
      {
        name: 'stop_gce_instance',
        description: 'Stop a GCE instance',
        inputSchema: {
          type: 'object',
          properties: {
            instance: { type: 'string', description: 'Instance name' },
            zone: { type: 'string', description: 'Zone where the instance is located' },
            project: { type: 'string', description: 'Project ID (optional)' }
          },
          required: ['instance', 'zone']
        }
      },
      {
        name: 'restart_gce_instance',
        description: 'Restart a GCE instance',
        inputSchema: {
          type: 'object',
          properties: {
            instance: { type: 'string', description: 'Instance name' },
            zone: { type: 'string', description: 'Zone where the instance is located' },
            project: { type: 'string', description: 'Project ID (optional)' }
          },
          required: ['instance', 'zone']
        }
      },
      {
        name: 'get_gce_instance_info',
        description: 'Get detailed information about a GCE instance',
        inputSchema: {
          type: 'object',
          properties: {
            instance: { type: 'string', description: 'Instance name' },
            zone: { type: 'string', description: 'Zone where the instance is located' },
            project: { type: 'string', description: 'Project ID (optional)' }
          },
          required: ['instance', 'zone']
        }
      },
      {
        name: 'modify_gce_instance',
        description: 'Modify GCE instance properties (machine type, labels, etc.)',
        inputSchema: {
          type: 'object',
          properties: {
            instance: { type: 'string', description: 'Instance name' },
            zone: { type: 'string', description: 'Zone where the instance is located' },
            machine_type: { type: 'string', description: 'New machine type (optional)' },
            labels: { type: 'object', description: 'Labels to add/update (optional)' },
            project: { type: 'string', description: 'Project ID (optional)' }
          },
          required: ['instance', 'zone']
        }
      }
    ];
  }

  hasTool(name: string): boolean {
    return this.getTools().some(tool => tool.name === name);
  }

  async executeTool(name: string, args: any) {
    switch (name) {
      case 'list_gce_instances':
        return await this.listInstances(args);
      case 'start_gce_instance':
        return await this.startInstance(args);
      case 'stop_gce_instance':
        return await this.stopInstance(args);
      case 'restart_gce_instance':
        return await this.restartInstance(args);
      case 'get_gce_instance_info':
        return await this.getInstanceInfo(args);
      case 'modify_gce_instance':
        return await this.modifyInstance(args);
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  }

  private async listInstances(args: any) {
    const { project, zone, status } = args;
    
    let command = 'gcloud compute instances list --format=json';
    
    if (project) {
      command += ` --project=${project}`;
    }
    
    if (zone) {
      command += ` --filter="zone:${zone}"`;
    }
    
    if (status) {
      command += ` --filter="status:${status}"`;
    }

    try {
      const { stdout, stderr } = await execAsync(command, {
        timeout: 30000,
        maxBuffer: 1024 * 1024 * 10,
      });

      const instances = JSON.parse(stdout);
      
      return {
        content: [
          {
            type: 'text',
            text: `Found ${instances.length} GCE instances:\n\n${instances.map((instance: any) => 
              `Name: ${instance.name}\nZone: ${instance.zone}\nStatus: ${instance.status}\nMachine Type: ${instance.machineType}\nInternal IP: ${instance.networkInterfaces?.[0]?.networkIP || 'N/A'}\nExternal IP: ${instance.networkInterfaces?.[0]?.accessConfigs?.[0]?.natIP || 'N/A'}\n---`
            ).join('\n')}`
          }
        ]
      };
    } catch (error: any) {
      return {
        content: [
          {
            type: 'text',
            text: `Error listing instances: ${error.message}`,
          }
        ],
        isError: true,
      };
    }
  }

  private async startInstance(args: any) {
    const { instance, zone, project } = args;
    
    if (!instance || !zone) {
      throw new Error('Instance name and zone are required');
    }

    let command = `gcloud compute instances start ${instance} --zone=${zone}`;
    
    if (project) {
      command += ` --project=${project}`;
    }

    try {
      const { stdout, stderr } = await execAsync(command, {
        timeout: 90000, // 90 seconds for long-running start operations
        maxBuffer: 1024 * 1024 * 10,
      });

      return {
        content: [
          {
            type: 'text',
            text: `Successfully started instance ${instance} in zone ${zone}\n\nOutput:\n${stdout}${stderr ? `\n\nErrors:\n${stderr}` : ''}`,
          }
        ]
      };
    } catch (error: any) {
      return {
        content: [
          {
            type: 'text',
            text: `Error starting instance ${instance}: ${error.message}`,
          }
        ],
        isError: true,
      };
    }
  }

  private async stopInstance(args: any) {
    const { instance, zone, project } = args;
    
    if (!instance || !zone) {
      throw new Error('Instance name and zone are required');
    }

    let command = `gcloud compute instances stop ${instance} --zone=${zone}`;
    
    if (project) {
      command += ` --project=${project}`;
    }

    try {
      const { stdout, stderr } = await execAsync(command, {
        timeout: 90000, // 90 seconds for long-running stop operations
        maxBuffer: 1024 * 1024 * 10,
      });

      return {
        content: [
          {
            type: 'text',
            text: `Successfully stopped instance ${instance} in zone ${zone}\n\nOutput:\n${stdout}${stderr ? `\n\nErrors:\n${stderr}` : ''}`,
          }
        ]
      };
    } catch (error: any) {
      return {
        content: [
          {
            type: 'text',
            text: `Error stopping instance ${instance}: ${error.message}`,
          }
        ],
        isError: true,
      };
    }
  }

  private async restartInstance(args: any) {
    const { instance, zone, project } = args;
    
    if (!instance || !zone) {
      throw new Error('Instance name and zone are required');
    }

    let command = `gcloud compute instances reset ${instance} --zone=${zone}`;
    
    if (project) {
      command += ` --project=${project}`;
    }

    try {
      const { stdout, stderr } = await execAsync(command, {
        timeout: 90000, // 90 seconds for long-running restart operations
        maxBuffer: 1024 * 1024 * 10,
      });

      return {
        content: [
          {
            type: 'text',
            text: `Successfully restarted instance ${instance} in zone ${zone}\n\nOutput:\n${stdout}${stderr ? `\n\nErrors:\n${stderr}` : ''}`,
          }
        ]
      };
    } catch (error: any) {
      return {
        content: [
          {
            type: 'text',
            text: `Error restarting instance ${instance}: ${error.message}`,
          }
        ],
        isError: true,
      };
    }
  }

  private async getInstanceInfo(args: any) {
    const { instance, zone, project } = args;
    
    if (!instance || !zone) {
      throw new Error('Instance name and zone are required');
    }

    let command = `gcloud compute instances describe ${instance} --zone=${zone} --format=json`;
    
    if (project) {
      command += ` --project=${project}`;
    }

    try {
      const { stdout, stderr } = await execAsync(command, {
        timeout: 30000,
        maxBuffer: 1024 * 1024 * 10,
      });

      const instanceInfo = JSON.parse(stdout);
      
      return {
        content: [
          {
            type: 'text',
            text: `Instance Details for ${instance}:\n\n` +
                  `Name: ${instanceInfo.name}\n` +
                  `Zone: ${instanceInfo.zone}\n` +
                  `Status: ${instanceInfo.status}\n` +
                  `Machine Type: ${instanceInfo.machineType}\n` +
                  `CPU Platform: ${instanceInfo.cpuPlatform}\n` +
                  `Creation Time: ${instanceInfo.creationTimestamp}\n` +
                  `Internal IP: ${instanceInfo.networkInterfaces?.[0]?.networkIP || 'N/A'}\n` +
                  `External IP: ${instanceInfo.networkInterfaces?.[0]?.accessConfigs?.[0]?.natIP || 'N/A'}\n` +
                  `Labels: ${JSON.stringify(instanceInfo.labels || {}, null, 2)}\n` +
                  `Tags: ${instanceInfo.tags?.items?.join(', ') || 'None'}`
          }
        ]
      };
    } catch (error: any) {
      return {
        content: [
          {
            type: 'text',
            text: `Error getting instance info for ${instance}: ${error.message}`,
          }
        ],
        isError: true,
      };
    }
  }

  private async modifyInstance(args: any) {
    const { instance, zone, machine_type, labels, project } = args;
    
    if (!instance || !zone) {
      throw new Error('Instance name and zone are required');
    }

    // Stop the instance first if we're changing machine type
    if (machine_type) {
      try {
        // Use a longer timeout for stop operations within modify
        const stopCommand = `gcloud compute instances stop ${instance} --zone=${zone}${project ? ` --project=${project}` : ''}`;
        await execAsync(stopCommand, {
          timeout: 90000, // 90 seconds for stop operation
          maxBuffer: 1024 * 1024 * 10,
        });
        // Wait a moment for the instance to stop
        await new Promise(resolve => setTimeout(resolve, 5000));
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error stopping instance for machine type change: ${error instanceof Error ? error.message : String(error)}`,
            }
          ],
          isError: true,
        };
      }
    }

    let command = `gcloud compute instances set-machine-type ${instance} --zone=${zone}`;
    
    if (machine_type) {
      command += ` --machine-type=${machine_type}`;
    }
    
    if (project) {
      command += ` --project=${project}`;
    }

    try {
      const { stdout, stderr } = await execAsync(command, {
        timeout: 90000, // 90 seconds for long-running modify operations
        maxBuffer: 1024 * 1024 * 10,
      });

      let result = `Successfully modified instance ${instance} in zone ${zone}\n\n`;

      // Add labels if provided
      if (labels && Object.keys(labels).length > 0) {
        const labelPairs = Object.entries(labels).map(([key, value]) => `${key}=${value}`).join(',');
        const labelCommand = `gcloud compute instances add-labels ${instance} --zone=${zone} --labels=${labelPairs}${project ? ` --project=${project}` : ''}`;
        
        try {
          const { stdout: labelStdout } = await execAsync(labelCommand, {
            timeout: 60000, // 60 seconds for label operations
            maxBuffer: 1024 * 1024 * 10,
          });
          result += `Labels updated: ${JSON.stringify(labels)}\n`;
        } catch (labelError) {
          result += `Warning: Could not update labels: ${labelError instanceof Error ? labelError.message : String(labelError)}\n`;
        }
      }

      result += `\nOutput:\n${stdout}${stderr ? `\n\nErrors:\n${stderr}` : ''}`;

      return {
        content: [
          {
            type: 'text',
            text: result,
          }
        ]
      };
    } catch (error: any) {
      return {
        content: [
          {
            type: 'text',
            text: `Error modifying instance ${instance}: ${error.message}`,
          }
        ],
        isError: true,
      };
    }
  }
}


