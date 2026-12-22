import './style.css';
import { parseMidiFile } from './midiParser.js';
import { AudioMidiSyncEngine } from './SyncEngine.js';
import { exportVideo60Fps } from './offlineExporter.js';

const canvas = document.getElementById('visualizerCanvas');
const ctx = canvas.getContext('2d');
const engine = new AudioMidiSyncEngine();
const TRIBUTE_LINK = 'https://t.me/tribute/app?startapp=s1gZM';

const tg =
  window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
if (tg) {
  tg.ready();
  tg.expand();
}

const currentUserId =
  tg && tg.initDataUnsafe && tg.initDataUnsafe.user
    ? tg.initDataUnsafe.user.id
    : null;

let hasProAccess = false;

async function checkSubscription() {
  const isLocalDev = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
  const uid = currentUserId || tgUser?.id;

  if (!uid) {
    hasProAccess = isLocalDev;
    return hasProAccess;
  }

  try {
    const res = await fetch('/api/check-sub?userId=' + uid);
    const data = await res.json();
    hasProAccess = Boolean(data.isPro);
    return hasProAccess;
  } catch (e) {
    hasProAccess = false;
    return false;
  }
}

// Проверяем подписку сразу при открытии приложения
checkSubscription();

// Обработчики кнопок окна оплаты
const paywallModal = document.getElementById('paywallModal');
if (paywallModal) {
  document.getElementById('buyTributeBtn').addEventListener('click', () => {
    if (tg) tg.openTelegramLink(TRIBUTE_LINK);
    else window.open(TRIBUTE_LINK, '_blank');
  });

  document
    .getElementById('recheckSubBtn')
    .addEventListener('click', async () => {
      const btn = document.getElementById('recheckSubBtn');
      btn.textContent = 'Проверяем...';
      const ok = await checkSubscription();
      if (ok) {
        paywallModal.classList.remove('active');
        document.getElementById('recStatus').textContent =
          'PRO-доступ активен!';
      } else {
        btn.textContent = 'Подписка пока не найдена. Повторить';
      }
    });

  document.getElementById('closePaywallBtn').addEventListener('click', () => {
    paywallModal.classList.remove('active');
  });
}
const state = {
  title: 'SWAMPGODS',
  bpm: 140,
  musicalKey: 'Bm',
  currentTime: 0,
  transportPos: '1.1.1',
  activeNotes: [],
  notes: [
    {
      id: '1',
      name: 'D#4',
      midi: 63,
      time: 0.0,
      duration: 0.4,
      endTime: 0.4,
      velocity: 0.85,
      velocityRaw: 108,
      role: 'lead',
      at: '1.1.1',
      bar: 1,
    },
    {
      id: '2',
      name: 'E4',
      midi: 64,
      time: 0.5,
      duration: 0.25,
      endTime: 0.75,
      velocity: 0.79,
      velocityRaw: 100,
      role: 'lead',
      at: '1.2.1',
      bar: 1,
    },
    {
      id: '3',
      name: 'B2',
      midi: 47,
      time: 0.0,
      duration: 1.5,
      endTime: 1.5,
      velocity: 0.9,
      velocityRaw: 115,
      role: 'bass',
      at: '1.1.1',
      bar: 1,
    },
    {
      id: '4',
      name: 'G#4',
      midi: 68,
      time: 0.85,
      duration: 0.3,
      endTime: 1.15,
      velocity: 0.82,
      velocityRaw: 104,
      role: 'lead',
      at: '1.3.1',
      bar: 1,
    },
    {
      id: '5',
      name: 'F#4',
      midi: 66,
      time: 1.25,
      duration: 0.45,
      endTime: 1.7,
      velocity: 0.76,
      velocityRaw: 96,
      role: 'lead',
      at: '1.4.1',
      bar: 1,
    },
    {
      id: '6',
      name: 'E2',
      midi: 40,
      time: 1.6,
      duration: 1.8,
      endTime: 3.4,
      velocity: 0.92,
      velocityRaw: 117,
      role: 'bass',
      at: '2.1.1',
      bar: 2,
    },
    {
      id: '7',
      name: 'D#4',
      midi: 63,
      time: 1.85,
      duration: 0.35,
      endTime: 2.2,
      velocity: 0.88,
      velocityRaw: 112,
      role: 'lead',
      at: '2.1.3',
      bar: 2,
    },
    {
      id: '8',
      name: 'C#4',
      midi: 61,
      time: 2.35,
      duration: 0.5,
      endTime: 2.85,
      velocity: 0.81,
      velocityRaw: 103,
      role: 'lead',
      at: '2.2.3',
      bar: 2,
    },
  ],
  pitchRange: { min: 40, max: 68 },
};

