import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { consoleApi } from './routes/consoleApi';
import { openaiGateway } from './routes/openaiGateway';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '5mb' }));

  app.use('/openai/v1', openaiGateway);
  app.use('/api', consoleApi);

  return app;
}
