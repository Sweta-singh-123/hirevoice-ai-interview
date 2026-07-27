import type { AudioResponse, TextToSpeechInput, TextToSpeechProvider } from "./types";

/**
 * Mock TTS provider for development and testing.
 * Generates deterministic silence/tone WAV instead of synthesizing real audio.
 * Safe to use in production fallback when real TTS is unavailable.
 */
export class MockTextToSpeechProvider implements TextToSpeechProvider {
  name = "mock";

  isConfigured(): boolean {
    return true; // Always available as fallback
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async synthesizeSpeech(input: TextToSpeechInput): Promise<AudioResponse> {
    // Generate minimal WAV header + silence for testing
    // Duration: 3 seconds of silence (44.1kHz, mono, 16-bit)
    const sampleRate = 44100;
    const durationSeconds = 3;
    const samples = sampleRate * durationSeconds;
    const wavData = this.createSilenceWav(samples, sampleRate);

    return {
      audio: wavData,
      mimeType: "audio/wav",
      provider: "mock",
      durationMs: durationSeconds * 1000,
    };
  }

  private createSilenceWav(samples: number, sampleRate: number): ArrayBuffer {
    const numChannels = 1;
    const bytesPerSample = 2;
    const subChunk2Size = samples * numChannels * bytesPerSample;
    const chunkSize = 36 + subChunk2Size;

    const buffer = new ArrayBuffer(44 + subChunk2Size);
    const view = new DataView(buffer);

    // WAV header
    const writeString = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeString(0, "RIFF");
    view.setUint32(4, chunkSize, true);
    writeString(8, "WAVE");
    writeString(12, "fmt ");
    view.setUint32(16, 16, true); // fmt chunk size
    view.setUint16(20, 1, true); // PCM format
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numChannels * bytesPerSample, true); // byte rate
    view.setUint16(32, numChannels * bytesPerSample, true); // block align
    view.setUint16(34, 16, true); // bits per sample
    writeString(36, "data");
    view.setUint32(40, subChunk2Size, true);

    // Silence (zeros) in PCM data
    for (let i = 44; i < buffer.byteLength; i += 2) {
      view.setInt16(i, 0, true);
    }

    return buffer;
  }
}

export const mockTtsProvider = new MockTextToSpeechProvider();
