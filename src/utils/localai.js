const { Ollama } = require('ollama');
const { getSystemPrompt } = require('./prompts');
const { sendToRenderer, initializeNewSession, saveConversationTurn } = require('./gemini');

// ── State ──

let ollamaClient = null;
let ollamaModel = null;
let whisperPipeline = null;
let isWhisperLoading = false;
let localConversationHistory = [];
let currentSystemPrompt = null;
let isLocalActive = false;

// VAD state
let isSpeaking = false;
let speechBuffers = [];
let silenceFrameCount = 0;
let speechFrameCount = 0;

// Audio arrives from the renderer in 100ms chunks (renderer.js AUDIO_CHUNK_DURATION),
// so one VAD frame == 100ms. All frame counts below are in those units.
const FRAME_MS = 100;

// VAD configuration
// maxUtteranceFrames caps how long we'll buffer continuous speech before forcing a
// transcription, so a speaker who never pauses still produces text on a fixed cadence.
const VAD_MODES = {
    NORMAL: { energyThreshold: 0.01, speechFramesRequired: 3, silenceFramesRequired: 30, maxUtteranceFrames: 100 },
    LOW_BITRATE: { energyThreshold: 0.008, speechFramesRequired: 4, silenceFramesRequired: 35, maxUtteranceFrames: 100 },
    AGGRESSIVE: { energyThreshold: 0.015, speechFramesRequired: 2, silenceFramesRequired: 20, maxUtteranceFrames: 100 },
    VERY_AGGRESSIVE: { energyThreshold: 0.02, speechFramesRequired: 2, silenceFramesRequired: 15, maxUtteranceFrames: 100 },
};
let vadConfig = VAD_MODES.VERY_AGGRESSIVE;

// Frames of audio carried from a forced flush into the next buffer. Whisper mangles
// words cut at a hard boundary, so the next chunk re-hears the tail of this one.
const OVERLAP_FRAMES = 3;

// Speech isn't confirmed until speechFramesRequired frames in, so those frames — the
// onset of the first word — would otherwise be dropped. Keep a short rolling pre-roll
// of recent audio and prepend it when an utterance opens.
const PREROLL_FRAMES = 5;
let prerollBuffers = [];

// Audio resampling buffer
let resampleRemainder = Buffer.alloc(0);

// Transcript accumulated across forced flushes, held back until the utterance reads
// as finished. Keeps Ollama answering whole questions instead of every 10s fragment.
let pendingTranscript = '';

// Serializes transcribe+respond work. VAD keeps running while a flush is in flight,
// so without this two whisper calls can hit one ONNX session and two Ollama streams
// can interleave into the same new-response/update-response channel.
let sttQueue = Promise.resolve();
let sttQueueDepth = 0;

// If whisper can't keep up with the forced cadence the backlog grows without bound.
// Past this depth we drop forced flushes (never silence-triggered ones).
const MAX_QUEUE_DEPTH = 2;

// Raised from the moment a screenshot is requested until its answer is done. In fused
// mode a screenshot is the deliberate question and speech is only context, so audio
// must not fire a competing turn in that window.
let imageTurnActive = false;

// How long a transcript stays relevant as context for a screenshot. Older speech is
// probably about something else on screen and would just mislead the model.
const CONTEXT_MAX_AGE_MS = 30000;
let pendingTranscriptAt = 0;

function getArbitrationMode() {
    try {
        const prefs = require('../storage').getPreferences();
        return prefs.inputArbitration === 'independent' ? 'independent' : 'fused';
    } catch (error) {
        return 'fused';
    }
}

// ── Audio Resampling (24kHz → 16kHz) ──

function resample24kTo16k(inputBuffer) {
    // Combine with any leftover samples from previous call
    const combined = Buffer.concat([resampleRemainder, inputBuffer]);
    const inputSamples = Math.floor(combined.length / 2); // 16-bit = 2 bytes per sample
    // Ratio: 16000/24000 = 2/3, so for every 3 input samples we produce 2 output samples
    const outputSamples = Math.floor((inputSamples * 2) / 3);
    const outputBuffer = Buffer.alloc(outputSamples * 2);

    for (let i = 0; i < outputSamples; i++) {
        // Map output sample index to input position
        const srcPos = (i * 3) / 2;
        const srcIndex = Math.floor(srcPos);
        const frac = srcPos - srcIndex;

        const s0 = combined.readInt16LE(srcIndex * 2);
        const s1 = srcIndex + 1 < inputSamples ? combined.readInt16LE((srcIndex + 1) * 2) : s0;
        const interpolated = Math.round(s0 + frac * (s1 - s0));
        outputBuffer.writeInt16LE(Math.max(-32768, Math.min(32767, interpolated)), i * 2);
    }

    // Store remainder for next call
    const consumedInputSamples = Math.ceil((outputSamples * 3) / 2);
    const remainderStart = consumedInputSamples * 2;
    resampleRemainder = remainderStart < combined.length ? combined.slice(remainderStart) : Buffer.alloc(0);

    return outputBuffer;
}

