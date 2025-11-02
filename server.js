const express = require('express');
const { exec } = require('child_process');
const { promisify } = require('util');

const execAsync = promisify(exec);
const app = express();
const PORT = process.env.PORT || 8080;

app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'gcloud-mcp' });
});

// List tools
app.get('/tools', (req, res) => {
  res.json({
    tools: [
      {
        name: 'run_gcloud_command',
        description: 'Executes a gcloud command',
        inputSchema: {
          type: 'object',
          properties: {
            command: { type: 'string', description: 'The gcloud command to execute' },
            project: { type: 'string', description: 'Optional project ID' }
          },
          required: ['command']
        }
      }
    ]
  });
});

// Execute gcloud command
app.post('/tools/run_gcloud_command/execute', async (req, res) => {
  try {
    const { command, project } = req.body;
    
    if (!command) {
      return res.status(400).json({ error: 'Command is required' });
    }

    let gcloudCommand = `gcloud ${command}`;
    if (project) {
      gcloudCommand = `gcloud --project=${project} ${command}`;
    }

    const { stdout, stderr } = await execAsync(gcloudCommand, {
      timeout: 30000,
      maxBuffer: 1024 * 1024 * 10
    });

    res.json({
      success: true,
      content: [{
        type: 'text',
        text: `Command: ${gcloudCommand}\n\nOutput:\n${stdout}${stderr ? `\n\nErrors:\n${stderr}` : ''}`
      }]
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`Google Cloud MCP Server running on port ${PORT}`);
});


