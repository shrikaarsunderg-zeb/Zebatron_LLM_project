export interface DocNavItem {
  id: string;
  label: string;
}

export interface DocNavSection {
  heading: string;
  items: DocNavItem[];
}

export const DOCS_NAV_SECTIONS: DocNavSection[] = [
  {
    heading: 'GETTING STARTED',
    items: [
      { id: 'overview', label: 'Overview' },
      { id: 'quickstart', label: 'Quickstart' },
      { id: 'models', label: 'Models' },
      { id: 'openai-compatibility', label: 'OpenAI Compatibility' },
      { id: 'rate-limits', label: 'Rate Limits' },
      { id: 'templates', label: 'Templates' },
      { id: 'api-reference', label: 'API Reference' },
    ],
  },
  {
    heading: 'CORE FEATURES',
    items: [
      { id: 'text-generation', label: 'Text Generation' },
      { id: 'speech-to-text', label: 'Speech to Text' },
      { id: 'text-to-speech', label: 'Text to Speech' },
      { id: 'ocr-image-recognition', label: 'OCR and Image Recognition' },
      { id: 'reasoning', label: 'Reasoning' },
      { id: 'content-moderation', label: 'Content Moderation' },
      { id: 'structured-outputs', label: 'Structured Outputs' },
      { id: 'prompt-caching', label: 'Prompt Caching' },
    ],
  },
  {
    heading: 'TOOLS & INTEGRATIONS',
    items: [
      { id: 'tool-use', label: 'Tool Use' },
      { id: 'integrations-catalog', label: 'Integrations Catalog' },
      { id: 'coding-with-zebatron', label: 'Coding with Zebatron' },
    ],
  },
  {
    heading: 'GUIDES',
    items: [
      { id: 'prompting-guide', label: 'Prompting Guide' },
      { id: 'assistant-message-prefilling', label: 'Assistant Message Prefilling' },
    ],
  },
];

export const API_REF_NAV_SECTIONS: DocNavSection[] = [
  {
    heading: 'ENDPOINTS',
    items: [
      { id: 'responses', label: 'POST /responses' },
      { id: 'chat-completions', label: 'POST /chat/completions' },
      { id: 'audio-transcriptions', label: 'POST /audio/transcriptions' },
      { id: 'audio-speech', label: 'POST /audio/speech' },
      { id: 'models-list', label: 'GET /models' },
      { id: 'batches', label: 'POST /batches' },
    ],
  },
  {
    heading: 'AUTHENTICATION',
    items: [
      { id: 'bearer-auth', label: 'Bearer Token Auth' },
      { id: 'errors', label: 'Error Codes' },
      { id: 'headers', label: 'Rate Limit Headers' },
    ],
  },
];

export const DOCS_CODE_SAMPLES: Record<string, { label: string; code: string }> = {
  Python: {
    label: 'Python',
    code: `from openai import OpenAI
import os
client = OpenAI(
    api_key=os.environ.get("ZEBATRON_API_KEY"),
    base_url="https://api.zebatron.dev/openai/v1",
)

response = client.responses.create(
    input="Explain the importance of fast language models",
    model="openai/gpt-oss-20b",
)
print(response.output_text)`,
  },
  JavaScript: {
    label: 'JavaScript',
    code: `import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.ZEBATRON_API_KEY,
  baseURL: "https://api.zebatron.dev/openai/v1",
});

const response = await client.responses.create({
  input: "Explain the importance of fast language models",
  model: "openai/gpt-oss-20b",
});
console.log(response.output_text);`,
  },
  cURL: {
    label: 'cURL',
    code: `curl https://api.zebatron.dev/openai/v1/responses \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $ZEBATRON_API_KEY" \\
  -d '{
    "model": "openai/gpt-oss-20b",
    "input": "Explain the importance of fast language models"
  }'`,
  },
};

export interface PlaygroundModel {
  id: string;
  label: string;
  contextWindow: string;
  speedTps: number;
}

