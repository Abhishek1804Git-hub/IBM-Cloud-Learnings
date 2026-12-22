import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_TTS_VOICES = new Set([
  'en-US_MichaelV3Voice',
  'en-US_AllisonV3Voice',
  'en-US_LisaV3Voice',
  'en-US_OliviaV3Voice',
  'en-US_KevinV3Voice',
  'en-US_EmilyV3Voice',
  'en-GB_CharlotteV3Voice',
  'en-GB_JamesV3Voice',
  'en-GB_KateV3Voice',
  'es-ES_EnriqueV3Voice',
  'fr-FR_ReneeV3Voice',
  'de-DE_BirgitV3Voice',
  'ja-JP_EmiV3Voice',
]);

const ALLOWED_TTS_FORMATS: Record<string, string> = {
  'audio/wav': 'audio/wav',
  'audio/mp3': 'audio/mpeg',
  'audio/ogg;codecs=opus': 'audio/ogg',
};

const ALLOWED_STT_MODELS = new Set([
  'en-US_BroadbandModel',
  'en-US_Multimedia',
  'en-US_Telephony',
  'en-GB_BroadbandModel',
  'en-GB_Multimedia',
  'es-ES_BroadbandModel',
  'fr-FR_BroadbandModel',
  'de-DE_BroadbandModel',
  'ja-JP_BroadbandModel',
]);

const ALLOWED_STT_CONTENT_TYPES = new Set([
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mp3',
  'audio/mpeg',
  'audio/ogg',
  'audio/webm',
  'audio/flac',
  'audio/l16',
]);

function validateIbmServiceUrl(rawUrl: string | undefined, expectedService: 'text-to-speech' | 'speech-to-text'): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') return null;

  const host = parsed.hostname.toLowerCase();
  const matchesService = host.includes(expectedService) && host.endsWith('.watson.cloud.ibm.com');
  const matchesLegacy = host.endsWith('.watsonplatform.net') && host.includes(expectedService);
  if (!matchesService && !matchesLegacy) {
    return null;
  }

  // Strip trailing slashes and preserve only origin + base pathname
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
}

function buildBasicAuthHeader(apiKey: string): string {
  const encoded = Buffer.from(`apikey:${apiKey.trim()}`, 'utf8').toString('base64');
  return `Basic ${encoded}`;
}

function normalizeAudioContentType(header: string | undefined): string {
  if (!header) return '';
  return header.split(';')[0].trim().toLowerCase();
}

