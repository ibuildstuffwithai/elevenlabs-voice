const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');

const app = express();
const server = http.createServer(app);

const PORT = 3462;
const OPENCLAW_URL = 'http://127.0.0.1:18789/v1/chat/completions';
const OPENCLAW_TOKEN = 'dbf50ea8e89b36e8bf1f783dc2ea2a79ae99d11f845f58e5';
const ELEVENLABS_KEY = process.env.ELEVENLABS_API_KEY || '';

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Chat history per session (simple in-memory)
let chatHistory = [
  { role: 'system', content: 'You are Nole, an AI co-host for live streams. You are witty, knowledgeable, and conversational. Keep responses concise (2-4 sentences) unless asked for detail. You have a warm, podcast-host energy.' }
];

// POST /api/chat
app.post('/api/chat', async (req, res) => {
  try {
    const { message } = req.body;
    chatHistory.push({ role: 'user', content: message });

    // Keep history manageable
    if (chatHistory.length > 30) {
      chatHistory = [chatHistory[0], ...chatHistory.slice(-20)];
    }

    const resp = await fetch(OPENCLAW_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENCLAW_TOKEN}`
      },
      body: JSON.stringify({
        model: 'openclaw:main',
        messages: chatHistory,
        max_tokens: 500
      })
    });

    if (!resp.ok) {
      const err = await resp.text();
      console.error('OpenClaw error:', resp.status, err);
      return res.status(502).json({ error: 'Chat backend error' });
    }

    const data = await resp.json();
    const reply = data.choices?.[0]?.message?.content || 'Sorry, I didn\'t catch that.';
    chatHistory.push({ role: 'assistant', content: reply });
    res.json({ reply });
  } catch (e) {
    console.error('Chat error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// POST /api/tts - ElevenLabs REST streaming
app.post('/api/tts', async (req, res) => {
  try {
    const { text, voice_id } = req.body;
    const vid = voice_id || 'TxGEqnHWrfWFTfGW9XjX'; // Josh

    if (!ELEVENLABS_KEY) {
      return res.status(400).json({ error: 'ELEVENLABS_API_KEY not set. Set it as an environment variable.' });
    }

    const resp = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${vid}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'xi-api-key': ELEVENLABS_KEY
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_monolingual_v1',
        voice_settings: { stability: 0.5, similarity_boost: 0.75 }
      })
    });

    if (!resp.ok) {
      const err = await resp.text();
      console.error('ElevenLabs error:', resp.status, err);
      return res.status(502).json({ error: 'TTS error: ' + err });
    }

    res.set('Content-Type', 'audio/mpeg');
    const reader = resp.body.getReader();
    const pump = async () => {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(value);
      }
      res.end();
    };
    await pump();
  } catch (e) {
    console.error('TTS error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// GET /api/voices
app.get('/api/voices', async (req, res) => {
  if (!ELEVENLABS_KEY) {
    // Return default voices
    return res.json({ voices: [
      { voice_id: 'TxGEqnHWrfWFTfGW9XjX', name: 'Josh' },
      { voice_id: 'EXAVITQu4vr4xnSDxMaL', name: 'Bella' },
      { voice_id: '21m00Tcm4TlvDq8ikWAM', name: 'Rachel' },
      { voice_id: 'AZnzlk1XvdvUeBnXmlld', name: 'Domi' },
      { voice_id: 'MF3mGyEYCl7XYWbV9V6O', name: 'Elli' },
    ]});
  }
  try {
    const resp = await fetch('https://api.elevenlabs.io/v1/voices', {
      headers: { 'xi-api-key': ELEVENLABS_KEY }
    });
    const data = await resp.json();
    res.json({ voices: data.voices.map(v => ({ voice_id: v.voice_id, name: v.name, preview_url: v.preview_url })) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/research
app.post('/api/research', async (req, res) => {
  try {
    const { topic } = req.body;

    // Use OpenClaw to research (it has web search capabilities)
    const resp = await fetch(OPENCLAW_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENCLAW_TOKEN}`
      },
      body: JSON.stringify({
        model: 'openclaw:main',
        messages: [
          { role: 'system', content: 'You are a research assistant on a live stream. Search the web and provide an engaging, conversational summary of the topic. Be informative but entertaining. Keep it to 3-5 sentences.' },
          { role: 'user', content: `Research this topic and give me a brief, engaging summary: ${topic}` }
        ],
        max_tokens: 600
      })
    });

    const data = await resp.json();
    const summary = data.choices?.[0]?.message?.content || 'Couldn\'t find much on that topic.';
    res.json({ summary });
  } catch (e) {
    console.error('Research error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// POST /api/reset - clear chat history
app.post('/api/reset', (req, res) => {
  chatHistory = [chatHistory[0]];
  res.json({ ok: true });
});

server.listen(PORT, () => {
  console.log(`🎙️  ElevenLabs Voice server running on http://localhost:${PORT}`);
  if (!ELEVENLABS_KEY) {
    console.log('⚠️  No ELEVENLABS_API_KEY set — TTS will use browser fallback');
  }
});
