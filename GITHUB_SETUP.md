# GitHub Repository Setup

Since the GitHub token doesn't have repository creation permissions, please create the repository manually:

## Steps:

1. Go to https://github.com/new
2. Repository name: `launchnodes-uttt`
3. Description: `Ultimate Tic-Tac-Toe Canton Network Game - Backend and Frontend`
4. Choose Public or Private
5. **DO NOT** initialize with README, .gitignore, or license (we already have these)
6. Click "Create repository"

## After creating the repository, run these commands:

```bash
git remote add origin https://github.com/deepnix1/launchnodes-uttt.git
git branch -M main
git push -u origin main
```

Or if you prefer SSH:
```bash
git remote add origin git@github.com:deepnix1/launchnodes-uttt.git
git branch -M main
git push -u origin main
```

