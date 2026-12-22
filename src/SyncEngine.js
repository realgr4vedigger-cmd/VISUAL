export class AudioMidiSyncEngine {
  constructor() {
    this.audioCtx = null;
    this.audioBuffer = null;
    this.sourceNode = null;
    this.streamDest = null;
    this.midiData = null;
    this.isPlaying = false;
    this.isRecording = false;
    this.startTime = 0;
    this.pauseOffset = 0;
    this.syncOffsetMs = 0; // Ручной сдвиг в миллисекундах (+ вперед, - назад)
    this.loop = true;
    this.rafId = null;
    this.recTimerId = null;
    this.onFrame = null;
  }

  initContext() {
    if (!this.audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AudioCtx();
      this.streamDest = this.audioCtx.createMediaStreamDestination();
    }
  }

  async loadWav(file) {
    this.initContext();
    const arrayBuffer = await file.arrayBuffer();
    this.audioBuffer = await this.audioCtx.decodeAudioData(arrayBuffer);
    this.pauseOffset = 0;
  }

  getAudioTrack() {
    this.initContext();
    const tracks = this.streamDest.stream.getAudioTracks();
    return tracks.length > 0 ? tracks[0] : null;
  }

  setMidiData(parsedMidi) {
    this.midiData = parsedMidi;
  }

  setSyncOffset(ms) {
    this.syncOffsetMs = ms;
    if (!this.isPlaying && this.onFrame) {
      this.onFrame(this.getFrameState(this.pauseOffset));
    }
  }

  setRecordingMode(active) {
    this.isRecording = active;
    if (this.isPlaying) {
      this.stopTimers();
      this.startRenderLoop();
    }
  }

  stopTimers() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.recTimerId) {
      clearInterval(this.recTimerId);
      this.recTimerId = null;
    }
  }

  play() {
    if (!this.audioBuffer || this.isPlaying) return;
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }

    this.sourceNode = this.audioCtx.createBufferSource();
    this.sourceNode.buffer = this.audioBuffer;
    this.sourceNode.loop = this.loop;

    this.sourceNode.connect(this.audioCtx.destination);
    this.sourceNode.connect(this.streamDest);

    this.startTime = this.audioCtx.currentTime - this.pauseOffset;
    this.sourceNode.start(0, this.pauseOffset);
    this.isPlaying = true;
    this.startRenderLoop();
  }

  pause() {
    if (!this.isPlaying) return;
    this.sourceNode.stop();
    this.sourceNode.disconnect();
    this.pauseOffset = this.getCurrentTime();
    this.isPlaying = false;
    this.stopTimers();
  }

  stop() {
    if (this.isPlaying) {
      this.sourceNode.stop();
      this.sourceNode.disconnect();
    }
    this.isPlaying = false;
    this.pauseOffset = 0;
    this.stopTimers();
    if (this.onFrame) this.onFrame(this.getFrameState(0));
  }

  getCurrentTime() {
    const offsetSec = this.syncOffsetMs / 1000;
    if (!this.isPlaying) return Math.max(0, this.pauseOffset + offsetSec);

    const elapsed = this.audioCtx.currentTime - this.startTime + offsetSec;
    const duration = this.audioBuffer.duration;
    if (this.loop) {
      return ((elapsed % duration) + duration) % duration;
    }
    return Math.max(0, Math.min(elapsed, duration));
  }

  getFrameState(currentTime) {
    if (!this.midiData) {
      return { currentTime, activeNotes: [], transportPos: '1.1.1' };
    }
    const { notes, secondsPerBeat } = this.midiData;

    const activeNotes = notes.filter(
      n => currentTime >= n.time && currentTime <= n.endTime
    );

    const totalBeats = currentTime / secondsPerBeat;
    const bar = Math.floor(totalBeats / 4) + 1;
    const beat = Math.floor(totalBeats % 4) + 1;
    const sixteenth = Math.floor((totalBeats % 1) * 4) + 1;

    return {
      currentTime,
      transportPos: bar + '.' + beat + '.' + sixteenth,
      activeNotes,
      allNotes: notes
    };
  }

  startRenderLoop() {
    this.stopTimers();
    const renderTick = () => {
      if (!this.isPlaying) return;
      const currentTime = this.getCurrentTime();
      const frameState = this.getFrameState(currentTime);
      if (this.onFrame) this.onFrame(frameState);
    };

    if (this.isRecording) {
      this.recTimerId = setInterval(renderTick, 1000 / 60);
    } else {
      const rafTick = () => {
        if (!this.isPlaying) return;
        renderTick();
        this.rafId = requestAnimationFrame(rafTick);
      };
      this.rafId = requestAnimationFrame(rafTick);
    }
  }
}
