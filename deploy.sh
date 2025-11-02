#!/bin/bash

# Google Cloud MCP Server - Cloud Run Deployment Script
# This script builds and deploys the MCP server to Cloud Run

set -e

# Configuration
PROJECT_ID=${GOOGLE_CLOUD_PROJECT:-$(gcloud config get-value project)}
SERVICE_NAME=${SERVICE_NAME:-"gcloud-mcp-server"}
REGION=${REGION:-us-central1}
IMAGE_NAME="gcr.io/${PROJECT_ID}/${SERVICE_NAME}"

echo "🚀 Deploying Google Cloud MCP Server to Cloud Run"
echo "Project: ${PROJECT_ID}"
echo "Service: ${SERVICE_NAME}"
echo "Region: ${REGION}"
echo "Image: ${IMAGE_NAME}"

# Check if gcloud is installed
if ! command -v gcloud &> /dev/null; then
    echo "❌ Error: gcloud CLI is not installed"
    exit 1
fi

# Check if logged in
if ! gcloud auth list --filter=status:ACTIVE --format="value(account)" | grep -q .; then
    echo "❌ Error: Not authenticated with gcloud"
    echo "Please run: gcloud auth login"
    exit 1
fi

# Set project (only if different)
CURRENT_PROJECT=$(gcloud config get-value project 2>/dev/null || echo "")
if [ "${CURRENT_PROJECT}" != "${PROJECT_ID}" ]; then
  echo "📋 Setting project to ${PROJECT_ID}..."
  gcloud config set project ${PROJECT_ID} || echo "⚠️  Warning: Could not set project (may need auth refresh)"
else
  echo "📋 Project already set to ${PROJECT_ID}"
fi

# Enable required APIs (non-blocking - continue if already enabled or permission denied)
echo "🔌 Checking/enabling required APIs..."
gcloud services enable cloudbuild.googleapis.com 2>/dev/null || echo "   cloudbuild.googleapis.com (may already be enabled)"
gcloud services enable run.googleapis.com 2>/dev/null || echo "   run.googleapis.com (may already be enabled)"
gcloud services enable containerregistry.googleapis.com 2>/dev/null || echo "   containerregistry.googleapis.com (may already be enabled)"
gcloud services enable storage-component.googleapis.com 2>/dev/null || echo "   storage-component.googleapis.com (may already be enabled)"

# Grant Cloud Build service account necessary permissions
echo "🔐 Granting permissions to Cloud Build service account..."
CLOUDBUILD_SA="${PROJECT_ID}@cloudbuild.gserviceaccount.com"
PROJECT_NUMBER=$(gcloud projects describe ${PROJECT_ID} --format='value(projectNumber)' 2>/dev/null || echo "")
if [ -z "$PROJECT_NUMBER" ]; then
  echo "   ⚠️  Could not retrieve project number - skipping permission grants (may already be configured)"
  COMPUTE_SA=""
else
  COMPUTE_SA="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"

    # Grant Storage Object Viewer to Cloud Build service account
  echo "   Granting storage.objects.get to Cloud Build SA..."
  gcloud projects add-iam-policy-binding ${PROJECT_ID} \
    --member="serviceAccount:${CLOUDBUILD_SA}" \
    --role="roles/storage.objectViewer" \
    --condition=None \
    2>/dev/null || echo "   (Permissions may already be granted)"

  # Grant Storage Object Creator to Cloud Build service account
  echo "   Granting storage.objects.create to Cloud Build SA..."
  gcloud projects add-iam-policy-binding ${PROJECT_ID} \
    --member="serviceAccount:${CLOUDBUILD_SA}" \
    --role="roles/storage.objectCreator" \
    --condition=None \
    2>/dev/null || echo "   (Permissions may already be granted)"

  # Grant Storage Admin to Cloud Build service account (for full access)
  echo "   Granting storage admin to Cloud Build SA..."
  gcloud projects add-iam-policy-binding ${PROJECT_ID} \
    --member="serviceAccount:${CLOUDBUILD_SA}" \
    --role="roles/storage.admin" \
    --condition=None \
    2>/dev/null || echo "   (Permissions may already be granted)"

  # Grant Service Account User to Cloud Build SA
  echo "   Granting service account user to Cloud Build SA..."
  gcloud projects add-iam-policy-binding ${PROJECT_ID} \
    --member="serviceAccount:${CLOUDBUILD_SA}" \
    --role="roles/iam.serviceAccountUser" \
    --condition=None \
    2>/dev/null || echo "   (Permissions may already be granted)"

  # Also grant permissions to compute service account (needed for source uploads)
  if [ -n "$COMPUTE_SA" ]; then
    echo "   Granting storage permissions to Compute SA..."
    gcloud projects add-iam-policy-binding ${PROJECT_ID} \
      --member="serviceAccount:${COMPUTE_SA}" \
      --role="roles/storage.objectViewer" \
      --condition=None \
      2>/dev/null || echo "   (Permissions may already be granted)"

    gcloud projects add-iam-policy-binding ${PROJECT_ID} \
      --member="serviceAccount:${COMPUTE_SA}" \
      --role="roles/storage.objectCreator" \
      --condition=None \
      2>/dev/null || echo "   (Permissions may already be granted)"
  fi
fi

# Build and deploy using Cloud Build
echo "🔨 Building and deploying to Cloud Run..."
gcloud run deploy ${SERVICE_NAME} \
  --source . \
  --region ${REGION} \
  --platform managed \
  --allow-unauthenticated \
  --timeout 300 \
  --memory 2Gi \
  --cpu 2 \
  --min-instances 2 \
  --max-instances 30 \
  --concurrency 60

# Get service URL
SERVICE_URL=$(gcloud run services describe ${SERVICE_NAME} \
  --region ${REGION} \
  --format 'value(status.url)')

echo ""
echo "✅ Deployment complete!"
echo "🌐 Service URL: ${SERVICE_URL}"
echo "🏥 Health check: ${SERVICE_URL}/health"
echo "🛠️  Tools list: ${SERVICE_URL}/tools"
echo ""
echo "💡 To test the deployment:"
echo "   curl ${SERVICE_URL}/health"
echo "   curl ${SERVICE_URL}/tools"
