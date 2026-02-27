const fs = require("fs");
const path = require("path");
const { run } = require("./runCommand");

async function downloadYouTubeAudio(url, outDir, baseName) {
  fs.mkdirSync(outDir, { recursive: true });

  const basePath = path.join(outDir, baseName);

  await run("yt-dlp", [
    "--no-playlist",
    "-f", "bestaudio",
    "-o", basePath + ".%(ext)s",
    url,
  ]);

  const files = fs.readdirSync(outDir);
  const match = files
    .map((f) => path.join(outDir, f))
    .find((p) => p.startsWith(basePath + "."));

  if (!match) throw new Error("yt-dlp finished but no output file was found");
  return match;
}

module.exports = { downloadYouTubeAudio }