// ── VAD (Voice Activity Detection) ──

function calculateRMS(pcm16Buffer) {
    const samples = pcm16Buffer.length / 2;
    if (samples === 0) return 0;
    let sumSquares = 0;
    for (let i = 0; i < samples; i++) {
        const sample = pcm16Buffer.readInt16LE(i * 2) / 32768;
        sumSquares += sample * sample;
    }
    return Math.sqrt(sumSquares / samples);
}

function processVAD(pcm16kBuffer) {
    const rms = calculateRMS(pcm16kBuffer);
    const isVoice = rms > vadConfig.energyThreshold;

    if (isVoice) {
        speechFrameCount++;
        silenceFrameCount = 0;

        if (!isSpeaking && speechFrameCount >= vadConfig.speechFramesRequired) {
            isSpeaking = true;
            // Open with the pre-roll so the first word's onset isn't clipped.
            speechBuffers = prerollBuffers.slice();
            prerollBuffers = [];
            console.log('[LocalAI] Speech started (RMS:', rms.toFixed(4), ')');
            sendToRenderer('update-status', 'Listening... (speech detected)');
        }
    } else {
        silenceFrameCount++;
        speechFrameCount = 0;

        if (isSpeaking && silenceFrameCount >= vadConfig.silenceFramesRequired) {
            isSpeaking = false;
            console.log('[LocalAI] Speech ended, accumulated', speechBuffers.length, 'chunks');
            sendToRenderer('update-status', 'Transcribing...');

            // Trigger transcription with accumulated audio
            const audioData = Buffer.concat(speechBuffers);
            speechBuffers = [];
            enqueueSpeech(audioData, { final: true });
            return;
        }
    }

    // Accumulate audio during speech
    if (!isSpeaking) {
        prerollBuffers.push(Buffer.from(pcm16kBuffer));
        if (prerollBuffers.length > PREROLL_FRAMES) prerollBuffers.shift();
    } else {
        speechBuffers.push(Buffer.from(pcm16kBuffer));

        // Still talking past the ceiling — flush what we have so text keeps flowing,
        // keeping the tail so the next chunk doesn't start mid-word.
        if (speechBuffers.length >= vadConfig.maxUtteranceFrames) {
            const seconds = ((speechBuffers.length * FRAME_MS) / 1000).toFixed(1);
            console.log(`[LocalAI] Utterance hit ${seconds}s ceiling, forcing flush`);
            sendToRenderer('update-status', 'Transcribing...');

            const audioData = Buffer.concat(speechBuffers);
            speechBuffers = speechBuffers.slice(-OVERLAP_FRAMES);
            silenceFrameCount = 0;
            enqueueSpeech(audioData, { final: false });
        }
    }
}

// ── Work Queue ──

function enqueueSpeech(audioData, { final }) {
    // A forced flush is skippable; a silence-triggered one closes out an utterance and
    // carries the pending transcript, so it must never be dropped.
    if (!final && sttQueueDepth >= MAX_QUEUE_DEPTH) {
        console.warn('[LocalAI] Whisper behind by', sttQueueDepth, 'chunks — dropping forced flush');
        return;
    }

    sttQueueDepth++;
    sttQueue = sttQueue
        .then(() => handleSpeechEnd(audioData, final))
        .catch(error => console.error('[LocalAI] Speech handling error:', error))
        .finally(() => {
            sttQueueDepth--;
        });
}

// ── Whisper Transcription ──

