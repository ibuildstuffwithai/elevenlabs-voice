# ElevenLabs Voice Chat

Real-time AI voice conversation interface powered by ElevenLabs TTS + OpenClaw.

## Features
- 🎙️ Voice conversations with AI (Nole/Claude)
- 🔍 Research Mode — AI searches the web and narrates findings
- 🗣️ ElevenLabs TTS for natural voice output
- 🎧 Browser Speech Recognition for input
- 🌙 Dark themed UI with orange accents

## Setup

```bash
npm install
# Set your ElevenLabs API key (optional — falls back to browser TTS)
export ELEVENLABS_API_KEY=your_key_here
npm start
```

Open http://localhost:3462

## Getting an ElevenLabs API Key
1. Sign up at https://elevenlabs.io
2. Go to Profile Settings → API Key
3. Set as `ELEVENLABS_API_KEY` environment variable

## Architecture
- **Frontend**: Web Speech API (STT) + ElevenLabs/Browser (TTS)
- **Backend**: Express server on port 3462
- **AI**: OpenClaw gateway → Claude
- **Research**: OpenClaw with web search capabilities

## Endpoints
- `POST /api/chat` — Send message, get AI reply
- `POST /api/tts` — Text to speech via ElevenLabs
- `POST /api/research` — Research a topic
- `GET /api/voices` — List available voices
- `POST /api/reset` — Clear conversation history
