/**
 * Local server for ENTREPRENEURIALISM.
 * - Serves static files
 * - Proxies Grok TTS via xAI (keeps XAI_API_KEY server-side)
 *
 *   export XAI_API_KEY=xai-...
 *   node server.mjs
 *   open http://localhost:3847
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3847;
const TTS_URL = "https://api.x.ai/v1/tts";
const DEFAULT_VOICE = process.env.XAI_TTS_VOICE || "dzgfj9llok8x";

// Load .env if present (simple KEY=VALUE parser)
function loadEnvFile() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i < 0) continue;
    const key = t.slice(0, i).trim();
    let val = t.slice(i + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}
loadEnvFile();

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".md": "text/markdown; charset=utf-8",
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

async function handleTts(req, res) {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) {
    return sendJson(res, 503, {
      error: "XAI_API_KEY not configured. Set it in .env or the environment.",
    });
  }

  let payload;
  try {
    const raw = await readBody(req);
    payload = raw.length ? JSON.parse(raw.toString("utf8")) : {};
  } catch {
    return sendJson(res, 400, { error: "Invalid JSON body" });
  }

  const text = String(payload.text || "").trim().slice(0, 500);
  if (!text) return sendJson(res, 400, { error: "text is required" });

  const voice_id = String(payload.voice_id || DEFAULT_VOICE).slice(0, 64);
  const language = String(payload.language || "en").slice(0, 16);

  let upstream;
  try {
    upstream = await fetch(TTS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text,
        voice_id,
        language,
        output_format: {
          codec: "mp3",
          sample_rate: 24000,
          bit_rate: 128000,
        },
      }),
    });
  } catch (err) {
    console.error("TTS network error:", err.message);
    return sendJson(res, 502, { error: "Failed to reach xAI TTS" });
  }

  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => "");
    console.error(`TTS error ${upstream.status}:`, errText.slice(0, 400));
    return sendJson(res, upstream.status, {
      error: `xAI TTS failed (${upstream.status})`,
      detail: errText.slice(0, 300),
    });
  }

  const audio = Buffer.from(await upstream.arrayBuffer());
  res.writeHead(200, {
    "Content-Type": "audio/mpeg",
    "Content-Length": audio.length,
    "Cache-Control": "no-store",
  });
  res.end(audio);
}

function handleStatic(req, res) {
  let urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  if (urlPath === "/") urlPath = "/index.html";
  // block path traversal
  const safe = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(__dirname, safe);
  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    return res.end("Not found");
  }
  const ext = path.extname(filePath).toLowerCase();
  const type = MIME[ext] || "application/octet-stream";
  res.writeHead(200, { "Content-Type": type });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  // CORS for local tools
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  try {
    if (req.method === "POST" && (req.url || "").split("?")[0] === "/api/tts") {
      return await handleTts(req, res);
    }
    if (req.method === "GET" && (req.url || "").split("?")[0] === "/api/health") {
      return sendJson(res, 200, {
        ok: true,
        ttsConfigured: Boolean(process.env.XAI_API_KEY),
        voice: DEFAULT_VOICE,
      });
    }
    if (req.method === "GET") return handleStatic(req, res);
    res.writeHead(405);
    res.end("Method not allowed");
  } catch (err) {
    console.error(err);
    if (!res.headersSent) sendJson(res, 500, { error: "Internal error" });
  }
});

server.listen(PORT, () => {
  const keyOk = Boolean(process.env.XAI_API_KEY);
  console.log(`ENTREPRENEURIALISM → http://localhost:${PORT}`);
  console.log(`Grok TTS: ${keyOk ? "ready (XAI_API_KEY set)" : "MISSING XAI_API_KEY — voice welcome disabled"}`);
  if (!keyOk) {
    console.log("  Create .env with: XAI_API_KEY=xai-...");
    console.log("  Get a key: https://console.x.ai/team/default/api-keys");
  }
});
