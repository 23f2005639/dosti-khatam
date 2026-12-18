#!/usr/bin/env bash
# One-time Azure setup: a storage account that serves the website, and permission for this GitHub repo (main branch
# only) to upload to it. No password or key is stored anywhere: GitHub proves who it is at each run (OIDC).
# Needs `az login` and `gh auth login`. Safe to run again.
set -euo pipefail
REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner)
GROUP=rg-dosti-khatam
SITE=${1:-dostikhatam}        # becomes https://SITE.z23.web.core.windows.net, so it must be unique in all of Azure
REGION=southeastasia          # this subscription only allows a few regions, and Static Web Apps is in none of them

az provider register -n Microsoft.ManagedIdentity --wait
az group create -n $GROUP -l $REGION -o none
az storage account create -n "$SITE" -g $GROUP -l $REGION --sku Standard_LRS --kind StorageV2 \
  --https-only true --min-tls-version TLS1_2 --allow-blob-public-access false -o none
az storage blob service-properties update --account-name "$SITE" --static-website --index-document index.html -o none --only-show-errors

# The identity GitHub Actions signs in as. It can write to this one storage account and nothing else.
az identity create -n github-deploy -g $GROUP -l $REGION -o none
az identity federated-credential create -n main --identity-name github-deploy -g $GROUP -o none \
  --issuer https://token.actions.githubusercontent.com --audiences api://AzureADTokenExchange \
  --subject "repo:$REPO:ref:refs/heads/main"
PRINCIPAL=$(az identity show -n github-deploy -g $GROUP --query principalId -o tsv)
az role assignment create --assignee-object-id "$PRINCIPAL" --assignee-principal-type ServicePrincipal -o none \
  --role "Storage Blob Data Contributor" --scope "$(az storage account show -n "$SITE" -g $GROUP --query id -o tsv)"

# Tell the workflow where to go. These are names, not passwords, but they are kept out of the logs anyway.
az identity show -n github-deploy -g $GROUP --query clientId -o tsv | gh secret set AZURE_CLIENT_ID
az account show --query tenantId -o tsv | gh secret set AZURE_TENANT_ID
az account show --query id -o tsv | gh secret set AZURE_SUBSCRIPTION_ID
gh variable set AZURE_SITE --body "$SITE"
echo "Website: $(az storage account show -n "$SITE" -g $GROUP --query primaryEndpoints.web -o tsv)"