function getConfigStatus() {
  const ttsKey = Boolean(process.env.IBM_TTS_API_KEY?.trim());
  const ttsUrl = validateIbmServiceUrl(process.env.IBM_TTS_URL, 'text-to-speech');
  const sttKey = Boolean(process.env.IBM_STT_API_KEY?.trim());
  const sttUrl = validateIbmServiceUrl(process.env.IBM_STT_URL, 'speech-to-text');

  return {
    ttsConfigured: ttsKey && Boolean(ttsUrl),
    sttConfigured: sttKey && Boolean(sttUrl),
    ttsUrlValid: Boolean(ttsUrl),
    sttUrlValid: Boolean(sttUrl),
    ttsRegion: ttsUrl ? new URL(ttsUrl).hostname.split('.').find((p) => p.includes('-')) ?? 'custom' : null,
    sttRegion: sttUrl ? new URL(sttUrl).hostname.split('.').find((p) => p.includes('-')) ?? 'custom' : null,
  };
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/ibm/status', (_req: Request, res: Response) => {
    res.json(getConfigStatus());
  });

  app.post('/api/ibm/tts', express.json({ limit: '64kb' }), async (req: Request, res: Response) => {
    const apiKey = process.env.IBM_TTS_API_KEY?.trim();
    const baseUrl = validateIbmServiceUrl(process.env.IBM_TTS_URL, 'text-to-speech');

    if (!apiKey || !baseUrl) {
      res.status(503).json({
        error: 'IBM Text to Speech credentials are not configured on the server.',
        hint: 'Set IBM_TTS_API_KEY and IBM_TTS_URL in your environment secrets and restart the server.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawText = typeof body?.text === 'string' ? body.text.trim() : '';
    const rawVoice = typeof body?.voice === 'string' ? body.voice.trim() : 'en-US_MichaelV3Voice';
    const rawFormat = typeof body?.format === 'string' ? body.format.trim() : 'audio/wav';

    if (!rawText) {
      res.status(400).json({ error: 'Text is required for synthesis.' });
      return;
    }
    if (rawText.length > 5000) {
      res.status(400).json({ error: 'Text exceeds the 5,000 character limit.' });
      return;
    }
    if (!ALLOWED_TTS_VOICES.has(rawVoice)) {
      res.status(400).json({ error: 'Unsupported IBM Watson voice selected.' });
      return;
    }
    if (!Object.prototype.hasOwnProperty.call(ALLOWED_TTS_FORMATS, rawFormat)) {
      res.status(400).json({ error: 'Unsupported audio format requested.' });
      return;
    }

    const endpoint = `${baseUrl}/v1/synthesize?voice=${encodeURIComponent(rawVoice)}`;
    try {
      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: buildBasicAuthHeader(apiKey),
          'Content-Type': 'application/json',
          Accept: rawFormat,
        },
        body: JSON.stringify({ text: rawText }),
        signal: AbortSignal.timeout(25000),
      });

      if (!upstream.ok) {
        const detail = await upstream.text().catch(() => '');
        res.status(upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502).json({
          error: `IBM Text to Speech returned HTTP ${upstream.status}.`,
          detail: detail.slice(0, 300),
        });
        return;
      }

      const audioBuffer = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', ALLOWED_TTS_FORMATS[rawFormat]);
      res.setHeader('Content-Length', String(audioBuffer.byteLength));
      res.setHeader('Cache-Control', 'no-store');
      res.send(audioBuffer);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Network error';
      res.status(502).json({ error: `Failed to reach IBM Text to Speech: ${message}` });
    }
  });

  app.post(
    '/api/ibm/stt',
    express.raw({
      type: ['audio/*', 'application/octet-stream'],
      limit: '10mb',
    }),
    async (req: Request, res: Response) => {
      const apiKey = process.env.IBM_STT_API_KEY?.trim();
      const baseUrl = validateIbmServiceUrl(process.env.IBM_STT_URL, 'speech-to-text');

      if (!apiKey || !baseUrl) {
        res.status(503).json({
          error: 'IBM Speech to Text credentials are not configured on the server.',
          hint: 'Set IBM_STT_API_KEY and IBM_STT_URL in your environment secrets and restart the server.',
        });
        return;
      }

      const audioData = req.body;
      if (!Buffer.isBuffer(audioData) || audioData.byteLength === 0) {
        res.status(400).json({ error: 'Audio payload is empty.' });
        return;
      }

      const baseContentType = normalizeAudioContentType(req.header('content-type'));
      if (!ALLOWED_STT_CONTENT_TYPES.has(baseContentType)) {
        res.status(415).json({
          error: `Unsupported audio MIME type: ${baseContentType || 'unknown'}.`,
        });
        return;
      }

      const rawModel = typeof req.query.model === 'string' ? req.query.model.trim() : 'en-US_BroadbandModel';
      if (!ALLOWED_STT_MODELS.has(rawModel)) {
        res.status(400).json({ error: 'Unsupported IBM Watson recognition model.' });
        return;
      }

      const timestamps = req.query.timestamps === 'true';
      const smartFormatting = req.query.smartFormatting === 'true';

      const params = new URLSearchParams({
        model: rawModel,
        timestamps: String(timestamps),
        smart_formatting: String(smartFormatting),
      });

      const endpoint = `${baseUrl}/v1/recognize?${params.toString()}`;
      try {
        const upstream = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: buildBasicAuthHeader(apiKey),
            'Content-Type': baseContentType === 'audio/x-wav' ? 'audio/wav' : baseContentType,
            Accept: 'application/json',
          },
          body: new Uint8Array(audioData),
          signal: AbortSignal.timeout(30000),
        });

        const rawResponse = await upstream.text();
        if (!upstream.ok) {
          res.status(upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502).json({
            error: `IBM Speech to Text returned HTTP ${upstream.status}.`,
            detail: rawResponse.slice(0, 300),
          });
          return;
        }

        const parsed = JSON.parse(rawResponse) as {
          results?: Array<{
            alternatives?: Array<{
              transcript?: string;
              confidence?: number;
              timestamps?: Array<[string, number, number]>;
            }>;
          }>;
        };

        const results = Array.isArray(parsed.results) ? parsed.results : [];
        const transcriptParts: string[] = [];
        const words: Array<{ word: string; start: number; end: number }> = [];
        const confidences: number[] = [];

        for (const item of results) {
          const alt = item.alternatives?.[0];
          if (!alt) continue;
          if (typeof alt.transcript === 'string' && alt.transcript.trim()) {
            transcriptParts.push(alt.transcript.trim());
          }
          if (typeof alt.confidence === 'number') {
            confidences.push(alt.confidence);
          }
          if (Array.isArray(alt.timestamps)) {
            for (const entry of alt.timestamps) {
              if (Array.isArray(entry) && entry.length >= 3) {
                words.push({
                  word: String(entry[0]),
                  start: Number(entry[1]),
                  end: Number(entry[2]),
                });
              }
            }
          }
        }

        const averageConfidence =
          confidences.length > 0
            ? confidences.reduce((sum, n) => sum + n, 0) / confidences.length
            : null;

        res.json({
          transcript: transcriptParts.join(' '),
          confidence: averageConfidence,
          model: rawModel,
          timestamps: words,
          raw: parsed,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Network error';
        res.status(502).json({ error: `Failed to reach IBM Speech to Text: ${message}` });
      }
    }
  );

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Watson Speech Lab server running on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
