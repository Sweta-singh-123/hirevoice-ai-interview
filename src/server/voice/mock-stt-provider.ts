import type { SpeechToTextInput, SpeechToTextProvider, TranscriptionResult } from "./stt-types";

/**
 * Mock Speech-to-Text provider for development and testing.
 * Returns deterministic transcripts based on audio duration.
 * Always available as fallback when real STT is unavailable.
 *
 * This is clearly marked as a mock for transparency.
 */
export class MockSpeechToTextProvider implements SpeechToTextProvider {
  name = "mock";

  isConfigured(): boolean {
    return true; // Always available as fallback
  }

  async transcribeAudio(input: SpeechToTextInput): Promise<TranscriptionResult> {
    // Simulate processing time based on audio length
    const audioLengthSeconds = input.audio.byteLength / 44100 / 2; // Rough estimate
    const processingMs = Math.min(audioLengthSeconds * 200, 2000);

    await new Promise((resolve) => setTimeout(resolve, processingMs));

    // Generate deterministic transcript based on audio size
    const transcript = this.generateDeterministicTranscript(input.audio.byteLength);

    return {
      transcript,
      provider: "mock",
      language: input.language,
      confidence: 0.95, // Mock confidence score
      durationMs: Math.round(audioLengthSeconds * 1000),
    };
  }

  private generateDeterministicTranscript(audioLength: number): string {
    // Use audio length to deterministically generate a transcript for testing
    // This ensures consistent output for testing without requiring a real server
    const responses = [
      "I have five years of experience in full-stack development.",
      "My background includes working with React, Node.js, and PostgreSQL.",
      "I enjoy solving complex problems and mentoring junior developers.",
      "I contributed to several open-source projects in my spare time.",
      "I'm looking for a role where I can grow and take on more responsibility.",
      "I've led a team of three developers for the past two years.",
      "I'm proficient in Python, JavaScript, and Go.",
      "I have strong communication and collaboration skills.",
      "I'm passionate about writing clean, maintainable code.",
      "I have experience with cloud platforms like AWS and Google Cloud.",
    ];

    // Use a simple hash of the audio length to select a response
    const index = Math.abs(audioLength) % responses.length;
    return responses[index];
  }
}

export const mockSttProvider = new MockSpeechToTextProvider();