const roleColors = {
  lead: { active: '#dc2626', normal: '#ef4444' },
  counter: { active: '#059669', normal: '#10b981' },
  chords: { active: '#7c3aed', normal: '#8b5cf6' },
  arp: { active: '#d97706', normal: '#f59e0b' },
  bass: { active: '#2563eb', normal: '#60a5fa' },
};

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function renderFrame() {
  const W = 1080;
  const H = 1920;

  ctx.save();
  ctx.scale(2, 2);

  ctx.fillStyle = '#efefef';
  ctx.fillRect(0, 0, W, H);

  const cardX = 28;
  const cardY = 85;
  const cardW = W - 56;
  const cardH = 1750;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.14)';
  ctx.shadowBlur = 45;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#ffffff';
  roundRect(cardX, cardY, cardW, cardH, 28);
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(cardX, cardY, cardW, cardH, 28);
  ctx.clip();

  const topBarH = 82;
  ctx.fillStyle = '#f8f9fa';
  ctx.fillRect(cardX, cardY, cardW, topBarH);

  ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((color, i) => {
    ctx.beginPath();
    ctx.arc(cardX + 38 + i * 26, cardY + 41, 8, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  });

  const urlX = cardX + 125;
  const urlW = cardW - 155;
  ctx.fillStyle = '#eef0f2';
  roundRect(urlX, cardY + 19, urlW, 44, 22);
  ctx.fill();

  ctx.fillStyle = '#374151';
  ctx.font = '500 21px Inter, sans-serif';
  const urlStr = 'localhost:5173/' + state.title;
  ctx.fillText(urlStr.slice(0, 52), urlX + 24, cardY + 48);

  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(cardX, cardY + topBarH, cardW, 2);

  const headerY = cardY + topBarH + 68;
  ctx.fillStyle = '#111827';
  ctx.font = 'italic 66px "Instrument Serif", Georgia, serif';
  ctx.fillText(state.title.slice(0, 34), cardX + 40, headerY);

  ctx.fillStyle = '#6b7280';
  ctx.font = '500 24px Inter, sans-serif';
  ctx.fillText(
    state.bpm + ' BPM · ' + state.musicalKey,
    cardX + 42,
    headerY + 38
  );

  const rollY = headerY + 95;
  const rollH = 960;
  const playheadX = cardX + 280;
  const pixelsPerSecond = 260 * (state.bpm / 140);

  const secPerBar = (60 / state.bpm) * 4;
  const firstVisibleBar = Math.floor((state.currentTime - 1.5) / secPerBar);

  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 2;
  for (let b = firstVisibleBar; b < firstVisibleBar + 7; b++) {
    const bx =
      playheadX + (b * secPerBar - state.currentTime) * pixelsPerSecond;
    if (bx >= cardX && bx <= cardX + cardW) {
      ctx.beginPath();
      ctx.moveTo(bx, rollY);
      ctx.lineTo(bx, rollY + rollH);
      ctx.stroke();
    }
  }

  // Динамический авто-зум по вертикали (как Ctrl+4 в FL Studio Piano Roll)
  const minMidi =
    state.pitchRange.min <= state.pitchRange.max ? state.pitchRange.min : 48;
  const maxMidi =
    state.pitchRange.min <= state.pitchRange.max ? state.pitchRange.max : 72;
  const centerMidi = (minMidi + maxMidi) / 2;

  // Добавляем по 2 полутона воздуха сверху и снизу от крайних нот
  const totalSemitones = Math.max(14, maxMidi - minMidi + 4);
  const usableRollH = rollH - 48; // Оставляем отступы от рамок окна

  // Вычисляем шаг на полутон так, чтобы влезли все задействованные октавы (от 6px до 22px)
  const pxPerSemitone = Math.max(6, Math.min(22, usableRollH / totalSemitones));
  const noteH = Math.max(10, Math.min(24, pxPerSemitone * 1.25));
  const rollCenterY = rollY + rollH / 2;

  // Горизонтальная сетка полутонов под текущий масштаб
  const halfVisibleSemitones = Math.ceil(rollH / 2 / pxPerSemitone);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 1;
  for (
    let m = Math.floor(centerMidi - halfVisibleSemitones);
    m <= Math.ceil(centerMidi + halfVisibleSemitones);
    m++
  ) {
    const lineY = rollCenterY - (m - centerMidi) * pxPerSemitone;
    if (lineY >= rollY + 10 && lineY <= rollY + rollH - 10) {
      ctx.beginPath();
      ctx.moveTo(cardX + 16, lineY);
      ctx.lineTo(cardX + cardW - 16, lineY);
      ctx.stroke();
    }
  }

  let inspectedNote = null;
  const calloutBadges = []; // Очередь выносных бейджей для тонких и коротких нот

  const layerStyle = {
    bass: { z: 1, padY: 0, alpha: 0.32, stroke: true },
    chords: { z: 2, padY: 1, alpha: 0.36, stroke: true },
    counter: { z: 3, padY: 3.5, alpha: 0.92, stroke: false },
    arp: { z: 4, padY: 4.5, alpha: 0.95, stroke: false },
    lead: { z: 5, padY: 5.5, alpha: 1.0, stroke: false },
  };

  const sortedNotes = [...state.notes].sort((a, b) => {
    const za = (layerStyle[a.role] || layerStyle.lead).z;
    const zb = (layerStyle[b.role] || layerStyle.lead).z;
    return za - zb;
  });

  sortedNotes.forEach((note) => {
    const nx = playheadX + (note.time - state.currentTime) * pixelsPerSecond;
    const nw = Math.max(20, note.duration * pixelsPerSecond);
    if (nx + nw < cardX || nx > cardX + cardW) return;

    const style = layerStyle[note.role] || layerStyle.lead;
    const maxPad = Math.max(0, (noteH - 7) / 2);
    const padY = Math.min(style.padY, maxPad);

    const drawH = noteH - padY * 2;
    const ny =
      rollCenterY - (note.midi - centerMidi) * pxPerSemitone - drawH / 2;

    const isActive =
      state.currentTime >= note.time && state.currentTime <= note.endTime;
    if (isActive && (!inspectedNote || note.role === 'lead')) {
      inspectedNote = { ...note, x: nx, y: ny, w: nw, h: drawH };
    }

    const palette = roleColors[note.role] || roleColors.lead;
    const fillColor = isActive ? palette.active : palette.normal;

    ctx.save();
    ctx.globalAlpha = isActive ? Math.min(1, style.alpha + 0.25) : style.alpha;
    ctx.fillStyle = fillColor;

    roundRect(nx, ny, nw, drawH, drawH / 2);
    ctx.fill();

    if (style.stroke) {
      ctx.globalAlpha = isActive ? 0.95 : 0.65;
      ctx.strokeStyle = fillColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();

    if (isActive) {
      const hasHigherOverlap = sortedNotes.some(
        (other) =>
          other.id !== note.id &&
          other.midi === note.midi &&
          state.currentTime >= other.time &&
          state.currentTime <= other.endTime &&
          (layerStyle[other.role]?.z || 5) > style.z
      );

      if (!hasHigherOverlap) {
        // Если нота достаточно толстая и длинная — пишем внутри капсулы
        if (drawH >= 15 && nw >= 54) {
          ctx.fillStyle = '#ffffff';
          const fontSize = Math.max(10, Math.min(14, Math.round(drawH * 0.72)));
          ctx.font = '600 ' + fontSize + 'px "JetBrains Mono", monospace';
          const labelX = Math.max(
            nx + 8,
            Math.min(playheadX + 6, nx + nw - 34)
          );
          const labelY = ny + drawH / 2 + fontSize * 0.35;
          ctx.fillText(note.name, labelX, labelY);
        } else {
          // Если нота тонкая или короткая — отправляем в очередь выносных бейджей слева от плейхеда
          calloutBadges.push({
            name: note.name,
            role: note.role,
            color: palette.active,
            targetY: ny + drawH / 2,
          });
        }
      }
    }
  });

  // Отрисовка выносных бейджей-флажков для тонких нот слева от плейхеда
  if (calloutBadges.length > 0) {
    // Сортируем сверху вниз по высоте
    calloutBadges.sort((a, b) => a.targetY - b.targetY);

    const badgeH = 22;
    const minGap = 25;

    // Разводим бейджи по вертикали, если ноты стоят слишком близко друг к другу
    for (let i = 1; i < calloutBadges.length; i++) {
      if (calloutBadges[i].targetY - calloutBadges[i - 1].targetY < minGap) {
        calloutBadges[i].targetY = calloutBadges[i - 1].targetY + minGap;
      }
    }

    calloutBadges.forEach((b) => {
      ctx.font = '600 13px "JetBrains Mono", monospace';
      const textW = ctx.measureText(b.name).width;
      const badgeW = textW + 16;
      const bx = playheadX - badgeW - 14;
      const by = Math.max(
        rollY + 14,
        Math.min(rollY + rollH - badgeH - 14, b.targetY - badgeH / 2)
      );

      // Тонкая выносная линия от бейджа к самой ноте на плейхеде
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(bx + badgeW, by + badgeH / 2);
      ctx.lineTo(playheadX, by + badgeH / 2);
      ctx.stroke();

      // Точка-маркер на самом плейхеде
      ctx.beginPath();
      ctx.arc(playheadX, by + badgeH / 2, 3, 0, Math.PI * 2);
      ctx.fillStyle = b.color;
      ctx.fill();

      // Белая плашка бейджа с цветной рамкой
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.1)';
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#ffffff';
      roundRect(bx, by, badgeW, badgeH, 6);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = b.color;
      ctx.lineWidth = 1.5;
      roundRect(bx, by, badgeW, badgeH, 6);
      ctx.stroke();

      // Текст ноты внутри бейджа
      ctx.fillStyle = '#111827';
      ctx.fillText(b.name, bx + 8, by + 15);
    });
  }
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(playheadX, rollY + 10, 3, rollH - 20);
  if (inspectedNote) {
    const { x, y, w, h, role } = inspectedNote;
    ctx.fillStyle = 'rgba(246, 178, 107, 0.35)';
    ctx.fillRect(x - 10, y - 8, w + 20, h + 16);

    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);

    const sizeLabel = Math.round(w) + ' × ' + Math.round(h);
    const tipText = 'div.note.' + role + '  ' + sizeLabel;
    ctx.font = '500 18px "JetBrains Mono", monospace';
    const tipW = ctx.measureText(tipText).width + 20;
    const tipX = Math.max(
      cardX + 20,
      Math.min(x - 10, cardX + cardW - tipW - 20)
    );
    const tipY = rollY - 12;

    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.12)';
    ctx.shadowBlur = 10;
    roundRect(tipX, tipY - 28, tipW, 32, 6);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = '#e5e7eb';
    ctx.strokeRect(tipX, tipY - 28, tipW, 32);

    ctx.fillStyle = '#7e22ce';
    ctx.fillText('div.note.' + role, tipX + 10, tipY - 7);
    ctx.fillStyle = '#6b7280';
    const roleW = ctx.measureText('div.note.' + role + '  ').width;
    ctx.fillText(sizeLabel, tipX + 10 + roleW, tipY - 7);
  }

  // Нижняя панель: 3 независимых окна (CHORD | INTERVAL | HARMONY)
  const devY = rollY + rollH + 6;
  const devH = cardY + cardH - devY;

  ctx.fillStyle = '#f4f5f7';
  ctx.fillRect(cardX, devY, cardW, devH);
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(cardX, devY, cardW, 2);

  // Собираем уникальные звучащие ноты, отсортированные снизу вверх
  const uniqueActive = [];
  const seenMidi = new Set();
  [...state.activeNotes]
    .sort((a, b) => a.midi - b.midi)
    .forEach((n) => {
      if (!seenMidi.has(n.midi)) {
        seenMidi.add(n.midi);
        uniqueActive.push(n);
      }
    });

  const intervalNames = {
    0: 'Unison',
    1: 'Minor 2nd',
    2: 'Major 2nd',
    3: 'Minor 3rd',
    4: 'Major 3rd',
    5: 'Perfect 4th',
    6: 'Tritone',
    7: 'Perfect 5th',
    8: 'Minor 6th',
    9: 'Major 6th',
    10: 'Minor 7th',
    11: 'Major 7th',
    12: 'Octave',
    13: 'Minor 9th',
    14: 'Major 9th',
    15: 'Minor 10th',
    16: 'Major 10th',
    17: 'Perfect 11th',
    19: 'Perfect 12th',
    24: 'Double Oct',
  };

  const shortInterval = {
    0: 'P1',
    1: 'm2',
    2: 'M2',
    3: 'm3',
    4: 'M3',
    5: 'P4',
    6: 'TT',
    7: 'P5',
    8: 'm6',
    9: 'M6',
    10: 'm7',
    11: 'M7',
    12: 'P8',
    13: 'm9',
    14: 'M9',
    15: 'm10',
    16: 'M10',
    17: 'P11',
    19: 'P12',
    24: 'P15',
  };

  function analyzeChordWithInversion(notesArr) {
    if (notesArr.length === 0) return { symbol: '—', sub: 'Waiting signal' };
    if (notesArr.length === 1) {
      const hz = (440 * Math.pow(2, (notesArr[0].midi - 69) / 12)).toFixed(0);
      return { symbol: notesArr[0].name, sub: 'Mono · ' + hz + ' Hz' };
    }
    if (notesArr.length === 2) {
      const root = notesArr[0].name.replace(/[0-9-]/g, '');
      return { symbol: root + '5 / Dyad', sub: 'Two-voice shell' };
    }

    const chordTemplates = [
      { pcs: '0,4,7', sym: '', title: 'Major Triad' },
      { pcs: '0,3,7', sym: 'm', title: 'Minor Triad' },
      { pcs: '0,3,6', sym: 'dim', title: 'Diminished' },
      { pcs: '0,4,8', sym: 'aug', title: 'Augmented' },
      { pcs: '0,2,7', sym: 'sus2', title: 'Suspended 2nd' },
      { pcs: '0,5,7', sym: 'sus4', title: 'Suspended 4th' },
      { pcs: '0,4,7,11', sym: 'maj7', title: 'Major 7th' },
      { pcs: '0,3,7,10', sym: 'm7', title: 'Minor 7th' },
      { pcs: '0,4,7,10', sym: '7', title: 'Dominant 7th' },
      { pcs: '0,3,6,10', sym: 'm7b5', title: 'Half-Dim 7th' },
      { pcs: '0,3,6,9', sym: 'dim7', title: 'Diminished 7th' },
      { pcs: '0,2,3,7', sym: 'm(add9)', title: 'Minor Add 9' },
      { pcs: '0,2,4,7', sym: 'add9', title: 'Major Add 9' },
      { pcs: '0,2,3,7,10', sym: 'm9', title: 'Minor 9th' },
      { pcs: '0,2,4,7,11', sym: 'maj9', title: 'Major 9th' },
    ];

    const bassNoteName = notesArr[0].name.replace(/[0-9-]/g, '');
    const uniquePcs = [
      ...new Set(notesArr.map((n) => ((n.midi % 12) + 12) % 12)),
    ];

    // Перебираем возможные тоники (включая обращения, если бас не тоника)
    for (let i = 0; i < notesArr.length; i++) {
      const candidateRootMidi = notesArr[i].midi;
      const candidateRootName = notesArr[i].name.replace(/[0-9-]/g, '');
      const rel = [
        ...new Set(
          uniquePcs.map((pc) => (pc - (candidateRootMidi % 12) + 12) % 12)
        ),
      ]
        .sort((a, b) => a - b)
        .join(',');

      const found = chordTemplates.find((t) => t.pcs === rel);
      if (found) {
        const slash =
          candidateRootName !== bassNoteName ? '/' + bassNoteName : '';
        return {
          symbol: candidateRootName + found.sym + slash,
          sub: found.title + (slash ? ' (Inv)' : ''),
        };
      }
    }

    return {
      symbol: bassNoteName + ' Cluster',
      sub: uniqueActive.length + '-note voicing',
    };
  }

  // Геометрия 3 колонок
  const padX = 28;
  const gap = 16;
  const boxTop = devY + 20;
  const boxH = devH - 62;
  const boxW = (cardW - padX * 2 - gap * 2) / 3;

  function drawModuleBox(idx, headerText, accentColor) {
    const bx = cardX + padX + idx * (boxW + gap);
    ctx.fillStyle = '#ffffff';
    roundRect(bx, boxTop, boxW, boxH, 16);
    ctx.fill();

    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Цветной индикатор-точка и заголовок модуля
    ctx.beginPath();
    ctx.arc(bx + 20, boxTop + 26, 5, 0, Math.PI * 2);
    ctx.fillStyle = uniqueActive.length > 0 ? accentColor : '#d1d5db';
    ctx.fill();

    ctx.fillStyle = '#6b7280';
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText(headerText, bx + 33, boxTop + 31);

    return bx;
  }

  // --- ОКНО 1: CHORD ANALYZER ---
  const b1x = drawModuleBox(0, 'CHORD', '#8b5cf6');
  const chordInfo = analyzeChordWithInversion(uniqueActive);

  ctx.fillStyle = uniqueActive.length > 0 ? '#111827' : '#9ca3af';
  ctx.font = 'italic 48px "Instrument Serif", Georgia, serif';
  ctx.fillText(chordInfo.symbol.slice(0, 11), b1x + 18, boxTop + 98);

  ctx.fillStyle = '#6b7280';
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText(chordInfo.sub, b1x + 18, boxTop + 134);

  // --- ОКНО 2: INTERVAL DETECTOR ---
  const b2x = drawModuleBox(1, 'INTERVAL', '#10b981');
  let intTitle = '—';
  let intSub = 'No pair';
  let intBadge = '';

  if (uniqueActive.length === 1) {
    intTitle = 'Unison';
    intSub = uniqueActive[0].name + ' (0 ST)';
    intBadge = 'P1';
  } else if (uniqueActive.length >= 2) {
    const low = uniqueActive[0];
    const high = uniqueActive[uniqueActive.length - 1];
    const st = high.midi - low.midi;
    const modSt = st % 12 === 0 && st > 0 ? 12 : st;
    intTitle = intervalNames[st] || intervalNames[modSt] || st + ' Semitones';
    intSub = low.name + ' → ' + high.name + ' (' + st + ' ST)';
    intBadge = shortInterval[st] || shortInterval[modSt] || st + 'st';
  }

  ctx.fillStyle = uniqueActive.length > 0 ? '#111827' : '#9ca3af';
  ctx.font = 'italic 44px "Instrument Serif", Georgia, serif';
  ctx.fillText(intTitle.slice(0, 13), b2x + 18, boxTop + 98);

  ctx.fillStyle = '#6b7280';
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText(intSub, b2x + 18, boxTop + 134);

  if (intBadge) {
    ctx.fillStyle = '#ecfdf5';
    roundRect(b2x + boxW - 58, boxTop + 14, 44, 24, 8);
    ctx.fill();
    ctx.fillStyle = '#059669';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(intBadge, b2x + boxW - 48, boxTop + 31);
  }

  // --- ОКНО 3: HARMONY & ACTIVE VOICES ---
  const b3x = drawModuleBox(2, 'HARMONY', '#3b82f6');

  if (uniqueActive.length === 0) {
    ctx.fillStyle = '#9ca3af';
    ctx.font = 'italic 44px "Instrument Serif", Georgia, serif';
    ctx.fillText('Silent', b3x + 18, boxTop + 98);
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText('0 active voices', b3x + 18, boxTop + 134);
  } else {
    // Рисуем компактные цветные плашки звучащих нот в 2 ряда внутри 3-го окна
    let px = b3x + 16;
    let py = boxTop + 52;
    uniqueActive.slice(0, 6).forEach((note) => {
      const palette = roleColors[note.role] || roleColors.lead;
      ctx.font = '600 14px "JetBrains Mono", monospace';
      const w = ctx.measureText(note.name).width + 18;

      if (px + w > b3x + boxW - 14) {
        px = b3x + 16;
        py += 34;
      }

      if (py + 28 <= boxTop + boxH - 34) {
        ctx.fillStyle = palette.active;
        roundRect(px, py, w, 28, 14);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.fillText(note.name, px + 9, py + 19);
        px += w + 8;
      }
    });

    const spanOct = (
      (uniqueActive[uniqueActive.length - 1].midi - uniqueActive[0].midi) /
      12
    ).toFixed(1);
    ctx.fillStyle = '#6b7280';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText(
      uniqueActive.length + ' voices · ' + spanOct + ' oct',
      b3x + 18,
      boxTop + 134
    );
  }

  // Нижняя строка статуса под тремя окнами
  const footerY = cardY + cardH - 18;
  ctx.fillStyle = '#9ca3af';
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.fillText(
    'TRANSPORT ' +
      state.transportPos +
      '   ·   ' +
      state.bpm +
      ' BPM (' +
      state.musicalKey +
      ')',
    cardX + padX,
    footerY
  );

  ctx.restore();
  ctx.restore();
}
engine.onFrame = ({ currentTime, transportPos, activeNotes }) => {
  state.currentTime = currentTime;
  state.transportPos = transportPos;
  state.activeNotes = activeNotes;
  renderFrame();
};

