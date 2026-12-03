import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createApp } from './app';

const app = createApp();
const PORT = Number(process.env.PORT || 3001);

const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/openai')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Zebatron backend listening on http://localhost:${PORT}`);
});
