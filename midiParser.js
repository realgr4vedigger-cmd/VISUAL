import { Midi } from '@tonejs/midi';

export async function parseMidiFile(
  file,
  forcedRole = null,
  projectBpm = null
) {
  const arrayBuffer = await file.arrayBuffer();
  const midi = new Midi(arrayBuffer);

  const midiBpm =
    midi.header.tempos.length > 0
      ? Math.round(midi.header.tempos[0].bpm)
      : projectBpm || 140;

  const targetBpm = projectBpm || midiBpm;
  const timeScale = midiBpm / targetBpm;

  const secondsPerBeat = 60 / targetBpm;
  const secondsPerBar = secondsPerBeat * 4;
  const parsedNotes = [];
  let minMidi = 127;
  let maxMidi = 0;

  const activeTracks = midi.tracks.filter((track) => track.notes.length > 0);
  const trackIdxMap = { lead: 0, counter: 1, chords: 2, arp: 3, bass: 4 };

  activeTracks.forEach((track, trackIndex) => {
    let role = forcedRole;

    if (!role) {
      const lower = track.name.toLowerCase();
      if (
        lower.includes('bass') ||
        lower.includes('808') ||
        lower.includes('sub') ||
        trackIndex >= 4
      ) {
        role = 'bass';
      } else if (
        lower.includes('arp') ||
        lower.includes('pluck') ||
        lower.includes('fx') ||
        trackIndex === 3
      ) {
        role = 'arp';
      } else if (
        lower.includes('chord') ||
        lower.includes('pad') ||
        lower.includes('keys') ||
        trackIndex === 2
      ) {
        role = 'chords';
      } else if (
        lower.includes('counter') ||
        lower.includes('bell') ||
        trackIndex === 1
      ) {
        role = 'counter';
      } else {
        role = 'lead';
      }
    }

    track.notes.forEach((note) => {
      if (note.midi < minMidi) minMidi = note.midi;
      if (note.midi > maxMidi) maxMidi = note.midi;

      const scaledTime = note.time * timeScale;
      const scaledDuration = note.duration * timeScale;

      const totalBeats = scaledTime / secondsPerBeat;
      const bar = Math.floor(totalBeats / 4) + 1;
      const beat = Math.floor(totalBeats % 4) + 1;
      const sixteenth = Math.floor((totalBeats % 1) * 4) + 1;

      parsedNotes.push({
        id:
          role +
          '-' +
          trackIndex +
          '-' +
          note.midi +
          '-' +
          scaledTime.toFixed(3),
        name: note.name,
        midi: note.midi,
        time: scaledTime,
        duration: scaledDuration,
        endTime: scaledTime + scaledDuration,
        velocity: Number(note.velocity.toFixed(2)),
        velocityRaw: Math.round(note.velocity * 127),
        trackIndex: trackIdxMap[role] ?? 0,
        role,
        at: bar + '.' + beat + '.' + sixteenth,
        bar,
      });
    });
  });

  parsedNotes.sort((a, b) => a.time - b.time);

  return {
    name: midi.name || file.name.replace(/\.mid$/i, ''),
    bpm: targetBpm,
    duration: midi.duration * timeScale,
    notes: parsedNotes,
    pitchRange: { min: minMidi, max: maxMidi },
    secondsPerBeat,
    secondsPerBar,
  };
}