renderFrame();

const midiLayers = {
  lead: [],
  counter: [],
  chords: [],
  arp: [],
  bass: [],
};

const defaultLayerLabels = {
  lead: '🔴 1. Lead (Мелодия)',
  counter: '🟢 2. Counter (Контр)',
  chords: '🟣 3. Chords / Pad',
  arp: '🟠 4. Arp / Pluck',
  bass: '🔵 5. Bass / 808',
};

function rebuildCombinedMidi() {
  const combined = [
    ...midiLayers.lead,
    ...midiLayers.counter,
    ...midiLayers.chords,
    ...midiLayers.arp,
    ...midiLayers.bass,
  ].sort((a, b) => a.time - b.time);

  let minMidi = 127;
  let maxMidi = 0;
  combined.forEach((n) => {
    if (n.midi < minMidi) minMidi = n.midi;
    if (n.midi > maxMidi) maxMidi = n.midi;
  });

  if (combined.length === 0) {
    minMidi = 40;
    maxMidi = 68;
  }

  const maxEnd = combined.reduce((acc, n) => Math.max(acc, n.endTime), 0);

  const midiData = {
    name: state.title,
    bpm: state.bpm,
    duration: maxEnd,
    notes: combined,
    pitchRange: { min: minMidi, max: maxMidi },
    secondsPerBeat: 60 / state.bpm,
    secondsPerBar: (60 / state.bpm) * 4,
  };

  engine.setMidiData(midiData);
  state.notes = combined;
  state.pitchRange = { min: minMidi, max: maxMidi };

  const activeCount = Object.values(midiLayers).filter(
    (arr) => arr.length > 0
  ).length;
  document.getElementById('midiStatus').textContent =
    'Слоёв: ' + activeCount + '/5 · Всего нот: ' + combined.length;

  renderFrame();
}

