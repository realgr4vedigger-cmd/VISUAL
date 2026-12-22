import { Muxer, ArrayBufferTarget } from 'mp4-muxer';

async function normalizeAudioBuffer(audioBuffer, targetSampleRate) {
  const targetChannels = 2;
  const targetLength = Math.ceil(audioBuffer.duration * targetSampleRate);

  const offlineCtx = new OfflineAudioContext(
    targetChannels,
    targetLength,
    targetSampleRate
  );

  const source = offlineCtx.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(offlineCtx.destination);
  source.start(0);

  return await offlineCtx.startRendering();
}

export async function exportVideo60Fps({
  canvas,
  engine,
  renderAtTime,
  onProgress,
}) {
  const fps = 60;
  const width = canvas.width;
  const height = canvas.height;

  let duration = 4;
  if (engine.audioBuffer) {
    duration = engine.audioBuffer.duration;
  } else if (engine.midiData && engine.midiData.duration > 0) {
    duration = engine.midiData.duration;
  }

  const totalFrames = Math.ceil(duration * fps);
  let hasAudio = Boolean(engine.audioBuffer);
  let audioConfig = null;
  let muxerAudioCodec = 'opus';

  // Проверяем поддержку Opus (работает везде на Windows) или AAC
  if (hasAudio && typeof AudioEncoder !== 'undefined') {
    const candidates = new Array(
      { encoder: 'opus', muxer: 'opus', rate: 48000, bitrate: 256000 },
      { encoder: 'mp4a.40.2', muxer: 'aac', rate: 48000, bitrate: 256000 },
      { encoder: 'mp4a.40.2', muxer: 'aac', rate: 44100, bitrate: 256000 }
    );

    for (const item of candidates) {
      const cfg = {
        codec: item.encoder,
        numberOfChannels: 2,
        sampleRate: item.rate,
        bitrate: item.bitrate,
      };
      const support = await AudioEncoder.isConfigSupported(cfg);
      if (support.supported) {
        audioConfig = cfg;
        muxerAudioCodec = item.muxer;
        break;
      }
    }

    if (!audioConfig) {
      hasAudio = false;
    }
  }

  const muxerOptions = {
    target: new ArrayBufferTarget(),
    video: {
      codec: 'avc',
      width,
      height,
    },
    firstTimestampBehavior: 'offset',
    fastStart: 'in-memory',
  };

  if (hasAudio && audioConfig) {
    muxerOptions.audio = {
      codec: muxerAudioCodec,
      numberOfChannels: audioConfig.numberOfChannels,
      sampleRate: audioConfig.sampleRate,
    };
  }

  const muxer = new Muxer(muxerOptions);

  // 1. Видеокодер H.264 (ровно 60 FPS)
  let videoCodec = 'avc1.640034';
  const vSupport = await VideoEncoder.isConfigSupported({
    codec: videoCodec,
    width,
    height,
    bitrate: 35000000,
    framerate: fps,
  });
  if (!vSupport.supported) {
    videoCodec = 'avc1.4d0034';
  }

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => console.error('VideoEncoder error:', e),
  });

  videoEncoder.configure({
    codec: videoCodec,
    width,
    height,
    bitrate: 35000000,
    framerate: fps,
  });

  // 2. Кодируем аудиодорожку
  if (hasAudio && audioConfig) {
    const cleanBuf = await normalizeAudioBuffer(
      engine.audioBuffer,
      audioConfig.sampleRate
    );
    const channels = 2;
    const sampleRate = audioConfig.sampleRate;

    const audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (e) => console.error('AudioEncoder error:', e),
    });

    audioEncoder.configure(audioConfig);

    const totalSamples = cleanBuf.length;
    const chunkSize = 960; // Ровно 20 мс при 48kHz (идеально для Opus и AAC)

    for (let offset = 0; offset < totalSamples; offset += chunkSize) {
      const length = Math.min(chunkSize, totalSamples - offset);
      const planarData = new Float32Array(length * channels);

      for (let ch = 0; ch < channels; ch++) {
        const channelSlice = cleanBuf
          .getChannelData(ch)
          .subarray(offset, offset + length);
        planarData.set(channelSlice, ch * length);
      }

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate,
        numberOfFrames: length,
        numberOfChannels: channels,
        timestamp: Math.round((offset / sampleRate) * 1000000),
        data: planarData,
      });

      audioEncoder.encode(audioData);
      audioData.close();
    }

    await audioEncoder.flush();
    audioEncoder.close();
  }

  // 3. Покадровый рендер ровно 60 FPS
  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    const timeSec = frameIdx / fps;
    const timestampUs = Math.round(timeSec * 1000000);
    const durationUs = Math.round((1 / fps) * 1000000);

    renderAtTime(timeSec);

    const frame = new VideoFrame(canvas, {
      timestamp: timestampUs,
      duration: durationUs,
    });

    const isKeyFrame = frameIdx % 60 === 0;
    videoEncoder.encode(frame, { keyFrame: isKeyFrame });
    frame.close();

    if (videoEncoder.encodeQueueSize > 5) {
      await videoEncoder.flush();
    }
    if (frameIdx % 10 === 0 && onProgress) {
      onProgress(Math.round((frameIdx / totalFrames) * 100));
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  await videoEncoder.flush();
  videoEncoder.close();
  muxer.finalize();

  const { buffer } = muxer.target;
  return new Blob([buffer], { type: 'video/mp4' });
}
