const segmentIntoSentences = (text, lang) => {
  const seg = new Intl.Segmenter(lang, { granularity: "sentence" });
  const lines = [];
  for (const part of seg.segment(text)) {
    const s = part.segment.trim();
    if (s) lines.push(s);
  }
  return lines.join("\n\n");
}

module.exports = { segmentIntoSentences }