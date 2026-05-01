
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const { exec } = require('child_process');
const fs = require('fs').promises;
const path = require('path');
const os = require('os');

const app = express();
const PORT = 4000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('frontend'));   // folder for frontend files (HTML, CSS, JS)

// MongoDB connection
mongoose.connect('mongodb://localhost:27017/online-compiler')
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error('❌ MongoDB error:', err));

// Import Lesson model – ensure file is models/lesson.js (lowercase 'l')
const Lesson = require('./models/seed.js');

// ------------------- PING (test) -------------------
app.get('/ping', (req, res) => res.json({ pong: true }));

// ------------------- RUN CODE -------------------
app.post('/run', async (req, res) => {
  const { code } = req.body;
  if (!code) {
    return res.status(400).json({ error: "Missing 'code' field" });
  }

  const tempFile = path.join(os.tmpdir(), `code_${Date.now()}.py`);
  try {
    // Write code as UTF-8 without BOM
    await fs.writeFile(tempFile, code, 'utf8');
    
    // Convert Windows backslashes to forward slashes for Docker
    const hostPath = tempFile.replace(/\\/g, '/');
    const dockerCmd = `docker run --rm --memory=128m --cpus=0.5 --network none --read-only -v ${hostPath}:/home/coder/code.py:ro py-runner /home/coder/code.py`;

    exec(dockerCmd, { timeout: 5000 }, (error, stdout, stderr) => {
      // Clean up temp file regardless of outcome
      fs.unlink(tempFile).catch(() => {});
      
      if (error) {
        return res.json({
          output: stdout,
          error: stderr || error.message,
          success: false
        });
      }
      res.json({
        output: stdout,
        error: stderr,
        success: true
      });
    });
  } catch (err) {
    // If writing file fails, clean up and return error
    await fs.unlink(tempFile).catch(() => {});
    res.status(500).json({ error: err.message });
  }
});

// ------------------- GET LESSON -------------------
app.get('/lesson/:id', async (req, res) => {
  try {
    const lesson = await Lesson.findById(req.params.id);
    if (!lesson) return res.status(404).json({ error: 'Lesson not found' });
    res.json(lesson);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ------------------- CHECK LESSON -------------------
app.post('/check', async (req, res) => {
  const { lessonId, code } = req.body;
  if (!lessonId || !code) {
    return res.status(400).json({ error: 'Missing lessonId or code' });
  }
  try {
    const lesson = await Lesson.findById(lessonId);
    if (!lesson) return res.status(404).json({ error: 'Lesson not found' });

    const tempFile = path.join(os.tmpdir(), `check_${Date.now()}.py`);
    await fs.writeFile(tempFile, code, 'utf8');
    
    const hostPath = tempFile.replace(/\\/g, '/');
    const dockerCmd = `docker run --rm --memory=128m --cpus=0.5 --network none --read-only -v ${hostPath}:/home/coder/code.py:ro py-runner /home/coder/code.py`;

    exec(dockerCmd, { timeout: 5000 }, async (error, stdout, stderr) => {
      await fs.unlink(tempFile).catch(() => {});
      const output = stdout.trim();
      const expected = lesson.expectedOutputPattern;
      if (output === expected) {
        res.json({ success: true, message: lesson.successMessage });
      } else {
        res.json({ success: false, message: `Expected:\n${expected}\n\nGot:\n${output}` });
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ------------------- START SERVER -------------------
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Backend running at http://localhost:${PORT}`);
});
