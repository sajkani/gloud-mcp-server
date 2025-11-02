import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { Storage } from '@google-cloud/storage';

export class GCSTool {
  private storage: Storage;

  constructor() {
    this.storage = new Storage();
  }

  getTools(): Tool[] {
    return [
      {
        name: 'list_buckets',
        description: 'Lists all buckets in the project',
        inputSchema: {
          type: 'object',
          properties: {
            project: {
              type: 'string',
              description: 'Project ID (optional, uses default if not provided)',
            },
          },
        },
      },
      {
        name: 'list_objects',
        description: 'Lists objects in a GCS bucket',
        inputSchema: {
          type: 'object',
          properties: {
            bucket: {
              type: 'string',
              description: 'Name of the bucket',
            },
            prefix: {
              type: 'string',
              description: 'Prefix to filter objects (optional)',
            },
            maxResults: {
              type: 'number',
              description: 'Maximum number of results (optional, default 100)',
            },
          },
          required: ['bucket'],
        },
      },
      {
        name: 'read_object_content',
        description: 'Reads the content of a specific object',
        inputSchema: {
          type: 'object',
          properties: {
            bucket: {
              type: 'string',
              description: 'Name of the bucket',
            },
            object: {
              type: 'string',
              description: 'Name of the object',
            },
            encoding: {
              type: 'string',
              description: 'Text encoding (optional, default utf8)',
            },
          },
          required: ['bucket', 'object'],
        },
      },
      {
        name: 'get_object_metadata',
        description: 'Gets metadata for a specific object',
        inputSchema: {
          type: 'object',
          properties: {
            bucket: {
              type: 'string',
              description: 'Name of the bucket',
            },
            object: {
              type: 'string',
              description: 'Name of the object',
            },
          },
          required: ['bucket', 'object'],
        },
      },
    ];
  }

  hasTool(name: string): boolean {
    const toolNames = ['list_buckets', 'list_objects', 'read_object_content', 'get_object_metadata'];
    return toolNames.includes(name);
  }

  async executeTool(name: string, args: any) {
    switch (name) {
      case 'list_buckets':
        return await this.listBuckets(args);
      case 'list_objects':
        return await this.listObjects(args);
      case 'read_object_content':
        return await this.readObjectContent(args);
      case 'get_object_metadata':
        return await this.getObjectMetadata(args);
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  }

  private async listBuckets(args: any) {
    try {
      const [buckets] = await this.storage.getBuckets({
        project: args.project,
      });

      const bucketList = buckets.map(bucket => ({
        name: bucket.name,
        location: bucket.metadata.location,
        storageClass: bucket.metadata.storageClass,
        created: bucket.metadata.timeCreated,
      }));

      return {
        content: [
          {
            type: 'text',
            text: `Found ${bucketList.length} buckets:\n\n${JSON.stringify(bucketList, null, 2)}`,
          },
        ],
      };
    } catch (error: any) {
      throw new Error(`Failed to list buckets: ${error.message}`);
    }
  }

  private async listObjects(args: any) {
    const { bucket, prefix, maxResults = 100 } = args;
    
    try {
      const bucketHandle = this.storage.bucket(bucket);
      const [files] = await bucketHandle.getFiles({
        prefix,
        maxResults,
      });

      const objectList = files.map(file => ({
        name: file.name,
        size: file.metadata.size,
        contentType: file.metadata.contentType,
        updated: file.metadata.updated,
      }));

      return {
        content: [
          {
            type: 'text',
            text: `Found ${objectList.length} objects in bucket '${bucket}':\n\n${JSON.stringify(objectList, null, 2)}`,
          },
        ],
      };
    } catch (error: any) {
      throw new Error(`Failed to list objects: ${error.message}`);
    }
  }

  private async readObjectContent(args: any) {
    const { bucket, object, encoding = 'utf8' } = args;
    
    try {
      const file = this.storage.bucket(bucket).file(object);
      const [contents] = await file.download();
      
      return {
        content: [
          {
            type: 'text',
            text: `Content of ${bucket}/${object}:\n\n${contents.toString(encoding)}`,
          },
        ],
      };
    } catch (error: any) {
      throw new Error(`Failed to read object content: ${error.message}`);
    }
  }

  private async getObjectMetadata(args: any) {
    const { bucket, object } = args;
    
    try {
      const file = this.storage.bucket(bucket).file(object);
      const [metadata] = await file.getMetadata();
      
      return {
        content: [
          {
            type: 'text',
            text: `Metadata for ${bucket}/${object}:\n\n${JSON.stringify(metadata, null, 2)}`,
          },
        ],
      };
    } catch (error: any) {
      throw new Error(`Failed to get object metadata: ${error.message}`);
    }
  }
}