async function loadWhisperPipeline(modelName) {
    if (whisperPipeline) return whisperPipeline;
    if (isWhisperLoading) return null;

    isWhisperLoading = true;
    console.log('[LocalAI] Loading Whisper model:', modelName);
    sendToRenderer('whisper-downloading', true);
    sendToRenderer('update-status', 'Loading Whisper model (first time may take a while)...');

    try {
        // Dynamic import for ESM module
        const { pipeline, env } = await import('@huggingface/transformers');
        // Cache models outside the asar archive so ONNX runtime can load them
        const { app } = require('electron');
        const path = require('path');
        env.cacheDir = path.join(app.getPath('userData'), 'whisper-models');

        // Deliberately 'cpu', not 'auto'. 'auto' selects the CUDA execution provider
        // whenever an NVIDIA GPU is present, which then throws if the system CUDA
        // runtime doesn't match the one onnxruntime-node was built against (it wants
        // CUDA 12). There is no recovering in-process: once the CUDA provider fails to
        // load, ORT stays poisoned and a retry with 'cpu' fails identically, so local
        // mode would be dead for the whole session. CPU is well within budget here —
        // whisper-base runs ~0.4x realtime, whisper-small ~0.9x.
        const device = process.env.CLUELESSLY_WHISPER_DEVICE || 'cpu';
        whisperPipeline = await pipeline('automatic-speech-recognition', modelName, {
            dtype: 'q8',
            device,
        });
        console.log(`[LocalAI] Whisper model loaded successfully (device: ${device})`);
        sendToRenderer('whisper-downloading', false);
        isWhisperLoading = false;
        return whisperPipeline;
    } catch (error) {
        console.error('[LocalAI] Failed to load Whisper model:', error);
        sendToRenderer('whisper-downloading', false);
        sendToRenderer('update-status', 'Failed to load Whisper model: ' + error.message);
        isWhisperLoading = false;
        return null;
    }
}

function pcm16ToFloat32(pcm16Buffer) {
    const samples = pcm16Buffer.length / 2;
    const float32 = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
        float32[i] = pcm16Buffer.readInt16LE(i * 2) / 32768;
    }
    return float32;
}

async function transcribeAudio(pcm16kBuffer) {
    if (!whisperPipeline) {
        console.error('[LocalAI] Whisper pipeline not loaded');
        return null;
    }

    try {
        const float32Audio = pcm16ToFloat32(pcm16kBuffer);

        // Whisper expects audio at 16kHz which is what we have
        const result = await whisperPipeline(float32Audio, {
            sampling_rate: 16000,
            language: 'en',
            task: 'transcribe',
        });

        const text = result.text?.trim();
        console.log('[LocalAI] Transcription:', text);
        return text;
    } catch (error) {
        console.error('[LocalAI] Transcription error:', error);
        return null;
    }
}

// ── Speech End Handler ──

// Consecutive chunks share OVERLAP_FRAMES of audio, so whisper re-hears the seam and
// repeats a word or two. Drop the longest run of trailing words in `head` that the new
// chunk starts with.
function joinOverlapping(head, tail) {
    if (!head) return tail;
    if (!tail) return head;

    const headWords = head.split(/\s+/);
    const tailWords = tail.split(/\s+/);
    const normalize = w => w.toLowerCase().replace(/[.,!?;:]/g, '');
    const maxOverlap = Math.min(6, headWords.length, tailWords.length);

    for (let n = maxOverlap; n > 0; n--) {
        const headTail = headWords.slice(-n).map(normalize).join(' ');
        const tailHead = tailWords.slice(0, n).map(normalize).join(' ');
        if (headTail && headTail === tailHead) {
            return [...headWords, ...tailWords.slice(n)].join(' ');
        }
    }

    return `${head} ${tail}`;
}

