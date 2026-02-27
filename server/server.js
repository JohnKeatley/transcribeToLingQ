const express = require("express");
const cors = require("cors");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const {segmentIntoSentences} = require("./helpers/segmentIntoSentences");
const { downloadYouTubeAudio } = require("./helpers/downloadYouTubeAudio");
const { run } = require("./helpers/runCommand");
const { nowMs } = require("./helpers/nowMs");
const parseOptionalNumber = require("./helpers/parseOptionalNumber");
const makeId = require("./helpers/makeId");

const app = express();
app.use(cors());

const upload = multer({ dest: "uploads/" });
const modelPath = path.resolve("models/ggml-small-q5.bin");

app.post("/transcribe", upload.single("audio"), async (req, res) => {
  const lang = (req.query.lang || "pt").trim(); // e.g. pt, fr, es, ga

  if (!fs.existsSync(modelPath)) {
    return res.status(500).json({ error: "Model not found", modelPath });
  }

  const youtubeUrl = (req.body?.youtubeUrl || "").trim();

  let inputPath;

  if(req.file) {
    inputPath = req.file.path;
  } else if(youtubeUrl) {
    const id = `yt_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    inputPath = await downloadYouTubeAudio(youtubeUrl, path.resolve("uploads"), id);
  } else {
    return res.status(400).json({ error: "No audio file uploaded or YouTube link provided" });
  }

  const wavPath = inputPath + ".wav";

  fs.mkdirSync("outputs", { recursive: true });
  const outPrefix = path.resolve("outputs", path.parse(req.file.filename).name);

  try {
    await run("ffmpeg", [
      "-y",
      "-i", inputPath,
      "-ar", "16000",
      "-ac", "1",
      "-c:a", "pcm_s16le",
      wavPath,
    ]);

    await run("whisper-cli", [
      "-m", modelPath,
      "-f", wavPath,
      "-l", lang,
      "-otxt",
      "-ovtt",
      "-of", outPrefix,
    ]);

    const fullText = fs.readFileSync(outPrefix + ".txt", "utf8").trim();
    const vtt = fs.readFileSync(outPrefix + ".vtt", "utf8");

    const lingq_text = segmentIntoSentences(fullText, lang);

    res.json({
      lang,
      lingq_text,
      full_text: fullText,
      vtt,
    });
  } catch (e) {
    res.status(500).json({ error: "Transcription failed :", details: String(e.message || e) });
  } finally {
    try { fs.unlinkSync(inputPath); } catch {}
    try { fs.unlinkSync(wavPath); } catch {}
  }
});

app.post("/transcribe/lingq", upload.single("audio"), async (req, res) => {
  const lang = (req.query.lang || "pt").trim();
  fs.mkdirSync(path.resolve("outputs"), { recursive: true });
  fs.mkdirSync(path.resolve("outputs", "clips"), { recursive: true });

  const startMs = parseOptionalNumber(req.body?.startMs);
  const endMs = parseOptionalNumber(req.body?.endMs);

  const hasStart = startMs !== null;
  const hasEnd = endMs !== null;

  if (hasStart !== hasEnd) {
    return res.status(400).json({ error: "Provide both start and end, or neither." });
  }

  if (hasStart && (Number.isNaN(startMs) || Number.isNaN(endMs))) {
    return res.status(400).json({ error: "start/end must be numbers." });
  }

  if (hasStart && (startMs < 0 || endMs <= startMs)) {
    return res.status(400).json({ error: "Invalid clip range. Require start >= 0 and end > start." });
  }

  if (hasStart && (endMs - startMs) > 20 * 60 * 1000) {
    return res.status(400).json({ error: "Clip too long. Max 20 minutes." });
  }

  if (!req.file && !req.body?.youtubeUrl) {
    return res.status(400).send("No file uploaded (field name: audio)");
  }

  const youtubeUrl = (req.body?.youtubeUrl || "").trim();

  let inputPath;

  const t0 = nowMs();
  const marks = [];
  const mark = (name) => marks.push({ name, ms: nowMs() - t0 });

  if(req.file) {
    inputPath = req.file.path;
  } else if(youtubeUrl) {
    const id = `yt_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    const tDl0 = nowMs();
    inputPath = await downloadYouTubeAudio(youtubeUrl, path.resolve("uploads"), id);
    marks.push({ name: "youtube_download_done", ms: nowMs() - t0, phase_ms: nowMs() - tDl0 });
  } else {
    return res.status(400).json({ error: "No audio file uploaded or YouTube link provided" });
  }

  let clipId = null;
  let clipPath = null;
  const sourcePath = inputPath;


  if (hasStart) {
    clipId = makeId("clip");
    clipPath = path.resolve("outputs", "clips", `${clipId}.m4a`);
    const startSec = (startMs / 1000).toFixed(3);
    const endSec = (endMs / 1000).toFixed(3);

    // clip the YouTube audio file using the start and end time so that the transcription is only run on that part of the video
    await run("ffmpeg", [
      "-y",
      "-ss", startSec,
      "-to", endSec,
      "-i", inputPath,
      "-c:a", "aac",
      "-b:a", "128k",
      clipPath,
    ]);

    inputPath = clipPath;
  }

  const wavPath = inputPath + ".wav";

  const outPrefix = path.resolve("outputs", path.parse(inputPath).name)

  try {
    mark("input ready");

    console.log("inputPath", inputPath);
    console.log("wavPath", wavPath);
    await run("ffmpeg", [
      "-y",
      "-i", inputPath,
      "-ar", "16000",
      "-ac", "1",
      "-c:a", "pcm_s16le",
      wavPath,
    ]);
    mark("converted to wav");

    await run("whisper-cli", [
      "-m", modelPath,
      "-f", wavPath,
      "-l", lang,
      "-otxt",
      "-of", outPrefix,
    ]);
    mark("transcription done");

    const fullText = fs.readFileSync(outPrefix + ".txt", "utf8").trim();
    const lingqText = segmentIntoSentences(fullText, lang);
    mark("segmentation done");

    console.log("TIMINGS", {
      total_ms: nowMs() - t0,
      marks,
    });

    res.json({
      lang,
      startMs: hasStart ? startMs : null,
      endMs: hasEnd ? endMs : null,
      clipId,
      clipUrl: clipId ? `/clips/${clipId}` : null,
      lingqText,
      fullText,
    });

  } catch (e) {
    res.status(500).send("Transcription failed");
    res.status(500).send(e);
  } finally {
    try { if (req.file?.path) fs.unlinkSync(req.file.path); } catch {}
    try { if (youtubeUrl && sourcePath) fs.unlinkSync(sourcePath); } catch {}
    try { fs.unlinkSync(wavPath); } catch {}
  }

});

app.get("/clips/:id", (req, res) => {
const id = req.params.id;

if (!/^clip_\d+_[0-9a-f]+$/.test(id)) {
  return res.status(400).send("Invalid clip id");
}

const clipPath = path.resolve("outputs", "clips", `${id}.m4a`);
if (!fs.existsSync(clipPath)) {
  return res.status(404).send("Clip not found");
}

res.download(clipPath, `${id}.m4a`);
});


app.listen(3000, () => {
  console.log("Local Whisper server running on http://localhost:3000");
});