export const PLAYGROUND_MODELS: PlaygroundModel[] = [
  { id: 'openai/gpt-oss-120b', label: 'openai/gpt-oss-120b', contextWindow: '128K', speedTps: 481 },
  { id: 'openai/gpt-oss-20b', label: 'openai/gpt-oss-20b', contextWindow: '128K', speedTps: 740 },
  { id: 'qwen/qwen-3.8-27b', label: 'qwen/qwen-3.8-27b', contextWindow: '64K', speedTps: 520 },
  { id: 'meta-llama/llama-3.3-70b-versatile', label: 'meta-llama/llama-3.3-70b-versatile', contextWindow: '128K', speedTps: 395 },
  { id: 'llama-guard-4-12b', label: 'llama-guard-4-12b', contextWindow: '32K', speedTps: 910 },
];

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  reasoning?: string;
}

export interface SpeedInsightsData {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  inputSeconds: number;
  outputSeconds: number;
  totalSeconds: number;
  inputTps: number;
  outputTps: number;
  totalTps: number;
  roundTripSeconds: number;
  latencyMs: number;
  model: string;
}

export const INITIAL_SPEED_INSIGHTS: SpeedInsightsData = {
  inputTokens: 6825,
  outputTokens: 5287,
  totalTokens: 12112,
  inputSeconds: 0.32,
  outputSeconds: 10.99,
  totalSeconds: 11.31,
  inputTps: 21321,
  outputTps: 481,
  totalTps: 1071,
  roundTripSeconds: 11.72,
  latencyMs: 11308,
  model: 'openai/gpt-oss-120b',
};

export const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-1',
    role: 'user',
    content: 'Build a lightweight interactive quiz and contact form snippet with validation.',
  },
  {
    id: 'msg-2',
    role: 'assistant',
    reasoning:
      'The user wants a concise interactive quiz score display and contact form validation snippet. I should provide clean vanilla JS with accessible feedback messages and a brief usage note.',
    content: `Here is a self-contained HTML and JavaScript snippet for the quiz scoring and contact form validation:

\`\`\`html
<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Zebatron Starter Form</title>
</head>
<body>
  <div id="finalScore"></div>
  <form id="contactForm">
    <input id="name" placeholder="Name" />
    <input id="email" placeholder="Email" />
    <textarea id="msg" placeholder="Message"></textarea>
    <button type="submit">Send</button>
    <p id="formMsg"></p>
  </form>
  <script>
    const quizData = [1, 2, 3];
    const score = 3;
    const msg = \`You scored \${score} / \${quizData.length}\`;
    document.getElementById('finalScore').textContent = msg;

    /* ========================================
       CONTACT FORM VALIDATION
       ======================================== */
    const form = document.getElementById('contactForm');
    const formMsg = document.getElementById('formMsg');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('name').value.trim();
      const email = document.getElementById('email').value.trim();
      const body = document.getElementById('msg').value.trim();
      if (!name || !email || !body) {
        formMsg.textContent = 'All fields required!';
        formMsg.style.color = '#D62828';
        return;
      }
      const emailRe = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
      if (!emailRe.test(email)) {
        formMsg.textContent = 'Enter a valid email.';
        formMsg.style.color = '#D62828';
        return;
      }
      formMsg.textContent = 'Message sent! (demo)';
      formMsg.style.color = 'lightgreen';
      form.reset();
    });
  </script>
</body>
</html>
\`\`\`

| Component | Behavior |
| --- | --- |
| Quiz Summary | Renders \`You scored 3 / 3\` dynamically into \`#finalScore\` |
| Contact Validation | Checks non-empty fields and validates email format before resetting |`,
  },
];

