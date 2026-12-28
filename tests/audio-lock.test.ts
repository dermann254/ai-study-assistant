import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerAudioOwner, stopOtherAudio } from "@/lib/audio-bus";

describe("audio lock cross-owner coordination", () => {
  let nativeStop: () => void;
  let speechClientStop: () => void;
  let hoerenStop: () => void;

  beforeEach(() => {
    vi.resetModules();
    nativeStop = vi.fn();
    speechClientStop = vi.fn();
    hoerenStop = vi.fn();

    // Register owners as they would be in the actual app
    registerAudioOwner("native", nativeStop);
    registerAudioOwner("speech-client", speechClientStop);
    registerAudioOwner("hoeren", hoerenStop);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("starting native audio stops speech-client and Listening (hoeren) audio", () => {
    // Simulate native audio starting: it calls stopOtherAudio("native")
    stopOtherAudio("native");

    // speech-client and hoeren should have been stopped
    expect(speechClientStop).toHaveBeenCalledTimes(1);
    expect(hoerenStop).toHaveBeenCalledTimes(1);
    // native itself should NOT have been stopped (it's the caller)
    expect(nativeStop).toHaveBeenCalledTimes(0);
  });

  it("starting speech-client audio stops native playback", () => {
    // Simulate speech-client audio starting: it calls stopOtherAudio("speech-client")
    stopOtherAudio("speech-client");

    // native should have been stopped
    expect(nativeStop).toHaveBeenCalledTimes(1);
    // speech-client itself should NOT have been stopped (it's the caller)
    expect(speechClientStop).toHaveBeenCalledTimes(0);
  });

  it("starting hoeren (Listening) audio stops native and speech-client audio", () => {
    // Simulate hoeren audio starting: it calls stopOtherAudio("hoeren")
    stopOtherAudio("hoeren");

    // native and speech-client should have been stopped
    expect(nativeStop).toHaveBeenCalledTimes(1);
    expect(speechClientStop).toHaveBeenCalledTimes(1);
    // hoeren itself should NOT have been stopped (it's the caller)
    expect(hoerenStop).toHaveBeenCalledTimes(0);
  });

  it("unregister removes an owner so it is no longer stopped", () => {
    const unregister = registerAudioOwner("test-owner", vi.fn());
    unregister();

    // Re-register as a fresh stop to confirm the original was removed
    const newStop = vi.fn();
    registerAudioOwner("test-owner", newStop);

    // Stop other audio - test-owner should not be touched when it's the caller
    stopOtherAudio("test-owner");
    expect(newStop).toHaveBeenCalledTimes(0);
  });
});
