const express = require("express");
const multer = require("multer");
const fs = require("fs");
const axios = require("axios");
const cors = require("cors");
const path = require("path");
require("dotenv").config();
const { createClient } = require("@supabase/supabase-js");

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_KEY || !process.env.ASSEMBLYAI_API_KEY) {
  console.error("❌ Missing required environment variables.");
  process.exit(1);
}

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

const app = express();

app.use(cors());
app.use(express.static("public"));
app.use(express.json());

const upload = multer({ dest: "uploads/" });

app.post("/transcribe", upload.single("audio"), async (req, res) => {
  const filePath = req.file?.path;

  if (!filePath) {
    return res.status(400).json({ error: "No audio file provided." });
  }

  try {
    const uploadRes = await axios.post(
      "https://api.assemblyai.com/v2/upload",
      fs.createReadStream(filePath),
      {
        headers: {
          authorization: process.env.ASSEMBLYAI_API_KEY,
          "transfer-encoding": "chunked",
        },
      }
    );

    const audio_url = uploadRes.data.upload_url;

    const transcriptRes = await axios.post(
      "https://api.assemblyai.com/v2/transcript",
      {
        audio_url,
        language_code: req.body.language || "en",
      },
      {
        headers: {
          authorization: process.env.ASSEMBLYAI_API_KEY,
          "content-type": "application/json",
        },
      }
    );

    const transcriptId = transcriptRes.data.id;

    let status = "queued";
    let transcriptResult;

    while (status !== "completed" && status !== "error") {
      const pollingRes = await axios.get(
      `https://api.assemblyai.com/v2/transcript/${transcriptId}`,

        {
          headers: {
            authorization: process.env.ASSEMBLYAI_API_KEY,
          },
        }
      );

      status = pollingRes.data.status;
      transcriptResult = pollingRes.data;

      if (status === "completed") break;
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }

    if (status === "completed") {
      const { text } = transcriptResult;

      const { error } = await supabase.from("transcriptions").insert([
        {
          text,
          language: req.body.language || "en",
        },
      ]);

      if (error) {
        console.error("❌ Supabase insert error:", error.message);
        return res.status(500).json({ error: "Database insert failed." });
      }

      return res.json({ text });
    } else {
      return res.status(500).json({ error: "Transcription failed." });
    }
  } catch (err) {
    console.error("❌ Server error:", err.message);
    return res.status(500).json({ error: "Internal server error." });
  } finally {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});
