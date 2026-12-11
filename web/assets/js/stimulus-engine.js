// FR18: Provide a shared stimulus
/*
(function (global) {
  'use strict';

  const DEFAULT_API_BASE = '/kelma/kelma/web/api/';

  const WORD_HUNT_FALLBACK_BANK = {
    1: [
      {
        target_id: 101,
        target_word: 'قِطَّة',
        target_en: 'Cat',
        speak_text: 'قِطَّة',
        audio_path: null,
        prompt_en: 'Find the Cat!',
        prompt_ar: 'فين القِطَّة؟',
        options: [
          { id: 101, word: 'قِطَّة', emoji: '🐱' },
          { id: 102, word: 'كَلْب', emoji: '🐶' },
          { id: 103, word: 'بَطَّة', emoji: '🦆' },
          { id: 104, word: 'سَمَكَة', emoji: '🐟' }
        ]
      },
      {
        target_id: 201,
        target_word: 'تُفَّاحَة',
        target_en: 'Apple',
        speak_text: 'تُفَّاحَة',
        audio_path: null,
        prompt_en: 'Find the Apple!',
        prompt_ar: 'فين التُّفَّاحَة؟',
        options: [
          { id: 201, word: 'تُفَّاحَة', emoji: '🍎' },
          { id: 202, word: 'مَوْزَة', emoji: '🍌' },
          { id: 203, word: 'بِطِّيخ', emoji: '🍉' },
          { id: 204, word: 'عِنَب', emoji: '🍇' }
        ]
      }
    ],
    2: [
      {
        target_id: 301,
        target_word: 'يَجْرِي',
        target_en: 'Runs',
        speak_text: 'يَجْرِي',
        audio_path: null,
        prompt_en: 'Who is running?',
        prompt_ar: 'مين بيجري؟',
        options: [
          { id: 301, word: 'يَجْرِي', emoji: '🏃' },
          { id: 302, word: 'يَنَام', emoji: '😴' },
          { id: 303, word: 'يَأْكُل', emoji: '🍽️' },
          { id: 304, word: 'يَرْسُم', emoji: '🖌️' }
        ]
      }
    ],
    3: [
      {
        target_id: 401,
        target_word: 'أَحْمَر',
        target_en: 'Red (Colours)',
        speak_text: 'أَحْمَر',
        audio_path: null,
        prompt_en: 'Pick the Red colour!',
        prompt_ar: 'اختار اللون الأحمر!',
        options: [
          { id: 401, word: 'أَحْمَر', emoji: '🔴' },
          { id: 402, word: 'أَزْرَق', emoji: '🔵' },
          { id: 403, word: 'أَخْضَر', emoji: '🟢' },
          { id: 404, word: 'أَصْفَر', emoji: '🟡' }
        ]
      }
    ]
  };

  const ROCKET_SENTENCES = {
    easy: [
      {
        text: 'القطة بتاكل',
        translit: 'El-otta bitaakol',
        meaning: 'The cat is eating',
        topic: 'Animals & Action'
      },
      {
        text: 'الولد بيجري',
        translit: 'El-walad bigri',
        meaning: 'The boy is running',
        topic: 'People & Action'
      }
    ],
    medium: [
      {
        text: 'البنت بتشرب مية',
        translit: 'El-bint bitshrab mayya',
        meaning: 'The girl is drinking water',
        topic: 'Daily Routine'
      },
      {
        text: 'ماما بتطبخ في المطبخ',
        translit: 'Mama bitotbokh fel-matbakh',
        meaning: 'Mom is cooking in the kitchen',
        topic: 'Family & Home'
      },
      {
        text: 'الكلب بيلعب في الجنينة',
        translit: "El-kalb bil'ab fel-geneina",
        meaning: 'The dog is playing in the garden',
        topic: 'Animals & Places'
      }
    ],
    hard: [
      {
        text: 'الولد بيركب العجلة في الشارع الصبح',
        translit: "El-walad birkab el-'agala fel-share' es-sobh",
        meaning: 'The boy rides the bike in the street in the morning',
        topic: 'Outdoors & Time'
      },
      {
        text: 'البنت بتقرأ كتاب جميل في الأوضة',
        translit: "El-bint bi-ti'ra kitab gameel fel-oda",
        meaning: 'The girl is reading a nice book in the room',
        topic: 'Reading & Home'
      },
      {
        text: 'بابا بيغسل العربية قبل ما نخرج',
        translit: "Baba bighsil el-'arabeyya abl ma nokhrog",
        meaning: 'Dad washes the car before we go out',
        topic: 'Family & Actions'
      },
      {
        text: 'القطة الصغيرة بتنام على الكنبة الدافية',
        translit: "El-otta es-soghayyara bitnam 'alal-kanaba ed-dafeyya",
        meaning: 'The little cat sleeps on the warm couch',
        topic: 'Animals & Home'
      },
      {
        text: 'إحنا بنلعب كورة مع أصحابنا بعد المدرسة',
        translit: "Ehna binl'ab kora ma'a as'habna ba'd el-madrasa",
        meaning: 'We play ball with our friends after school',
        topic: 'Friends & School'
      }
    ]
  };

  // =========================================================================
  // 1. AUDIO & SPEECH SYNTHESIS (ar-EG)
  // =========================================================================
  let currentAudio = null;

  function preloadVoices() {
    if (!global.speechSynthesis) return;
    global.speechSynthesis.getVoices();
    global.speechSynthesis.onvoiceschanged = function () {
      global.speechSynthesis.getVoices();
    };
  }

  function stopPlayback() {
    if (currentAudio) {
      try {
        currentAudio.pause();
        currentAudio.currentTime = 0;
      } catch (e) {}
    }
    if (global.speechSynthesis) {
      try {
        global.speechSynthesis.cancel();
      } catch (e) {}
    }
  }

  function speakTTS(text, options = {}) {
    const rate = typeof options.rate === 'number' ? options.rate : 0.85;
    if (!global.speechSynthesis || !text) return false;

    stopPlayback();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ar-EG';
    utterance.rate = rate;

    const voices = global.speechSynthesis.getVoices() || [];
    const arVoice =
      voices.find(function (v) {
        return v.lang && v.lang.toLowerCase().indexOf('ar-eg') === 0;
      }) ||
      voices.find(function (v) {
        return v.lang && v.lang.toLowerCase().indexOf('ar') === 0;
      });

    if (arVoice) {
      utterance.voice = arVoice;
    }

    global.speechSynthesis.speak(utterance);
    return true;
  }

  function playStimulus(options = {}) {
    const text = options.text || '';
    const audioPath = options.audioPath || null;
    const rate = typeof options.rate === 'number' ? options.rate : 0.85;

    if (audioPath) {
      try {
        stopPlayback();
        currentAudio = new Audio(audioPath);
        currentAudio.play().catch(function () {
          speakTTS(text, { rate: rate });
        });
        return;
      } catch (e) {}
    }

    speakTTS(text, { rate: rate });
  }

  // =========================================================================
  // 2. 16 kHz MONO WAV ENCODER & AUDIO CAPTURE
  // =========================================================================
  function encodeWav16k(chunks, inputSampleRate) {
    const totalLength = chunks.reduce(function (sum, arr) {
      return sum + arr.length;
    }, 0);

    const merged = new Float32Array(totalLength);
    let offset = 0;
    chunks.forEach(function (arr) {
      merged.set(arr, offset);
      offset += arr.length;
    });

    const targetRate = 16000;
    const ratio = inputSampleRate / targetRate;
    const outLength = Math.max(1, Math.floor(merged.length / ratio));
    const buffer = new ArrayBuffer(44 + outLength * 2);
    const view = new DataView(buffer);

    function writeAscii(pos, str) {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(pos + i, str.charCodeAt(i));
      }
    }

    writeAscii(0, 'RIFF');
    view.setUint32(4, 36 + outLength * 2, true);
    writeAscii(8, 'WAVE');
    writeAscii(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, targetRate, true);
    view.setUint32(28, targetRate * 2, true); // Byte rate
    view.setUint16(32, 2, true); // Block align
    view.setUint16(34, 16, true); // Bits per sample
    writeAscii(36, 'data');
    view.setUint32(40, outLength * 2, true);

    for (let i = 0; i < outLength; i++) {
      const srcIdx = Math.min(merged.length - 1, Math.floor(i * ratio));
      const sample = Math.max(-1, Math.min(1, merged[srcIdx] || 0));
      view.setInt16(44 + i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    }

    return new Blob([buffer], { type: 'audio/wav' });
  }

  function createManualRecorder() {
    let audioCtx = null;
    let micStream = null;
    let processor = null;
    let chunks = [];
    let recording = false;

    return {
      isRecording: function () {
        return recording;
      },
      start: async function () {
        if (recording) return;
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('UNSUPPORTED_MIC');
        }
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const AudioContextCtor = global.AudioContext || global.webkitAudioContext;
        audioCtx = new AudioContextCtor();
        const source = audioCtx.createMediaStreamSource(micStream);
        processor = audioCtx.createScriptProcessor(4096, 1, 1);
        chunks = [];

        processor.onaudioprocess = function (e) {
          chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
        };

        source.connect(processor);
        processor.connect(audioCtx.destination);
        recording = true;
      },
      stop: async function () {
        if (!recording) return null;
        recording = false;

        if (processor) {
          try {
            processor.disconnect();
          } catch (e) {}
        }
        if (micStream) {
          micStream.getTracks().forEach(function (track) {
            track.stop();
          });
        }

        const sampleRate = audioCtx ? audioCtx.sampleRate : 16000;
        const wavBlob = encodeWav16k(chunks, sampleRate);

        if (audioCtx) {
          try {
            await audioCtx.close();
          } catch (e) {}
        }

        audioCtx = null;
        micStream = null;
        processor = null;
        chunks = [];

        return wavBlob;
      }
    };
  }

  function recordTimedWav(durationMs) {
    const ms = durationMs || 2500;
    return new Promise(function (resolve, reject) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        reject(new Error('UNSUPPORTED_MIC'));
        return;
      }

      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then(function (stream) {
          const AudioContextCtor = global.AudioContext || global.webkitAudioContext;
          const ctx = new AudioContextCtor();
          const src = ctx.createMediaStreamSource(stream);
          const proc = ctx.createScriptProcessor(4096, 1, 1);
          const chunks = [];

          proc.onaudioprocess = function (e) {
            chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
          };

          src.connect(proc);
          proc.connect(ctx.destination);

          setTimeout(function () {
            try {
              proc.disconnect();
            } catch (e) {}
            stream.getTracks().forEach(function (t) {
              t.stop();
            });

            const wav = encodeWav16k(chunks, ctx.sampleRate);
            ctx.close().catch(function () {});
            resolve(wav);
          }, ms);
        })
        .catch(reject);
    });
  }

  // =========================================================================
  // 3. ARABIC NORMALIZATION, SPEECH RECOGNITION & BACKEND SCORING
  // =========================================================================
  function normalizeArabic(str) {
    return (str || '')
      .replace(/[\u064B-\u065F\u0670]/g, '') // strip tashkeel / diacritics
      .replace(/[إأآا]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[^\u0621-\u064A\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function evaluateTranscriptMatch(targetText, spokenText, threshold = 0.5) {
    const targetNorm = normalizeArabic(targetText);
    const spokenNorm = normalizeArabic(spokenText);

    if (!spokenNorm) {
      return { matched: false, empty: true, ratio: 0, targetNorm: targetNorm, spokenNorm: spokenNorm };
    }

    const targetWords = targetNorm.split(' ').filter(Boolean);
    const spokenWords = new Set(spokenNorm.split(' ').filter(Boolean));
    const matchedCount = targetWords.filter(function (w) {
      return spokenWords.has(w);
    }).length;
    const ratio = targetWords.length > 0 ? matchedCount / targetWords.length : 0;
    const matched = spokenNorm.indexOf(targetNorm) !== -1 || ratio >= threshold;

    return {
      matched: matched,
      empty: false,
      ratio: ratio,
      targetNorm: targetNorm,
      spokenNorm: spokenNorm
    };
  }

  function createArabicSpeechRecognizer(callbacks = {}) {
    const SpeechRecognitionCtor = global.SpeechRecognition || global.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) return null;

    const rec = new SpeechRecognitionCtor();
    rec.lang = 'ar-EG';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onstart = function () {
      if (typeof callbacks.onStart === 'function') callbacks.onStart();
    };
    rec.onresult = function (event) {
      const transcript = (event.results && event.results[0] && event.results[0][0] && event.results[0][0].transcript) || '';
      if (typeof callbacks.onResult === 'function') callbacks.onResult(transcript);
    };
    rec.onerror = function (err) {
      if (typeof callbacks.onError === 'function') callbacks.onError(err);
    };
    rec.onend = function () {
      if (typeof callbacks.onEnd === 'function') callbacks.onEnd();
    };

    return rec;
  }

  async function assessSpeechWav(options = {}) {
    const apiBase = options.apiBase || DEFAULT_API_BASE;
    const form = new FormData();
    form.append('audio', options.wavBlob, options.filename || 'speech.wav');
    form.append('word_id', options.wordId);
    form.append('fails', String(options.fails || 0));
    if (options.childId !== undefined && options.childId !== null) {
      form.append('child_id', options.childId);
    }

    const res = await fetch(apiBase + 'assess.php', {
      method: 'POST',
      body: form
    });
    return await res.json();
  }

  async function requestFailureFallback(options = {}) {
    const apiBase = options.apiBase || DEFAULT_API_BASE;
    const form = new FormData();
    form.append('word_id', options.wordId);
    form.append('fails', String(options.fails || 0));

    const res = await fetch(apiBase + 'on_failure.php', {
      method: 'POST',
      body: form
    });
    return await res.json();
  }

  // =========================================================================
  // 4. GAME-SPECIFIC STIMULUS ADAPTERS
  // =========================================================================
  const sayIt = {
    apiBase: DEFAULT_API_BASE,
    fetchNextWords: async function (apiBase = DEFAULT_API_BASE) {
      const res = await fetch(apiBase + 'next_words.php');
      return await res.json();
    },
    assess: function (wavBlob, wordId, fails, apiBase = DEFAULT_API_BASE) {
      return assessSpeechWav({
        apiBase: apiBase,
        wavBlob: wavBlob,
        wordId: wordId,
        fails: fails
      });
    },
    onFailure: function (wordId, fails, apiBase = DEFAULT_API_BASE) {
      return requestFailureFallback({
        apiBase: apiBase,
        wordId: wordId,
        fails: fails
      });
    }
  };

  const wordHunt = {
    apiBase: DEFAULT_API_BASE,
    fallbackBank: WORD_HUNT_FALLBACK_BANK,
    normalizeQuestions: function (rawList, level) {
      const lvl = parseInt(level, 10) || 1;
      if (!Array.isArray(rawList) || rawList.length === 0) {
        return WORD_HUNT_FALLBACK_BANK[lvl] || WORD_HUNT_FALLBACK_BANK[1];
      }
      return rawList.map(function (q, idx) {
        const opts = Array.isArray(q.options) ? q.options : [];
        const targetId = q.target_id || q.word_id || (opts[0] && opts[0].id) || idx + 1;
        const targetWord = q.target_word || q.word || (opts[0] && opts[0].word) || '';
        const targetEn = q.target_en || q.english_meaning || '';
        return {
          target_id: targetId,
          target_word: targetWord,
          target_en: targetEn,
          speak_text: q.speak_text || targetWord,
          audio_path: q.audio_path || null,
          prompt_en: q.prompt_en || 'Find: ' + (targetEn || targetWord),
          prompt_ar: q.prompt_ar || 'فين ' + targetWord + '؟',
          options: opts.map(function (o, oIdx) {
            return {
              id: o.id || oIdx + 1,
              word: o.word || '',
              emoji: o.emoji || o.image || '🌟'
            };
          })
        };
      });
    },
    fetchQuestions: async function (childId, level, apiBase = DEFAULT_API_BASE) {
      const lvl = parseInt(level, 10) || 1;
      try {
        const url =
          apiBase +
          'word_hunt_questions.php?child_id=' +
          encodeURIComponent(childId || 0) +
          '&level=' +
          encodeURIComponent(lvl);
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          return this.normalizeQuestions(data.questions || data.items || data, lvl);
        }
      } catch (e) {}
      return this.normalizeQuestions([], lvl);
    },
    logTapAttempt: async function (childId, wordId, passed = true, apiBase = DEFAULT_API_BASE) {
      const fd = new FormData();
      fd.append('child_id', childId || 0);
      fd.append('word_id', wordId);
      fd.append('activity', 'word_hunt');
      fd.append('passed', passed ? '1' : '0');
      const res = await fetch(apiBase + 'attempt_tap.php', {
        method: 'POST',
        body: fd
      });
      return await res.json();
    },
    assessBonusSpeech: function (wavBlob, wordId, childId, apiBase = DEFAULT_API_BASE) {
      return assessSpeechWav({
        apiBase: apiBase,
        wavBlob: wavBlob,
        wordId: wordId,
        childId: childId,
        fails: 0
      });
    }
  };

  const speechRocket = {
    sentences: ROCKET_SENTENCES,
    starsPerSentence: 2,
    getLevelList: function (level = 'easy') {
      return ROCKET_SENTENCES[level] || ROCKET_SENTENCES.easy;
    },
    getTargetStars: function (level = 'easy') {
      return this.getLevelList(level).length * this.starsPerSentence;
    },
    evaluateSpokenText: function (targetSentence, spokenTranscript) {
      return evaluateTranscriptMatch(targetSentence, spokenTranscript, 0.5);
    },
    awardStars: async function (options = {}) {
      const endpoint =
        options.endpoint ||
        (document.body && document.body.dataset && document.body.dataset.endpoint) ||
        global.location.href;
      const params = new URLSearchParams();
      params.append('action', 'award_stars');
      params.append('stars', String(options.stars || this.starsPerSentence));
      params.append('level', options.level || 'easy');
      params.append('sentence', options.sentence || '');

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString()
      });
      return await res.json();
    }
  };

  // Initialize Arabic voice cache on load
  preloadVoices();

  global.KelmaStimulusEngine = {
    apiBase: DEFAULT_API_BASE,
    preloadVoices: preloadVoices,
    stopPlayback: stopPlayback,
    speakTTS: speakTTS,
    playStimulus: playStimulus,
    encodeWav16k: encodeWav16k,
    createManualRecorder: createManualRecorder,
    recordTimedWav: recordTimedWav,
    normalizeArabic: normalizeArabic,
    evaluateTranscriptMatch: evaluateTranscriptMatch,
    createArabicSpeechRecognizer: createArabicSpeechRecognizer,
    assessSpeechWav: assessSpeechWav,
    requestFailureFallback: requestFailureFallback,
    sayIt: sayIt,
    wordHunt: wordHunt,
    speechRocket: speechRocket
  };
})(window);
*/