function rescaleAllLayers(oldBpm, newBpm) {
  if (!oldBpm || !newBpm || oldBpm === newBpm) return;
  const ratio = oldBpm / newBpm;
  const secPerBeat = 60 / newBpm;

  if (engine.midiData) {
    engine.midiData.bpm = newBpm;
    engine.midiData.secondsPerBeat = secPerBeat;
    engine.midiData.secondsPerBar = secPerBeat * 4;
  }

  Object.keys(midiLayers).forEach((role) => {
    midiLayers[role] = midiLayers[role].map((n) => {
      const time = n.time * ratio;
      const duration = n.duration * ratio;
      const totalBeats = time / secPerBeat;
      const bar = Math.floor(totalBeats / 4) + 1;
      const beat = Math.floor(totalBeats % 4) + 1;
      const sixteenth = Math.floor((totalBeats % 1) * 4) + 1;
      return {
        ...n,
        time,
        duration,
        endTime: time + duration,
        at: bar + '.' + beat + '.' + sixteenth,
        bar,
      };
    });
  });

  if (Object.values(midiLayers).some((arr) => arr.length > 0)) {
    rebuildCombinedMidi();
  }
}

async function handleLayerUpload(file, role) {
  if (!file) return;
  const parsed = await parseMidiFile(file, role, state.bpm);
  midiLayers[role] = parsed.notes;
  const lbl = document.getElementById('label-' + role);
  if (lbl) lbl.textContent = '✓ ' + file.name;
  rebuildCombinedMidi();
}

