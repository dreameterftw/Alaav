import { PollyClient, SynthesizeSpeechCommand } from '@aws-sdk/client-polly';

const client = new PollyClient({
  region: process.env.POLLY_REGION || process.env.BEDROCK_REGION,
});

const unavailableVoiceErrors = new Set([
  'EngineNotSupportedException',
  'LanguageNotSupportedException',
  'UnsupportedPlsLanguageException',
  'VoiceIdNotFoundException',
  'VoiceNotFoundException',
]);

export async function speak(text, lang, pollyClient = client) {
  if (!process.env.VOICE_ID) throw new Error('Polly is not configured');
  if (!['hi', 'en'].includes(lang)) throw new TypeError('Language must be hi or en');
  if (typeof text !== 'string' || !text.trim()) throw new TypeError('Text is required');

  let output;
  try {
    output = await pollyClient.send(
      new SynthesizeSpeechCommand({
        Engine: 'neural',
        LanguageCode: lang === 'hi' ? 'hi-IN' : 'en-IN',
        OutputFormat: 'mp3',
        Text: text.trim().slice(0, 300),
        VoiceId: process.env.VOICE_ID,
      }),
      { abortSignal: AbortSignal.timeout(15000) }
    );
  } catch (error) {
    if (error instanceof Error && unavailableVoiceErrors.has(error.name)) {
      return { error: 'audio_unavailable' };
    }
    throw error;
  }

  if (!output.AudioStream) throw new Error('Polly returned no audio');
  const chunks = [];
  for await (const chunk of output.AudioStream) chunks.push(Buffer.from(chunk));

  return { audioBase64: Buffer.concat(chunks).toString('base64'), mime: 'audio/mpeg' };
}
