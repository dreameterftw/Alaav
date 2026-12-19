import test from 'node:test';
import assert from 'node:assert/strict';
import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime';
import { llm } from './bedrock.js';

test('logs Bedrock failures without logging request text', async () => {
  const previousModelId = process.env.MODEL_ID;
  const previousBedrockRegion = process.env.BEDROCK_REGION;
  const originalSend = BedrockRuntimeClient.prototype.send;
  const originalConsoleError = console.error;
  const inputText = 'private user message that must not be logged';
  const error = Object.assign(new Error('Access denied'), {
    name: 'AccessDeniedException',
  });
  const loggedLines = [];

  process.env.MODEL_ID = 'test-model';
  process.env.BEDROCK_REGION = 'ap-southeast-2';
  BedrockRuntimeClient.prototype.send = async function () {
    throw error;
  };
  console.error = (...args) => loggedLines.push(args);

  try {
    await assert.rejects(llm('system prompt', inputText), (actual) => actual === error);
    assert.deepEqual(loggedLines, [['bedrock', 'AccessDeniedException', 'Access denied']]);
    assert.equal(loggedLines.flat().join(' ').includes(inputText), false);
  } finally {
    BedrockRuntimeClient.prototype.send = originalSend;
    console.error = originalConsoleError;
    if (previousModelId === undefined) delete process.env.MODEL_ID;
    else process.env.MODEL_ID = previousModelId;
    if (previousBedrockRegion === undefined) delete process.env.BEDROCK_REGION;
    else process.env.BEDROCK_REGION = previousBedrockRegion;
  }
});