// Очистка отдельного слоя по кнопке ×
document.querySelectorAll('.clear-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const role = btn.dataset.clear;
    midiLayers[role] = [];
    const lbl = document.getElementById('label-' + role);
    if (lbl) lbl.textContent = defaultLayerLabels[role];
    rebuildCombinedMidi();
  });
});

document
  .getElementById('midiLeadInput')
  .addEventListener('change', (e) =>
    handleLayerUpload(e.target.files[0], 'lead')
  );
document
  .getElementById('midiCounterInput')
  .addEventListener('change', (e) =>
    handleLayerUpload(e.target.files[0], 'counter')
  );
document
  .getElementById('midiChordsInput')
  .addEventListener('change', (e) =>
    handleLayerUpload(e.target.files[0], 'chords')
  );
document
  .getElementById('midiArpInput')
  .addEventListener('change', (e) =>
    handleLayerUpload(e.target.files[0], 'arp')
  );
document
  .getElementById('midiBassInput')
  .addEventListener('change', (e) =>
    handleLayerUpload(e.target.files[0], 'bass')
  );

async function handleAudioUpload(file) {
  if (!file) return;
  await engine.loadWav(file);
  document.getElementById('wavStatus').textContent =
    'Аудио готово: ' + file.name;
}

document
  .getElementById('wavInput')
  .addEventListener('change', (e) => handleAudioUpload(e.target.files[0]));

