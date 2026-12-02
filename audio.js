
/* =================================
   BLOOM 2.0
   RELAXING AUDIO ENGINE
================================= */

"use strict";

(() => {

  let context = null;
  let effectsGain = null;
  let musicGain = null;

  let soundEnabled = true;
  let musicEnabled = true;

  let unlocked = false;
  let musicTimer = null;
  let musicStep = 0;

  const activeMusicNotes = new Set();

  /* VOLUME SETTINGS */

  const SOUND_VOLUME = 0.22;
  const MUSIC_VOLUME = 0.09;

  /* AUDIO CONTEXT */

  function createContext() {

    if (context) return true;

    const AudioContext =
      window.AudioContext ||
      window.webkitAudioContext;

    if (!AudioContext) return false;

    try {

      context = new AudioContext();

      effectsGain = context.createGain();
      effectsGain.gain.value =
        soundEnabled ? SOUND_VOLUME : 0;

      musicGain = context.createGain();
      musicGain.gain.value =
        musicEnabled ? MUSIC_VOLUME : 0;

      effectsGain.connect(
        context.destination
      );

      musicGain.connect(
        context.destination
      );

      return true;

    } catch {
      return false;
    }
  }

  /* UNLOCK ON USER INTERACTION */

  async function unlock() {

    if (!createContext()) return;

    try {

      if (context.state !== "running") {
        await context.resume();
      }

      unlocked =
        context.state === "running";

      if (
        unlocked &&
        musicEnabled &&
        !document.hidden
      ) {
        startMusic();
      }

    } catch {}
  }

  /* SOFT TONE GENERATOR */

  function tone(
    frequency,
    duration = 0.15,
    volume = 0.3,
    type = "sine",
    delay = 0,
    channel = "effects"
  ) {

    if (
      !context ||
      !unlocked ||
      context.state !== "running"
    ) return;

    const start =
      context.currentTime + delay;

    const oscillator =
      context.createOscillator();

    const envelope =
      context.createGain();

    oscillator.type = type;

    oscillator.frequency.setValueAtTime(
      frequency,
      start
    );

    envelope.gain.setValueAtTime(
      0.0001,
      start
    );

    envelope.gain.exponentialRampToValueAtTime(
      Math.max(0.0001, volume),
      start + 0.012
    );

    envelope.gain.exponentialRampToValueAtTime(
      0.0001,
      start + duration
    );

    oscillator.connect(envelope);

    envelope.connect(
      channel === "music"
        ? musicGain
        : effectsGain
    );

    if (channel === "music") {
      activeMusicNotes.add(oscillator);
    }

    oscillator.start(start);

    oscillator.stop(
      start + duration + 0.02
    );

    oscillator.onended = () => {

      activeMusicNotes.delete(oscillator);

      oscillator.disconnect();

      envelope.disconnect();
    };
  }

  /* SOFT WOODEN CLICK */

  function woodenClick(
    frequency = 440,
    volume = 0.25
  ) {

    tone(
      frequency,
      0.075,
      volume,
      "triangle"
    );

    tone(
      frequency * 1.5,
      0.045,
      volume * 0.2,
      "sine"
    );
  }

  /* GAME SOUND EFFECTS */

  function play(name) {

    if (
      !soundEnabled ||
      !unlocked ||
      !context ||
      document.hidden
    ) return;

    switch (name) {

      case "button":

        woodenClick(520, 0.16);

        break;

      case "pickup":

        tone(
          330,
          0.07,
          0.18,
          "sine"
        );

        break;

      case "swap":

        woodenClick(390, 0.28);

        break;

      case "correct":

        tone(
          523.25,
          0.18,
          0.25
        );

        tone(
          659.25,
          0.22,
          0.2,
          "sine",
          0.065
        );

        break;

      case "shuffle":

        [392, 440, 349, 523.25]
          .forEach((frequency, index) => {

            tone(
              frequency,
              0.12,
              0.17,
              "triangle",
              index * 0.075
            );

          });

        break;

      case "complete":

        [
          523.25,
          659.25,
          783.99,
          1046.5
        ].forEach((frequency, index) => {

          tone(
            frequency,
            0.85,
            0.28,
            "sine",
            index * 0.15
          );

          tone(
            frequency / 2,
            1.1,
            0.1,
            "triangle",
            index * 0.15
          );

        });

        break;

      default:

        woodenClick(440, 0.12);
    }
  }

  /* ORIGINAL AMBIENT MUSIC */

  const chords = [

    [130.81, 261.63, 329.63, 392.00],

    [110.00, 220.00, 261.63, 329.63],

    [87.31, 174.61, 220.00, 261.63],

    [98.00, 196.00, 246.94, 293.66]

  ];

  const pattern = [
    0, 1, 2, 3,
    2, 1, 3, 2
  ];

  function musicNote() {

    if (
      !musicEnabled ||
      !unlocked ||
      !context ||
      context.state !== "running" ||
      document.hidden
    ) return;

    const chordIndex =
      Math.floor(
        musicStep / pattern.length
      ) % chords.length;

    const noteIndex =
      pattern[musicStep % pattern.length];

    const frequency =
      chords[chordIndex][noteIndex];

    /* Warm plucked instrument */

    tone(
      frequency,
      1.8,
      0.26,
      "sine",
      0,
      "music"
    );

    tone(
      frequency * 2,
      0.65,
      0.045,
      "triangle",
      0,
      "music"
    );

    /* Gentle bass accompaniment */

    if (musicStep % 8 === 0) {

      tone(
        chords[chordIndex][0],
        3.5,
        0.15,
        "sine",
        0,
        "music"
      );

    }

    musicStep =
      (musicStep + 1) %
      (chords.length * pattern.length);
  }

  /* START MUSIC */

  function startMusic() {

    if (
      musicTimer !== null ||
      !musicEnabled ||
      !unlocked ||
      !context ||
      context.state !== "running" ||
      document.hidden
    ) return;

    musicNote();

    musicTimer = setInterval(
      musicNote,
      650
    );
  }

  /* STOP MUSIC */

  function stopMusic() {

    if (musicTimer !== null) {

      clearInterval(musicTimer);

      musicTimer = null;
    }

    activeMusicNotes.forEach(note => {

      try {
        note.stop();
      } catch {}

    });

    activeMusicNotes.clear();
  }

  /* APPLY PLAYER SETTINGS */

  function configure(settings = {}) {

    soundEnabled =
      settings.sound !== false;

    musicEnabled =
      settings.music !== false;

    if (context && effectsGain) {

      effectsGain.gain.setTargetAtTime(
        soundEnabled ? SOUND_VOLUME : 0,
        context.currentTime,
        0.05
      );

    }

    if (context && musicGain) {

      musicGain.gain.setTargetAtTime(
        musicEnabled ? MUSIC_VOLUME : 0,
        context.currentTime,
        0.1
      );

    }

    if (musicEnabled) {

      if (
        unlocked &&
        context &&
        context.state === "running"
      ) {
        startMusic();
      }

    } else {

      stopMusic();

    }
  }

  /* BACKGROUND PAUSE */

  function pause() {

    stopMusic();

    if (
      context &&
      context.state === "running"
    ) {

      context.suspend().catch(() => {});

    }
  }

  /* RETURN TO GAME */

  document.addEventListener(
    "visibilitychange",
    () => {

      if (document.hidden) {

        pause();

      } else if (unlocked) {

        unlock();

      }

    }
  );

  window.addEventListener(
    "pagehide",
    pause
  );

  window.addEventListener(
    "pageshow",
    () => {

      if (unlocked) {
        unlock();
      }

    }
  );

  /* PUBLIC AUDIO API */

  window.BloomAudio = {

    unlock,

    configure,

    play,

    pause

  };

})();
