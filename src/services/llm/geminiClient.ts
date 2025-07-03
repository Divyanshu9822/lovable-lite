import { GoogleGenAI } from '@google/genai';
import { LLM_MODEL_NAME } from '../../config/constants';

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
  console.warn(
    'Gemini API key not found. Please set VITE_GEMINI_API_KEY in your environment variables.'
  );
}

/**
 * Singleton instance of the GoogleGenAI client
 */
const genAI = new GoogleGenAI({ apiKey: GEMINI_API_KEY || '' });

/**
 * Configuration options for generating content
 */
export interface GenerateContentOptions {
  systemInstruction: string;
  prompt: string;
  responseMimeType?: string;
  modelName?: string;
}

/**
 * Generates content using the Gemini API with the new SDK
 * @param options Configuration options for content generation
 * @returns Promise resolving to the generated text content
 */
export async function generateContent(options: GenerateContentOptions): Promise<string> {
  const {
    systemInstruction,
    prompt,
    responseMimeType = 'application/json',
    modelName = LLM_MODEL_NAME,
  } = options;

  if (!GEMINI_API_KEY) {
    throw new Error(
      'Please add your Gemini API key to the .env file. Get your API key from https://makersuite.google.com/app/apikey'
    );
  }

  try {
    const response = await genAI.models.generateContent({
      model: modelName,
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }],
        },
      ],
      config: {
        responseMimeType,
        systemInstruction: [{ text: systemInstruction }],
      },
    });

    return response.text || '';
  } catch (error) {
    console.error('Error calling Gemini API:', error);
    throw error;
  }
}

/**
 * Creates a reusable content generator with predefined system instruction
 * @param systemInstruction The system instruction to use for all generations
 * @returns Function that generates content with the predefined configuration
 */
export function createContentGenerator(systemInstruction: string) {
  return async (prompt: string): Promise<string> => {
    return generateContent({
      systemInstruction,
      prompt,
    });
  };
}

export { genAI };
