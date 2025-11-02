const express = require('express');
const app = express();
const PORT = process.env.PORT || 8080;

app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'gcloud-mcp-minimal' });
});

// List tools endpoint
app.get('/tools', (req, res) => {
  res.json({
    tools: [
      {
        name: 'run_gcloud_command',
        description: 'Execute a gcloud command',
        inputSchema: {
          type: 'object',
          properties: {
            command: { type: 'string', description: 'The gcloud command to run' },
            project: { type: 'string', description: 'Optional project ID' }
          },
          required: ['command']
        }
      }
    ]
  });
});

// Execute tool endpoint
app.post('/tools/:toolName/execute', (req, res) => {
  const { toolName } = req.params;
  const args = req.body;

  if (toolName === 'run_gcloud_command') {
    const { command, project } = args;
    res.json({
      success: true,
      content: [
        {
          type: 'text',
          text: `Command: gcloud ${command}${project ? ` --project=${project}` : ''}\n\nOutput: This is a mock response. The actual gcloud command would be executed here.`
        }
      ]
    });
  } else {
    res.status(404).json({ error: `Unknown tool: ${toolName}` });
  }
});

app.listen(PORT, () => {
  console.log(`Minimal MCP Server running on port ${PORT}`);
});


