// docs/VOICE_AND_LANGUAGE.md §5. Every provider returns the same shape; confidence stays null when
// the provider doesn't give one (never an invented number).
export type Transcription = { transcript: string; language?: string; confidence: number | null; provider: string };

export interface SpeechToTextProvider {
  readonly name: string;
  transcribe(input: { audio: Blob; preferredLanguage?: string }): Promise<Transcription>;
}

export class SpeechProviderUnavailable extends Error {}
