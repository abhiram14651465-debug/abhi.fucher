import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function createServer() {
  const app = express();

  // Strictly stateless health check — zero Gemini API keys or user data on server
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      status: "healthy",
      mode: "client_byok",
      timestamp: new Date().toISOString(),
    });
  });

  // Stateless public Pollinations.ai CORS-safe proxy for HTML5 Canvas downloads & WebM exports
  app.get("/api/creative/image", async (req: Request, res: Response) => {
    try {
      const prompt = String(req.query.prompt || "").trim();
      if (!prompt) {
        return res.status(400).json({
          code: "INVALID_INPUT",
          message: "Image prompt is required.",
        });
      }

      const seed = Number(req.query.seed) || Math.floor(Math.random() * 999999);
      const width = Math.min(Math.max(Number(req.query.width) || 768, 256), 1024);
      const height = Math.min(Math.max(Number(req.query.height) || 512, 256), 1024);

      const targetUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
        prompt
      )}?width=${width}&height=${height}&nologo=true&seed=${seed}`;

      let upstreamRes: globalThis.Response | null = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        upstreamRes = await fetch(targetUrl, {
          headers: { "User-Agent": "abhi-fucher-creative-studio/1.0" },
          signal: AbortSignal.timeout(20000),
        });
        if (upstreamRes.ok) break;
        if (upstreamRes.status === 503 && attempt === 0) {
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        break;
      }

      if (!upstreamRes || !upstreamRes.ok) {
        const status = upstreamRes?.status || 503;
        let upstreamMsg = "Free image service is temporarily busy. Please retry shortly.";
        try {
          const textBody = await upstreamRes?.text();
          if (textBody) {
            const parsed = JSON.parse(textBody) as {
              error?: { message?: string };
              message?: string;
            };
            upstreamMsg = parsed?.error?.message || parsed?.message || upstreamMsg;
          }
        } catch {
          // keep default message
        }
        return res.status(status).json({
          code: status === 503 ? "IMAGE_SERVICE_BUSY" : "IMAGE_GENERATION_FAILED",
          message: upstreamMsg,
        });
      }

      const contentType = upstreamRes.headers.get("content-type") || "image/jpeg";
      if (!contentType.startsWith("image/")) {
        return res.status(502).json({
          code: "INVALID_IMAGE_RESPONSE",
          message: "Image provider returned a non-image response.",
        });
      }

      const arrayBuf = await upstreamRes.arrayBuffer();
      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "no-store");
      return res.send(Buffer.from(arrayBuf));
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "Image request failed.";
      return res.status(500).json({
        code: "IMAGE_PROXY_ERROR",
        message: msg,
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build artifacts not found.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`abhi.fucher server running at http://0.0.0.0:${PORT} (100% client BYOK mode)`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
