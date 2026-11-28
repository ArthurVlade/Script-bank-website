# ScriptHouse — Documentary Script Bank & Editorial Studio

Zero-config Vercel-ready React + Vite studio for managing multi-script `.docx` banks, non-destructive script style switching, teleprompter reading, and automatic IndexedDB snapshot backups.

## Deploy to Vercel

1. Push the `script-bank-studio` folder to a GitHub/GitLab/Bitbucket repository (or run `npx vercel` inside `script-bank-studio`).
2. Vercel automatically detects **Vite** via `vercel.json`, installs the 6 clean dependencies, runs `npm run build`, and deploys `dist/`.
3. No backend server, environment variables, or serverless upload size limits are required — `.docx` parsing, multi-script splitting, styled `.docx` export, and automatic versioned backups run directly in the browser using `fflate` and IndexedDB.

## Local Development

```bash
npm install
npm run dev
```

## Production Preview

```bash
npm run build
npm run preview
```