// Умный Drag-and-Drop на всё окно
const dropOverlay = document.getElementById('dropOverlay');
window.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropOverlay.classList.add('active');
});
window.addEventListener('dragleave', (e) => {
  if (e.relatedTarget === null) dropOverlay.classList.remove('active');
});
window.addEventListener('drop', async (e) => {
  e.preventDefault();
  dropOverlay.classList.remove('active');
  const files = Array.from(e.dataTransfer.files);
  const freeRoles = ['lead', 'counter', 'chords', 'arp', 'bass'];

  for (const file of files) {
    const lower = file.name.toLowerCase();
    if (
      lower.endsWith('.wav') ||
      lower.endsWith('.mp3') ||
      lower.endsWith('.ogg')
    ) {
      await handleAudioUpload(file);
    } else if (lower.endsWith('.mid') || lower.endsWith('.midi')) {
      let targetRole = null;
      if (
        lower.includes('bass') ||
        lower.includes('808') ||
        lower.includes('sub')
      )
        targetRole = 'bass';
      else if (lower.includes('counter') || lower.includes('bell'))
        targetRole = 'counter';
      else if (
        lower.includes('chord') ||
        lower.includes('pad') ||
        lower.includes('keys')
      )
        targetRole = 'chords';
      else if (lower.includes('arp') || lower.includes('pluck'))
        targetRole = 'arp';
      else if (lower.includes('lead') || lower.includes('melody'))
        targetRole = 'lead';
      else
        targetRole =
          freeRoles.find((r) => midiLayers[r].length === 0) || 'lead';

      await handleLayerUpload(file, targetRole);
    }
  }
});

