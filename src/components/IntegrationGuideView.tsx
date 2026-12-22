import { useState } from 'react';
import { Check, CheckCircle2, CircleDashed, Copy } from 'lucide-react';
import type { IbmStatus } from '../types/speech';

interface IntegrationGuideViewProps {
  status: IbmStatus | null;
}

const ENV_SNIPPET = `IBM_TTS_API_KEY="your-text-to-speech-api-key"
IBM_TTS_URL="https://api.us-south.text-to-speech.watson.cloud.ibm.com/instances/your-instance-id"

IBM_STT_API_KEY="your-speech-to-text-api-key"
IBM_STT_URL="https://api.us-south.speech-to-text.watson.cloud.ibm.com/instances/your-instance-id"`;

const TTS_CURL_SNIPPET = `curl -X POST -u "apikey:$IBM_TTS_API_KEY" \\
  --header "Content-Type: application/json" \\
  --header "Accept: audio/wav" \\
  --data '{"text":"Hello from IBM Watson Text to Speech."}' \\
  --output output.wav \\
  "$IBM_TTS_URL/v1/synthesize?voice=en-US_MichaelV3Voice"`;

const STT_CURL_SNIPPET = `curl -X POST -u "apikey:$IBM_STT_API_KEY" \\
  --header "Content-Type: audio/wav" \\
  --data-binary @output.wav \\
  "$IBM_STT_URL/v1/recognize?model=en-US_BroadbandModel&timestamps=true"`;

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100 transition-colors"
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-emerald-600" />
          Copied
        </>
      ) : (
        <>
          <Copy className="w-3.5 h-3.5" />
          Copy
        </>
      )}
    </button>
  );
}

export function IntegrationGuideView({ status }: IntegrationGuideViewProps) {
  return (
    <div className="max-w-5xl mx-auto w-full px-6 py-8 space-y-6">
      <div className="pb-5 border-b border-slate-200">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
          Integration Guide
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Configure IBM Cloud Watson credentials on the server so API keys never reach the browser.
        </p>
      </div>

      {/* Current server status */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Text to Speech API</h2>
            <p className="text-xs text-slate-500 mt-1 font-mono">POST /api/ibm/tts</p>
          </div>
          {status?.ttsConfigured ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Configured{status.ttsRegion ? ` · ${status.ttsRegion}` : ''}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap">
              <CircleDashed className="w-4 h-4 text-slate-400" />
              Missing keys
            </span>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Speech to Text API</h2>
            <p className="text-xs text-slate-500 mt-1 font-mono">POST /api/ibm/stt</p>
          </div>
          {status?.sttConfigured ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Configured{status.sttRegion ? ` · ${status.sttRegion}` : ''}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap">
              <CircleDashed className="w-4 h-4 text-slate-400" />
              Missing keys
            </span>
          )}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            01. Add Environment Variables
          </h2>
          <CopyButton text={ENV_SNIPPET} />
        </div>
        <p className="text-sm text-slate-600">
          In IBM Cloud, open each Watson service instance under <strong>Resource List → AI / Machine Learning</strong>, copy its <strong>API key</strong> and <strong>URL</strong>, and add them to your server <span className="font-mono">.env</span> file (or hosting platform Secrets).
        </p>
        <pre className="text-xs font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-md p-4 overflow-x-auto leading-relaxed">
          {ENV_SNIPPET}
        </pre>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            02. Text to Speech in Bash (Text → Audio)
          </h2>
          <CopyButton text={TTS_CURL_SNIPPET} />
        </div>
        <p className="text-sm text-slate-600">
          Load your variables with <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">set -a &amp;&amp; source .env &amp;&amp; set +a</span>, then run this command to convert text into <span className="font-mono text-xs">output.wav</span>.
        </p>
        <pre className="text-xs font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-md p-4 overflow-x-auto leading-relaxed">
          {TTS_CURL_SNIPPET}
        </pre>
        <ul className="text-xs text-slate-600 space-y-1.5 pt-1">
          <li><span className="font-mono text-slate-900">-u &quot;apikey:$IBM_TTS_API_KEY&quot;</span> — logs in using IBM&apos;s username (<span className="font-mono">apikey</span>) and your secret key.</li>
          <li><span className="font-mono text-slate-900">Content-Type: application/json</span> — tells IBM you are sending JSON text.</li>
          <li><span className="font-mono text-slate-900">Accept: audio/wav</span> — asks IBM to return spoken WAV audio.</li>
          <li><span className="font-mono text-slate-900">--output output.wav</span> — saves the returned audio bytes to a local file.</li>
        </ul>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            03. Speech to Text in Bash (Audio → Text)
          </h2>
          <CopyButton text={STT_CURL_SNIPPET} />
        </div>
        <p className="text-sm text-slate-600">
          Upload <span className="font-mono text-xs">output.wav</span> back to IBM Watson to transcribe the audio into JSON text with word timings.
        </p>
        <pre className="text-xs font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-md p-4 overflow-x-auto leading-relaxed">
          {STT_CURL_SNIPPET}
        </pre>
        <ul className="text-xs text-slate-600 space-y-1.5 pt-1">
          <li><span className="font-mono text-slate-900">Content-Type: audio/wav</span> — identifies the uploaded file format.</li>
          <li><span className="font-mono text-slate-900">--data-binary @output.wav</span> — sends raw audio bytes directly from disk.</li>
          <li><span className="font-mono text-slate-900">model=en-US_BroadbandModel</span> — selects the English recognition model.</li>
          <li><span className="font-mono text-slate-900">timestamps=true</span> — includes the start and end time of every spoken word.</li>
        </ul>
      </section>
    </div>
  );
}
