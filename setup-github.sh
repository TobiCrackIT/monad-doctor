#!/bin/bash

# ContractDoctor GitHub Repository Setup Script
# This script helps you push ContractDoctor to GitHub

echo "🔍 ContractDoctor GitHub Setup"
echo "==============================="
echo ""

# Check if git is installed
if ! command -v git &> /dev/null; then
    echo "❌ Git is not installed. Please install git first."
    exit 1
fi

# Check if gh CLI is installed
if ! command -v gh &> /dev/null; then
    echo "⚠️  GitHub CLI (gh) is not installed."
    echo "   Install it from: https://cli.github.com/"
    echo "   Or create the repo manually on GitHub and add remote."
    echo ""
fi

# Check current git status
echo "📁 Current directory: $(pwd)"
echo ""

# List existing remotes
echo "🔗 Current remotes:"
git remote -v
echo ""

# Ask for repository name
read -p "📦 Enter GitHub repository name (default: contract-doctor): " REPO_NAME
REPO_NAME=${REPO_NAME:-contract-doctor}

read -p "👤 Enter your GitHub username: " GITHUB_USER

if [ -z "$GITHUB_USER" ]; then
    echo "❌ GitHub username is required"
    exit 1
fi

REPO_URL="https://github.com/$GITHUB_USER/$REPO_NAME.git"

echo ""
echo "Repository will be created at: $REPO_URL"
echo ""

# Check if authenticated with gh
if command -v gh &> /dev/null; then
    if ! gh auth status &> /dev/null; then
        echo "🔑 You need to authenticate with GitHub CLI"
        echo "   Run: gh auth login"
        echo ""
        read -p "Press Enter after you've authenticated..."
    fi
    
    # Create repo using gh
    echo "📤 Creating GitHub repository..."
    gh repo create "$REPO_NAME" --public --source=. --remote=origin --push
    
    if [ $? -eq 0 ]; then
        echo ""
        echo "✅ Repository created and code pushed successfully!"
        echo "   URL: $REPO_URL"
    else
        echo "❌ Failed to create repository automatically"
        setup_manual
    fi
else
    setup_manual
fi

setup_manual() {
    echo ""
    echo "📋 Manual Setup Instructions:"
    echo "=============================="
    echo ""
    echo "1. Create a new repository on GitHub:"
    echo "   https://github.com/new"
    echo ""
    echo "2. Name it: $REPO_NAME"
    echo ""
    echo "3. Run these commands:"
    echo ""
    echo "   git remote add origin $REPO_URL"
    echo "   git branch -M main"
    echo "   git push -u origin main"
    echo ""
    echo "4. Or using HTTPS with token:"
    echo "   git remote add origin https://<TOKEN>@github.com/$GITHUB_USER/$REPO_NAME.git"
    echo "   git push -u origin main"
}

echo ""
echo "🎉 Setup complete!"