document.getElementById('titleInput').addEventListener('input', (e) => {
  state.title = e.target.value;
  renderFrame();
});

document.getElementById('bpmInput').addEventListener('input', (e) => {
  const newBpm = Number(e.target.value);
  if (newBpm >= 40 && newBpm <= 300) {
    const oldBpm = state.bpm;
    state.bpm = newBpm;
    rescaleAllLayers(oldBpm, newBpm);
    renderFrame();
  }
});

document.getElementById('keyInput').addEventListener('input', (e) => {
  state.musicalKey = e.target.value;
  renderFrame();
});

const offsetSlider = document.getElementById('offsetSlider');
if (offsetSlider) {
  offsetSlider.addEventListener('input', (e) => {
    const val = Number(e.target.value);
    document.getElementById('offsetVal').textContent =
      (val > 0 ? '+' : '') + val;
    engine.setSyncOffset(val);
  });
}

const playBtn = document.getElementById('playBtn');
const playSpan = playBtn.querySelector('span');
playBtn.addEventListener('click', () => {
  if (engine.isPlaying) {
    engine.pause();
    playSpan.textContent = 'Play';
  } else {
    engine.play();
    playSpan.textContent = 'Pause';
  }
});

document.getElementById('stopBtn').addEventListener('click', () => {
  engine.stop();
  playSpan.textContent = 'Play';
});

