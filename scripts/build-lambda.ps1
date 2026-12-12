<#
.SYNOPSIS
Builds a clean Linux arm64 Lambda deployment package for CloudTwin backend (no tests, venv, or .db files).
#>
$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$BackendDir = Join-Path $Root "backend"
$BuildDir = Join-Path $BackendDir "dist\lambda_build"
$DistZip = Join-Path $BackendDir "dist\lambda-package.zip"

if (Test-Path $BuildDir) { Remove-Item -Recurse -Force $BuildDir }
if (Test-Path $DistZip) { Remove-Item -Force $DistZip }
New-Item -ItemType Directory -Force -Path $BuildDir | Out-Null

# Install Linux arm64 wheels for AWS Lambda Python 3.12 (excluding local sqlite/dev-only packages if unneeded)
python -m pip install `
  --platform manylinux2014_aarch64 `
  --implementation cp `
  --python-version 3.12 `
  --only-binary=:all: `
  --target $BuildDir `
  -r (Join-Path $BackendDir "requirements.txt")

Copy-Item -Recurse -Force (Join-Path $BackendDir "app") (Join-Path $BuildDir "app")
Get-ChildItem -Path $BuildDir -Recurse -Include "__pycache__","*.pyc","*.pyo" | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue

Compress-Archive -Path (Join-Path $BuildDir "*") -DestinationPath $DistZip -CompressionLevel Optimal
Write-Host "Built Lambda package: $DistZip ($((Get-Item $DistZip).Length / 1MB) MB)"