// Whisper punctuates, so a terminator is a reliable signal the speaker finished a
// thought — worth answering without waiting for them to fall silent.
function endsUtterance(text) {
    return /[.!?]["')\]]?$/.test(text.trim());
}

async function handleSpeechEnd(audioData, final = true) {
    if (!isLocalActive) return;

    // Minimum audio length check (~0.5 seconds at 16kHz, 16-bit)
    if (audioData.length < 16000) {
        console.log('[LocalAI] Audio too short, skipping');
        if (!final) return;
        return flushPending();
    }

    const transcription = await transcribeAudio(audioData);

    if (!isLocalActive) return;

    if (!transcription || transcription.trim() === '' || transcription.trim().length < 2) {
        console.log('[LocalAI] Empty transcription, skipping');
        if (!final) return;
        return flushPending();
    }

    pendingTranscript = joinOverlapping(pendingTranscript, transcription.trim());
    pendingTranscriptAt = Date.now();

    // A screenshot is mid-flight and owns this exchange — keep transcribing so the text
    // is available as context, but don't answer over the top of it.
    if (imageTurnActive && getArbitrationMode() === 'fused') {
        sendToRenderer('update-status', 'Screenshot in progress, holding speech...');
        return;
    }

    // Mid-utterance: show the running transcript but hold the LLM until the thought
    // closes, so one question gets one answer instead of one per chunk.
    if (!final && !endsUtterance(pendingTranscript)) {
        sendToRenderer('update-status', 'Listening... ' + pendingTranscript.slice(-60));
        return;
    }

    return flushPending();
}

async function flushPending() {
    const transcript = pendingTranscript.trim();
    pendingTranscript = '';

    if (transcript.length < 2) {
        sendToRenderer('update-status', 'Listening...');
        return;
    }

    sendToRenderer('update-status', 'Generating response...');
    await sendToOllama(transcript);
}

// ── Ollama Chat ──

async function sendToOllama(transcription) {
    if (!ollamaClient || !ollamaModel) {
        console.error('[LocalAI] Ollama not configured');
        return;
    }

    console.log('[LocalAI] Sending to Ollama:', transcription.substring(0, 100) + '...');

    localConversationHistory.push({
        role: 'user',
        content: transcription.trim(),
    });

    // Keep history manageable
    if (localConversationHistory.length > 20) {
        localConversationHistory = localConversationHistory.slice(-20);
    }

    try {
        const messages = [
            { role: 'system', content: currentSystemPrompt || 'You are a helpful assistant.' },
            ...localConversationHistory,
        ];

        const response = await ollamaClient.chat({
            model: ollamaModel,
            messages,
            stream: true,
        });

        let fullText = '';
        let isFirst = true;

        for await (const part of response) {
            const token = part.message?.content || '';
            if (token) {
                fullText += token;
                sendToRenderer(isFirst ? 'new-response' : 'update-response', fullText);
                isFirst = false;
            }
        }

        if (fullText.trim()) {
            localConversationHistory.push({
                role: 'assistant',
                content: fullText.trim(),
            });

            saveConversationTurn(transcription, fullText);
        }

        console.log('[LocalAI] Ollama response completed');
        sendToRenderer('update-status', 'Listening...');
    } catch (error) {
        console.error('[LocalAI] Ollama error:', error);
        sendToRenderer('update-status', 'Ollama error: ' + error.message);
    }
}

// ── Public API ──

async function initializeLocalSession(ollamaHost, model, whisperModel, profile, customPrompt) {
    console.log('[LocalAI] Initializing local session:', { ollamaHost, model, whisperModel, profile });

    sendToRenderer('session-initializing', true);

    try {
        // Setup system prompt
        currentSystemPrompt = getSystemPrompt(profile, customPrompt, false);

        // Initialize Ollama client
        ollamaClient = new Ollama({ host: ollamaHost });
        ollamaModel = model;

        // Test Ollama connection
        try {
            await ollamaClient.list();
            console.log('[LocalAI] Ollama connection verified');
        } catch (error) {
            console.error('[LocalAI] Cannot connect to Ollama at', ollamaHost, ':', error.message);
            sendToRenderer('session-initializing', false);
            sendToRenderer('update-status', 'Cannot connect to Ollama at ' + ollamaHost);
            return false;
        }

        // Load Whisper model
        const pipeline = await loadWhisperPipeline(whisperModel);
        if (!pipeline) {
            sendToRenderer('session-initializing', false);
            return false;
        }

        // Reset VAD state
        isSpeaking = false;
        speechBuffers = [];
        silenceFrameCount = 0;
        speechFrameCount = 0;
        prerollBuffers = [];
        resampleRemainder = Buffer.alloc(0);
        pendingTranscript = '';
        pendingTranscriptAt = 0;
        imageTurnActive = false;
        localConversationHistory = [];

        // Initialize conversation session
        initializeNewSession(profile, customPrompt);

        isLocalActive = true;
        sendToRenderer('session-initializing', false);
        sendToRenderer('update-status', 'Local AI ready - Listening...');

        console.log('[LocalAI] Session initialized successfully');
        return true;
    } catch (error) {
        console.error('[LocalAI] Initialization error:', error);
        sendToRenderer('session-initializing', false);
        sendToRenderer('update-status', 'Local AI error: ' + error.message);
        return false;
    }
}

function processLocalAudio(monoChunk24k) {
    if (!isLocalActive) return;

    // Resample from 24kHz to 16kHz
    const pcm16k = resample24kTo16k(monoChunk24k);
    if (pcm16k.length > 0) {
        processVAD(pcm16k);
    }
}

function closeLocalSession() {
    console.log('[LocalAI] Closing local session');
    isLocalActive = false;
    isSpeaking = false;
    speechBuffers = [];
    silenceFrameCount = 0;
    speechFrameCount = 0;
    prerollBuffers = [];
    resampleRemainder = Buffer.alloc(0);
    pendingTranscript = '';
    pendingTranscriptAt = 0;
    imageTurnActive = false;
    localConversationHistory = [];
    ollamaClient = null;
    ollamaModel = null;
    currentSystemPrompt = null;
    // Note: whisperPipeline is kept loaded to avoid reloading on next session
}

function isLocalSessionActive() {
    return isLocalActive;
}

// ── Send text directly to Ollama (for manual text input) ──

async function sendLocalText(text) {
    if (!isLocalActive || !ollamaClient) {
        return { success: false, error: 'No active local session' };
    }

    try {
        await sendToOllama(text);
        return { success: true };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

// Screenshots arrive on their own IPC path, so without this they'd run concurrently
// with an in-flight audio turn — two Ollama streams interleaving into the same
// new-response/update-response channel and two writers racing on the history array.
// Chaining onto sttQueue makes audio and image turns share one lane.
async function sendLocalImage(base64Data, prompt) {
    // Claim the exchange immediately, not when the queue reaches us — otherwise audio
    // turns queued behind an in-flight one would still answer first.
    imageTurnActive = true;
    const run = sttQueue
        .then(() => sendLocalImageNow(base64Data, withSpeechContext(prompt)))
        .finally(() => {
            imageTurnActive = false;
        });
    sttQueue = run.catch(() => {});
    return run;
}

// In fused mode the speech heard just before the screenshot is usually what the
// screenshot is *about* ("what's the complexity here?"), so it belongs in the same
// request rather than as a competing question. Consuming it also stops it firing a
// second answer once the image turn releases the queue.
function withSpeechContext(prompt) {
    if (getArbitrationMode() !== 'fused') return prompt;

    const transcript = pendingTranscript.trim();
    const fresh = Date.now() - pendingTranscriptAt <= CONTEXT_MAX_AGE_MS;
    if (!transcript || !fresh) {
        if (transcript) pendingTranscript = '';
        return prompt;
    }

    pendingTranscript = '';
    console.log('[LocalAI] Fusing speech context into image turn:', transcript.slice(0, 80));
    return `${prompt}\n\nContext — this was said just before the screenshot was taken:\n"${transcript}"`;
}

async function sendLocalImageNow(base64Data, prompt) {
    if (!isLocalActive || !ollamaClient) {
        return { success: false, error: 'No active local session' };
    }

    try {
        console.log('[LocalAI] Sending image to Ollama');
        sendToRenderer('update-status', 'Analyzing image...');

        const userMessage = {
            role: 'user',
            content: prompt,
            images: [base64Data],
        };

        // Store text-only version in history
        localConversationHistory.push({ role: 'user', content: prompt });

        if (localConversationHistory.length > 20) {
            localConversationHistory = localConversationHistory.slice(-20);
        }

        const messages = [
            { role: 'system', content: currentSystemPrompt || 'You are a helpful assistant.' },
            ...localConversationHistory.slice(0, -1),
            userMessage,
        ];

        const response = await ollamaClient.chat({
            model: ollamaModel,
            messages,
            stream: true,
        });

        let fullText = '';
        let isFirst = true;

        for await (const part of response) {
            const token = part.message?.content || '';
            if (token) {
                fullText += token;
                sendToRenderer(isFirst ? 'new-response' : 'update-response', fullText);
                isFirst = false;
            }
        }

        if (fullText.trim()) {
            localConversationHistory.push({ role: 'assistant', content: fullText.trim() });
            saveConversationTurn(prompt, fullText);
        }

        console.log('[LocalAI] Image response completed');
        sendToRenderer('update-status', 'Listening...');
        return { success: true, text: fullText, model: ollamaModel };
    } catch (error) {
        console.error('[LocalAI] Image error:', error);
        sendToRenderer('update-status', 'Ollama error: ' + error.message);
        return { success: false, error: error.message };
    }
}

module.exports = {
    initializeLocalSession,
    processLocalAudio,
    closeLocalSession,
    isLocalSessionActive,
    sendLocalText,
    sendLocalImage,
};
