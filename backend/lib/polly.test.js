import test from 'node:test';
import assert from 'node:assert/strict';
import { speak } from './polly.js';

test('speak returns the unavailable response when Polly does not offer the voice', async () => {
  const previousVoiceId = process.env.VOICE_ID;
  process.env.VOICE_ID = 'missing-voice';
  const pollyClient = {
    async send() {
      const error = new Error('Voice not found');
      error.name = 'VoiceIdNotFoundException';
      throw error;
    },
  };

  try {
    assert.deepEqual(await speak('Hello', 'en', pollyClient), {
      error: 'audio_unavailable',
    });
  } finally {
    if (previousVoiceId === undefined) delete process.env.VOICE_ID;
    else process.env.VOICE_ID = previousVoiceId;
  }
});

test('speak rethrows Polly errors unrelated to the requested voice or language', async () => {
  const previousVoiceId = process.env.VOICE_ID;
  process.env.VOICE_ID = 'Kajal';
  const pollyClient = {
    async send() {
      throw new Error('Network unavailable');
    },
  };

  try {
    await assert.rejects(speak('Hello', 'en', pollyClient), /Network unavailable/);
  } finally {
    if (previousVoiceId === undefined) delete process.env.VOICE_ID;
    else process.env.VOICE_ID = previousVoiceId;
  }
});
