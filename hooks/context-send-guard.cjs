const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');
const { pipeline } = require('node:stream');
const { createZstdDecompress } = require('node:zlib');

const threshold = 50;
const confirmation = '【确认发送一次】';
const codexHome = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');

function findTranscript({ transcript_path: transcript, session_id: session }) {
  if (transcript && fs.existsSync(transcript)) return transcript;
  if (transcript && fs.existsSync(transcript + '.zst')) return transcript + '.zst';
  if (!/^(?:thr_)?[a-f0-9-]{36}$/i.test(session ?? '')) return null;

  const id = session.replace(/^thr_/, '');
  for (const folder of ['sessions', 'archived_sessions']) {
    const root = path.join(codexHome, folder);
    if (!fs.existsSync(root)) continue;
    const relative = fs.readdirSync(root, { recursive: true }).find(name =>
      name.endsWith(`-${id}.jsonl`) || name.endsWith(`-${id}.jsonl.zst`));
    if (relative) return path.join(root, relative);
  }
  return null;
}

async function latestUsage(file) {
  const raw = fs.createReadStream(file);
  let input = raw;
  if (file.endsWith('.zst')) {
    input = createZstdDecompress();
    pipeline(raw, input, error => {
      if (error) input.destroy(error);
    });
  }

  let usage = null;
  const lines = readline.createInterface({ input, crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line.includes('"token_count"')) continue;
    let record;
    try {
      record = JSON.parse(line);
    } catch {
      // The current writer may still be appending this record.
      continue;
    }
    const event = record.payload;
    if (record.type !== 'event_msg' || event?.type !== 'token_count') continue;
    const info = event.info;
    const window = info?.model_context_window;
    const last = info?.last_token_usage;
    const tokens = last?.total_tokens ?? (last?.input_tokens + (last?.output_tokens ?? 0));
    if (Number.isSafeInteger(window) && window > 0 &&
        Number.isSafeInteger(tokens) && tokens > 0) {
      usage = { tokens, window };
    }
  }
  return usage;
}

function block(message) {
  return {
    decision: 'block',
    reason: `已拦截本次发送。${message}继续请在原消息前单独加一行 ${confirmation} 并重发。也可以在同项目开新对话。`,
  };
}

async function decide(event) {
  if (event.hook_event_name !== 'UserPromptSubmit') return {};
  const [firstLine, ...rest] = (event.prompt ?? '').split(/\r?\n/);
  if (firstLine === confirmation && rest.join('\n').trim()) return {};

  const file = findTranscript(event);
  if (!file) return {};
  const usage = await latestUsage(file);
  if (!usage || usage.tokens * 100 <= threshold * usage.window) return {};

  const percent = (100 * usage.tokens / usage.window).toFixed(1);
  return block(`本地末次上下文约 ${percent}%（${usage.tokens}/${usage.window} token），超过 ${threshold}% 门槛。`);
}

async function main() {
  try {
    const event = JSON.parse(fs.readFileSync(0, 'utf8'));
    console.log(JSON.stringify(await decide(event)));
  } catch {
    console.log(JSON.stringify(block('无法读取本地上下文用量。')));
  }
}

main();
