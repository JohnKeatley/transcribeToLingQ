import { React, useState } from 'react'
import './App.css'
import { transcribeToLingQ } from './helpers/transcribeToLingQ';
import {
  Box,
  Button,
  Container,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  TextField,
  Typography,
  CircularProgress,
   IconButton,
   Tooltip,
   ToggleButton,
   ToggleButtonGroup
  } from '@mui/material';
  import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import parseTimestampToMs from './helpers/parseTimestampToMs';

const LANGS = [
  { code: "pt", label: "Portuguese" },
  { code: "fr", label: "French" },
  { code: "es", label: "Spanish" },
  { code: "ga", label: "Irish" },
]

export const App = () => {
  const [file, setFile] = useState(null);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [lang, setLang] = useState("pt");
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);
  const [startTimeText, setStartTimeText] = useState("");
  const [endTimeText, setEndTimeText] = useState("");
  const [startMs, setStartMs] = useState(null);
  const [endMs, setEndMs] = useState(null);
  const [clipUrl, setClipUrl] = useState(null);
  const [toggleAlignment, setToggleAlignment] = useState("upload");
  const fileLabel = file ? `${file.name} (${Math.round(file.size / 1024)} KB)` : "No file selected";

  const clipInputsTouched = startTimeText.trim() !== "" || endTimeText.trim() !== "";
  const clipValid = !clipInputsTouched || (startMs !== null && endMs !== null && endMs > startMs);

  const onTranscribe = async () => {
    if((toggleAlignment === "upload" && !file) || (toggleAlignment === "youtube" && !youtubeUrl)) return;
    if(!clipValid) return;

    setLoading(true);
    setOutput("");
    setClipUrl(null);

    try {
      const form = new FormData();
      if(toggleAlignment === "upload") {
        if(!file) return;
        form.append("audio", file);
      } else {
        if(!youtubeUrl) return;
        form.append("youtubeUrl", youtubeUrl);

        const hasEither = startTimeText.trim() !== "" || endTimeText.trim() !== "";
        const hasBothValid = startMs !== null && endMs !== null;

        if (hasEither && !hasBothValid) {
          return;
        }

        if (hasBothValid) {
          form.append("startMs", String(startMs));
          form.append("endMs", String(endMs));
        }
      }
      const data = await transcribeToLingQ(form, lang);
      setOutput(data.lingqText || "");
      setClipUrl(data.clipUrl || null);
    } finally {
      setLoading(false);
    }
  }

  const onCopy = async () => {
    if(!output) return;
    await navigator.clipboard.writeText(output);
  }

  const onToggleChange = (event, newAlignment) => {
    setToggleAlignment(newAlignment);
  }

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Paper elevation={2} sx={{ p: 3, borderRadius: 3 }}>
        <Typography variant="h5" fontWeight={700} gutterBottom>
          Transcribe to LingQ
        </Typography>

        <Typography variant="body2" sx={{ mb: 2 }}>
          Upload audio/video, transcribe locally, then copy the sentence-per-line text into LingQ.
        </Typography>

        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center", mb: 2 }}>
            <ToggleButtonGroup
              color="primary"
              value={toggleAlignment}
              exclusive
              onChange={onToggleChange}
              aria-label="Platform"
            >
              <ToggleButton value="upload">Upload File</ToggleButton>
              <ToggleButton value="youtube">Download From YouTube</ToggleButton>
            </ToggleButtonGroup>

        {toggleAlignment === "upload" ? (
          <>
          <Button variant="contained" component="label">
            Choose file
            <input
              hidden
              type="file"
              accept="audio/*,video/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </Button>

          <Typography variant="body2" sx={{ flex: 1, minWidth: 220 }}>
            {fileLabel}
          </Typography>
        </>
        ) :
        (
          <>
            <TextField
            fullWidth
            label="YouTube URL"
            id="youtube-url"
            value={youtubeUrl}
            onChange={(e) => setYoutubeUrl(e.target.value)}
            />
            <TextField
            label="Start time"
            id="start-time"
            value={startTimeText}
            onChange={(e) => {
              const value = e.target.value;
              setStartTimeText(value)
              setStartMs(parseTimestampToMs(value))
            }}
            error={startTimeText.trim() !== "" && startMs === null}
            helperText="mm:ss or hh:mm:ss (optional .ms)"
            />
            <TextField
            label="End time"
            id="end-time"
            value={endTimeText}
            onChange={(e) => {
              const value = e.target.value;
              setEndTimeText(value)
              setEndMs(parseTimestampToMs(value))
            }}
            error={endTimeText.trim() !== "" && endMs === null}
            helperText="mm:ss or hh:mm:ss (optional .ms)"
            />
          </>
        )}
          <FormControl sx={{ minWidth: 180 }}>
            <InputLabel id="lang-label">Language</InputLabel>
            <Select
              labelId="lang-label"
              value={lang}
              label="Language"
              onChange={(e) => setLang(e.target.value)}
            >
              {LANGS.map((l) => (
                <MenuItem key={l.code} value={l.code}>
                  {l.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Button
            variant="outlined"
            onClick={onTranscribe}
            disabled={(toggleAlignment === "upload" && !file) || (toggleAlignment === "youtube" && !youtubeUrl) || loading || !clipValid}
            sx={{ minWidth: 140 }}
          >
            {loading ? (
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <CircularProgress size={18} />
                Transcribing…
              </Box>
            ) : (
              "Transcribe"
            )}
          </Button>
        {clipUrl && (
          <Button
            variant="contained"
            href={`http://localhost:3000${clipUrl}`}
            sx={{ mt: 2 }}
            target="_blank"
            rel="noreferrer"
          >
            Download clip
          </Button>
        )}
        </Box>

        <Box sx={{ position: "relative" }}>
          <TextField
            label="LingQ-ready text (one sentence per line)"
            value={output}
            onChange={(e) => setOutput(e.target.value)}
            multiline
            minRows={12}
            fullWidth
          />

          <Box sx={{ position: "absolute", top: 8, right: 8 }}>
            <Tooltip title="Copy to clipboard">
              <span>
                <IconButton onClick={onCopy} disabled={!output}>
                  <ContentCopyIcon />
                </IconButton>
              </span>
            </Tooltip>
          </Box>
        </Box>
      </Paper>
    </Container>
  )
}

export default App
