# MCP Server Investigation - Summary of Findings

**Date:** 2025-01-15  
**Server:** `gcloud-mcp-server-test-235062390175.us-central1.run.app`  
**Investigation:** Why MCP server tool calls are not working

---

## Executive Summary

The GCP MCP server is **reachable and healthy**, but **tool execution endpoints are missing**. The server successfully lists available tools via GET requests, but all POST requests for tool execution return 404 errors because **no POST route handlers are registered**.

---

## What We Discovered

### ✅ **Server Status: HEALTHY**

1. **Server is reachable**
   - TLS connection succeeds
   - Server responds to requests
   - Node.js application running on port 8080

2. **Working Endpoints:**
   - `GET /tools` → Returns list of 11 available tools ✅
   - `GET /health` → Returns `{"status":"ok","service":"gcloud-mcp"}` ✅

3. **Available Tools Confirmed:**
   - `list_gce_instances` ✅ (needed by DevOps agent)
   - `start_gce_instance` ✅ (needed by DevOps agent)
   - `stop_gce_instance` ✅ (needed by DevOps agent)
   - `modify_gce_instance` ✅ (needed by DevOps agent)
   - Plus 7 other GCP tools (buckets, objects, gcloud commands, etc.)

### ❌ **Problem Identified: MISSING POST ROUTES**

1. **All POST requests return 404:**
   - `POST /call` → 404
   - `POST /tools` → 404
   - `POST /tools/{tool_name}` → 404
   - `POST /tools/call` → 404
   - `POST /mcp/call` → 404
   - All other POST endpoint variations → 404

2. **Cloud Run Logs Confirmation:**
   - Logs show repeated 404 errors for all POST attempts
   - No authentication errors (would be 401/403)
   - No server errors (would be 500)
   - **Simply missing POST route handlers**

3. **Container Image Identified:**
   - Image: `us-central1-docker.pkg.dev/ea-dead-code-society/gcloud-mcp/gcloud-mcp-gce:latest`
   - Artifact Registry in same GCP project
   - Source code likely available in project

---

## Root Cause

**The server does not have POST endpoints registered for tool execution.**

### Evidence:
- ✅ GET routes work (tools listing, health checks)
- ❌ POST routes don't exist (all return 404)
- ✅ Server is running without errors
- ❌ Route handlers are simply missing from the codebase

---

## Impact

### Current Situation:
- **DevOps agent cannot execute GCE instance operations**
- Agent can discover tools but cannot call them
- All 4 required tools exist but are inaccessible:
  - `list_gce_instances`
  - `start_gce_instance`
  - `stop_gce_instance`
  - `modify_gce_instance`

### What Works:
- Tool discovery (GET `/tools`)
- Health checks (GET `/health`)
- Server connectivity

### What Doesn't Work:
- Tool execution (all POST requests)
- GCE instance management via MCP server
- Any operations that require calling tools

---

## Next Steps

### 1. **Find Server Source Code** ⚠️ **CRITICAL**
   - **Location:** Check repositories in `ea-dead-code-society` project
   - **Look for:** Repository named `gcloud-mcp` or similar
   - **Check:** Container image build source
   - **Goal:** Review route definitions and POST handler implementation

### 2. **Review Route Definitions**
   - Examine `http-server.js` or equivalent server file
   - Identify what routes are currently registered
   - Check if POST handlers exist but are misconfigured
   - Verify transport mechanism (HTTP POST vs SSE/WebSocket)

### 3. **Implement Missing POST Handlers**
   - If routes are missing, add them:
     - `POST /tools/call` - Standard MCP tool call endpoint
     - `POST /call` - Alternative MCP endpoint
     - Or the appropriate endpoint format for this server
   - Ensure proper error handling and validation
   - Test tool execution

### 4. **Alternative Solutions**
   - If server uses different transport (SSE/WebSocket), update client
   - If POST endpoints require authentication, add auth headers
   - If API versioning required, add version prefix (e.g., `/v1/tools/call`)

### 5. **Testing & Deployment**
   - Test tool execution after fixes
   - Verify all 4 required GCE tools work
   - Update DevOps agent client if endpoint format changes
   - Deploy updated server to Cloud Run

---

## Technical Details

### Tested Endpoint Formats (All Failed):
```bash
# Standard MCP call format
POST /call
Body: {"tool":"list_gce_instances","arguments":{}}

# Direct tool endpoint
POST /tools/list_gce_instances
Body: {}

# Tools collection endpoint
POST /tools
Body: {"name":"list_gce_instances","arguments":{}}

# Tools call endpoint
POST /tools/call
Body: {"tool":"list_gce_instances","arguments":{}}

# MCP protocol endpoint
POST /mcp/call
Body: {"tool":"list_gce_instances","arguments":{}}
```

### Current Client Implementation:
The DevOps agent client (`devops_agent/gcp_mcp_client.py`) tries:
1. `/call` with MCP call format
2. `/tools/{tool_name}` with arguments as body
3. `/mcp/call` with MCP call format

**All attempts fail** because these endpoints don't exist.

---

## Recommendations

### Immediate Actions:
1. ✅ **Locate server source code** (highest priority)
2. ✅ **Review route definitions** to understand what's registered
3. ✅ **Implement POST route handlers** for tool execution
4. ✅ **Test tool calls** with all 4 required GCE tools
5. ✅ **Update client if needed** based on actual endpoint format

### Long-term Considerations:
- Document the API endpoint format
- Add API versioning if needed
- Implement proper authentication if required
- Add monitoring/logging for tool executions
- Create integration tests for tool execution

---

## Questions for Resolution

1. **Where is the server source code located?**
2. **What endpoint format should tool calls use?**
3. **Are POST routes intentionally disabled?**
4. **Does the server use a different transport mechanism?**
5. **Is there existing documentation for the API?**

---

## Conclusion

The MCP server is functioning correctly for tool discovery, but **tool execution is broken due to missing POST route handlers**. The server needs to have POST endpoints implemented and registered to enable tool execution. Once the source code is located and routes are added, the DevOps agent will be able to execute GCE instance management operations.

**Status:** 🔴 **BLOCKED** - Requires server code changes to enable tool execution