export interface MetricPoint {
  time: string;
  code200: number;
  code413: number;
  code429: number;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export const METRICS_BY_RANGE: Record<string, MetricPoint[]> = {
  'Last 30 minutes': [
    { time: '11:00am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:02am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:04am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:06am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:07am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:09am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:11am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:13am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:15am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:17am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:19am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:21am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:22am', code200: 1, code413: 0, code429: 0, requests: 1, inputTokens: 1950, outputTokens: 210, totalTokens: 2160 },
    { time: '11:23am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:24am', code200: 1, code413: 0, code429: 0, requests: 2, inputTokens: 2100, outputTokens: 1850, totalTokens: 3950 },
    { time: '11:25am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:26am', code200: 1, code413: 1, code429: 2, requests: 6, inputTokens: 8400, outputTokens: 3900, totalTokens: 12300 },
    { time: '11:27am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:28am', code200: 1, code413: 0, code429: 0, requests: 4, inputTokens: 6825, outputTokens: 5287, totalTokens: 12112 },
    { time: '11:29am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:30am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
  ],
  'Last 1 hour': [
    { time: '10:30am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '10:40am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '10:50am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:00am', code200: 1, code413: 0, code429: 0, requests: 2, inputTokens: 1400, outputTokens: 800, totalTokens: 2200 },
    { time: '11:10am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '11:20am', code200: 1, code413: 0, code429: 0, requests: 3, inputTokens: 3100, outputTokens: 1700, totalTokens: 4800 },
    { time: '11:25am', code200: 2, code413: 1, code429: 1, requests: 7, inputTokens: 7200, outputTokens: 4300, totalTokens: 11500 },
    { time: '11:30am', code200: 1, code413: 0, code429: 0, requests: 2, inputTokens: 2400, outputTokens: 1200, totalTokens: 3600 },
  ],
  'Last 24 hours': [
    { time: '12:00pm', code200: 2, code413: 0, code429: 0, requests: 5, inputTokens: 2800, outputTokens: 1400, totalTokens: 4200 },
    { time: '4:00pm', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '8:00pm', code200: 4, code413: 0, code429: 1, requests: 11, inputTokens: 5400, outputTokens: 3100, totalTokens: 8500 },
    { time: '12:00am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '4:00am', code200: 0, code413: 0, code429: 0, requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    { time: '8:00am', code200: 3, code413: 0, code429: 0, requests: 8, inputTokens: 4200, outputTokens: 2600, totalTokens: 6800 },
    { time: '11:30am', code200: 5, code413: 1, code429: 2, requests: 14, inputTokens: 8400, outputTokens: 5287, totalTokens: 13687 },
  ],
};

export const HOME_SPARKLINE_DATA = [
  { date: 'Nov 4', tokens: 0 },
  { date: 'Nov 8', tokens: 0 },
  { date: 'Nov 12', tokens: 0 },
  { date: 'Nov 16', tokens: 0 },
  { date: 'Nov 20', tokens: 0 },
  { date: 'Nov 24', tokens: 0 },
  { date: 'Nov 28', tokens: 0 },
  { date: 'Dec 1', tokens: 2400 },
  { date: 'Dec 2', tokens: 12100 },
  { date: 'Dec 3', tokens: 36100 },
];

export interface ModelEntry {
  name: string;
  letter: string;
  badgeColor: string;
}

export interface ModelCategory {
  title: string;
  column: 1 | 2 | 3;
  models: ModelEntry[];
}

export const HOME_MODEL_CATEGORIES: ModelCategory[] = [
  {
    title: 'REASONING',
    column: 1,
    models: [
      { name: 'GPT OSS 120B', letter: 'G', badgeColor: '#E5E7EB' },
      { name: 'GPT OSS 20B', letter: 'G', badgeColor: '#E5E7EB' },
      { name: 'Qwen 3.8 27B', letter: 'Q', badgeColor: '#6366F1' },
    ],
  },
  {
    title: 'FUNCTION CALLING / TOOL USE',
    column: 1,
    models: [
      { name: 'GPT OSS 120B', letter: 'G', badgeColor: '#E5E7EB' },
      { name: 'GPT OSS 20B', letter: 'G', badgeColor: '#E5E7EB' },
      { name: 'Qwen 3.8 27B', letter: 'Q', badgeColor: '#6366F1' },
    ],
  },
  {
    title: 'TEXT TO SPEECH',
    column: 2,
    models: [
      { name: 'Orpheus English', letter: 'O', badgeColor: '#D4D4D8' },
      { name: 'Orpheus Arabic Saudi', letter: 'O', badgeColor: '#D4D4D8' },
    ],
  },
  {
    title: 'SPEECH TO TEXT',
    column: 2,
    models: [
      { name: 'Whisper Large v3', letter: 'W', badgeColor: '#E5E7EB' },
      { name: 'Whisper Large v3 Turbo', letter: 'W', badgeColor: '#E5E7EB' },
    ],
  },
  {
    title: 'TEXT TO TEXT',
    column: 2,
    models: [
      { name: 'Llama 3.3 70B', letter: 'L', badgeColor: '#3B82F6' },
      { name: 'GPT OSS 120B', letter: 'G', badgeColor: '#E5E7EB' },
    ],
  },
  {
    title: 'VISION',
    column: 3,
    models: [
      { name: 'Qwen 3.8 27B', letter: 'Q', badgeColor: '#6366F1' },
    ],
  },
  {
    title: 'MULTILINGUAL',
    column: 3,
    models: [
      { name: 'GPT OSS 120B', letter: 'G', badgeColor: '#E5E7EB' },
      { name: 'GPT OSS 20B', letter: 'G', badgeColor: '#E5E7EB' },
      { name: 'Whisper Large v3', letter: 'W', badgeColor: '#E5E7EB' },
    ],
  },
  {
    title: 'SAFETY / CONTENT MODERATION',
    column: 3,
    models: [
      { name: 'Llama Guard 4 12B', letter: 'L', badgeColor: '#3B82F6' },
      { name: 'Safeguard 20B', letter: 'S', badgeColor: '#EF4444' },
    ],
  },
];

export interface ApiKeyItem {
  id: string;
  name: string;
  secretPreview: string;
  created: string;
  lastUsed: string;
  status: 'Active' | 'Revoked';
}

export const INITIAL_API_KEYS: ApiKeyItem[] = [
  {
    id: 'key-1',
    name: 'default-dev-key',
    secretPreview: 'zb_live_9f8a...4e21',
    created: 'Nov 4, 2026',
    lastUsed: '3 minutes ago',
    status: 'Active',
  },
  {
    id: 'key-2',
    name: 'playground-staging',
    secretPreview: 'zb_live_3c12...8b04',
    created: 'Nov 19, 2026',
    lastUsed: '2 hours ago',
    status: 'Active',
  },
  {
    id: 'key-3',
    name: 'ci-eval-runner',
    secretPreview: 'zb_live_7d50...1a99',
    created: 'Oct 28, 2026',
    lastUsed: '5 days ago',
    status: 'Active',
  },
];

export const MOCK_LOGS = [
  { id: 'req_01JEB8A', timestamp: '11:28:14', model: 'openai/gpt-oss-120b', status: 200, latency: '11,308 ms', tokens: '12,112' },
  { id: 'req_01JEB7Z', timestamp: '11:26:42', model: 'openai/gpt-oss-120b', status: 429, latency: '14 ms', tokens: '0' },
  { id: 'req_01JEB7Y', timestamp: '11:26:19', model: 'openai/gpt-oss-120b', status: 413, latency: '28 ms', tokens: '0' },
  { id: 'req_01JEB7X', timestamp: '11:24:05', model: 'openai/gpt-oss-120b', status: 200, latency: '3,410 ms', tokens: '3,950' },
  { id: 'req_01JEB7W', timestamp: '11:22:31', model: 'openai/gpt-oss-20b', status: 200, latency: '842 ms', tokens: '2,160' },
];
