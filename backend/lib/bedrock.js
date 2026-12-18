import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';

const client = new BedrockRuntimeClient({ region: process.env.BEDROCK_REGION });

export async function llm(system, user, { maxTokens = 400 } = {}) {
  if (!process.env.MODEL_ID || !process.env.BEDROCK_REGION) {
    throw new Error('Bedrock is not configured');
  }

  const output = await client.send(
    new ConverseCommand({
      modelId: process.env.MODEL_ID,
      system: [{ text: system }],
      messages: [{ role: 'user', content: [{ text: user }] }],
      inferenceConfig: { maxTokens, temperature: 0.2 },
    }),
    { abortSignal: AbortSignal.timeout(15000) }
  );
  const text = output.output?.message?.content?.find((item) => typeof item.text === 'string')?.text;
  if (typeof text !== 'string' || !text.trim()) {
    throw new Error('Bedrock returned an empty response');
  }
  return text;
}