// Запись видео 4K 60FPS с авто-стопом в конце лупа
let mediaRecorder = null;
let recordedChunks = [];
let autoStopWatcher = null;
// Покадровый экспорт ровно 60.00 FPS в MP4
const recordBtn = document.getElementById('recordBtn');
const recordSpan = recordBtn.querySelector('span');
let isExporting = false;

recordBtn.addEventListener('click', async () => {
  if (!hasProAccess) {
    const isOk = await checkSubscription();
    if (!isOk) {
      document.getElementById('paywallModal').classList.add('active');
      return;
    }
  }
  if (isExporting) return;
  isExporting = true;

  engine.stop();

  playSpan.textContent = 'Play';
  recordBtn.classList.add('recording');
  recordSpan.textContent = 'Рендер 0%...';
  document.getElementById('recStatus').textContent =
    'Покадровый рендер 4K 60.00 FPS...';

  try {
    const mp4Blob = await exportVideo60Fps({
      canvas,
      engine,
      renderAtTime: (timeSec) => {
        const offsetSec = (engine.syncOffsetMs || 0) / 1000;
        const shiftedTime = Math.max(0, timeSec + offsetSec);
        const frameState = engine.getFrameState(shiftedTime);
        state.currentTime = frameState.currentTime;
        state.transportPos = frameState.transportPos;
        state.activeNotes = frameState.activeNotes;
        renderFrame();
      },
      onProgress: (percent) => {
        recordSpan.textContent = 'Рендер ' + percent + '%...';
      },
    });

    const fileName = (state.title || 'SWAMPGODS') + '_4K_60fps.mp4';
    const mp4File = new File([mp4Blob], fileName, { type: 'video/mp4' });

    // 1. Для мобильного Telegram (iOS / Android): системное меню "Сохранить видео / Поделиться"
    if (navigator.canShare && navigator.canShare({ files: [mp4File] })) {
      await navigator.share({
        files: [mp4File],
        title: fileName,
      });
      document.getElementById('recStatus').textContent =
        'Готово! Видео сохранено (60.00 FPS MP4)';
    } else {
      // 2. Для ПК (браузер / Telegram Desktop): скачивание через DOM-ссылку
      const url = URL.createObjectURL(mp4Blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 10000);

      document.getElementById('recStatus').textContent =
        'Готово! Файл ' + fileName + ' загружен';
    }
  } catch (err) {
    // Если пользователь закрыл окно "Поделиться" сам — не считаем это ошибкой
    if (err.name === 'AbortError') {
      document.getElementById('recStatus').textContent = 'Сохранение отменено';
    } else {
      console.error(err);
      document.getElementById('recStatus').textContent = 'Ошибка: ' + err.message;
    }
  } finally {
    isExporting = false;
    recordBtn.classList.remove('recording');
    recordSpan.textContent = 'Экспорт 4K 60FPS';
    engine.stop();
  }
});
