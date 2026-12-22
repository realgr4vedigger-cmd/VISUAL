const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function midiToName(midi) {
  const name = NOTE_NAMES[midi % 12];
  const octave = Math.floor(midi / 12) - 1;
  return name + octave;
}

function freqToMidi(freq) {
  return Math.round(69 + 12 * Math.log2(freq / 440));
}

function detectPitch(buf, sampleRate, minFreq, maxFreq) {
  const minLag = Math.floor(sampleRate / maxFreq);
  const maxLag = Math.min(buf.length - 1, Math.floor(sampleRate / minFreq));

  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / buf.length);
  if (rms < 0.015) return { freq: 0, rms };

  let bestLag = -1;
  let bestCorr = 0;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    let normA = 0;
    let normB = 0;
    const len = buf.length - lag;

    for (let i = 0; i < len; i++) {
      corr += buf[i] * buf[i + lag];
      normA += buf[i] * buf[i];
      normB += buf[i + lag] * buf[i + lag];
    }

    const denom = Math.sqrt(normA * normB);
    const score = denom > 0 ? corr / denom : 0;
    if (score > bestCorr) {
      bestCorr = score;
      bestLag = lag;
    }
  }

  if (bestCorr < 0.65 || bestLag <= 0) return { freq: 0, rms };
  return { freq: sampleRate / bestLag, rms };
}

function extractBandNotes(samples, sampleRate, opts) {
  const { role, minFreq, maxFreq, bpm } = opts;
  const stepSize = Math.floor(sampleRate * 0.03);
  const winSize = Math.floor(sampleRate * 0.06);
  const secPerBeat = 60 / bpm;

  const rawNotes = [];
  let current = null;

  for (let pos = 0; pos + winSize < samples.length; pos += stepSize) {
    const slice = samples.subarray(pos, pos + winSize);
    const time = pos / sampleRate;
    const { freq, rms } = detectPitch(slice, sampleRate, minFreq, maxFreq);
    const midi = freq > 0 ? freqToMidi(freq) : -1;

    const isSameNote = current && midi === current.midi;
    const isAttack = current && rms > current.peakRms * 1.45;

    if (midi > 0 && isSameNote && !isAttack) {
      current.endTime = time + 0.03;
      current.peakRms = Math.max(current.peakRms, rms);
    } else {
      if (current && current.endTime - current.time >= 0.08) {
        rawNotes.push(current);
      }
      current = midi > 0 ? { midi, time, endTime: time + 0.03, peakRms: rms } : null;
    }
  }

  if (current && current.endTime - current.time >= 0.08) {
    rawNotes.push(current);
  }

  return rawNotes.map((n, idx) => {
    const totalBeats = n.time / secPerBeat;
    const bar = Math.floor(totalBeats / 4) + 1;
    const beat = Math.floor(totalBeats % 4) + 1;
    const sixteenth = Math.floor((totalBeats % 1) * 4) + 1;
    const vel = Math.min(1, Math.max(0.3, n.peakRms * 3.5));

    return {
      id: 'auto-' + role + '-' + idx + '-' + n.time.toFixed(2),
      name: midiToName(n.midi),
      midi: n.midi,
      time: n.time,
      duration: n.endTime - n.time,
      endTime: n.endTime,
      velocity: Number(vel.toFixed(2)),
      velocityRaw: Math.round(vel * 127),
      trackIndex: role === 'lead' ? 0 : 1,
      role,
      at: bar + '.' + beat + '.' + sixteenth,
      bar
    };
  });
}

export function extractMidiFromAudioBuffer(audioBuffer, bpm = 140, title = 'Audio Loop') {
  const sampleRate = audioBuffer.sampleRate;
  const raw = audioBuffer.getChannelData(0);

  const bassSignal = new Float32Array(raw.length);
  const leadSignal = new Float32Array(raw.length);
  const alpha = (2 * Math.PI * 210) / (sampleRate + 2 * Math.PI * 210);

  let low = 0;
  for (let i = 0; i < raw.length; i++) {
    low = low + alpha * (raw[i] - low);
    bassSignal[i] = low;
    leadSignal[i] = raw[i] - low;
  }

  const bassNotes = extractBandNotes(bassSignal, sampleRate, {
    role: 'bass',
    minFreq: 40,
    maxFreq: 210,
    bpm
  });

  const leadNotes = extractBandNotes(leadSignal, sampleRate, {
    role: 'lead',
    minFreq: 215,
    maxFreq: 1600,
    bpm
  });

  const allNotes = [...leadNotes, ...bassNotes].sort((a, b) => a.time - b.time);

  let minMidi = 127;
  let maxMidi = 0;
  allNotes.forEach((n) => {
    if (n.midi < minMidi) minMidi = n.midi;
    if (n.midi > maxMidi) maxMidi = n.midi;
  });

  if (allNotes.length === 0) {
    minMidi = 50;
    maxMidi = 72;
  }

  return {
    name: title,
    bpm,
    duration: audioBuffer.duration,
    notes: allNotes,
    pitchRange: { min: minMidi, max: maxMidi },
    secondsPerBeat: 60 / bpm,
    secondsPerBar: (60 / bpm) * 4
  };
}
