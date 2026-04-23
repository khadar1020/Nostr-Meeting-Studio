import cors from "cors";
import express from "express";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { previewMeetupGroup, publishMeetupGroup } from "./mirror-service.js";

const app = express();
const port = Number(process.env.PORT || 8787);

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_request, response) => {
  response.json({
    ok: true,
    app: "nostr-meeting-studio",
    serverTime: new Date().toISOString(),
  });
});

app.post("/api/preview", async (request, response) => {
  try {
    const urlnameOrUrl = String(request.body?.urlnameOrUrl || "");
    const preview = await previewMeetupGroup(urlnameOrUrl);
    response.json(preview);
  } catch (error) {
    response.status(400).json({
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

app.post("/api/publish", async (request, response) => {
  try {
    const result = await publishMeetupGroup({
      urlnameOrUrl: String(request.body?.urlnameOrUrl || ""),
      signer: String(request.body?.signer || ""),
      relays: request.body?.relays,
    });

    response.json(result);
  } catch (error) {
    response.status(400).json({
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDist = path.resolve(__dirname, "../../client");
const clientIndex = path.join(clientDist, "index.html");

if (existsSync(clientIndex)) {
  app.use(express.static(clientDist));

  app.get(/^(?!\/api).*/, (_request, response) => {
    response.sendFile(clientIndex);
  });
}

app.listen(port, () => {
  console.log(`Nostr Meeting Studio API running on http://localhost:${port}`);
});
