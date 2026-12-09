(() => {
  // 7 Egyptian Arabic categories/datasets with subjects, verbs, and adjectives
  const CATEGORIES = {
    animals: {
      label: 'الحيوانات',
      subjects: ['القطة', 'الكلب', 'العصفور', 'الأرنب'],
      verbs: ['بتجري', 'بتاكل', 'بيطير', 'بينط'],
      adjectives: ['السريعة', 'الصغير', 'الجميل', 'النشيط']
    },
    food: {
      label: 'الأكل',
      subjects: ['الولد', 'البنت', 'الطفل', 'الماما'],
      verbs: ['بيحب', 'بتاكل', 'بيشرب', 'بتعمل'],
      adjectives: ['اللذيذ', 'الطازة', 'الجميل', 'الحلو']
    },
    home: {
      label: 'البيت',
      subjects: ['البابا', 'الأخت', 'الأخ', 'الجد'],
      verbs: ['بيفتح', 'بترتب', 'بيقفل', 'بيقعد'],
      adjectives: ['الكبير', 'النظيف', 'المريح', 'الجديد']
    },
    school: {
      label: 'المدرسة',
      subjects: ['التلميذ', 'التلميذة', 'المدرس', 'الصديق'],
      verbs: ['بيكتب', 'بتقرا', 'بيشرح', 'بيرسم'],
      adjectives: ['الشاطر', 'المجتهد', 'الذكي', 'المبدع']
    },
    colors: {
      label: 'الألوان',
      subjects: ['الوردة', 'البالون', 'الكتاب', 'القلم'],
      verbs: ['بتلمع', 'بيطير', 'بيظهر', 'بيكتب'],
      adjectives: ['الأحمر', 'الأصفر', 'الأخضر', 'الأزرق']
    },
    nature: {
      label: 'الطبيعة',
      subjects: ['الشمس', 'الهواء', 'المطر', 'البحر'],
      verbs: ['بتنور', 'بيجري', 'بينزل', 'بيلمع'],
      adjectives: ['الدافية', 'النقي', 'الجميل', 'الواسع']
    },
    feelings: {
      label: 'المشاعر',
      subjects: ['البطل', 'البطلة', 'الطفل', 'الصديق'],
      verbs: ['بيفرح', 'بتضحك', 'بيتحمس', 'بيشكر'],
      adjectives: ['السعيد', 'المبسوط', 'الشجاع', 'الممتن']
    }
  };

  const CATEGORY_KEYS = Object.keys(CATEGORIES);

  const LEVEL_CONFIG = {
    easy: {
      sentenceCount: 2,
      wordsPerSentence: 2,
      targetStars: 4,
      patternText: 'Structure: Subject - Verb (فاعل - فعل)'
    },
    medium: {
      sentenceCount: 3,
      wordsPerSentence: 3,
      targetStars: 6,
      patternText: 'Structure: Subject - Verb - Adjective (فاعل - فعل - صفة)'
    },
    hard: {
      sentenceCount: 5,
      wordsPerSentence: 3,
      targetStars: 10,
      patternText: 'Structure: Subject - Verb - Adjective (فاعل - فعل - صفة)'
    }
  };

  const STARS_PER_SENTENCE = 2;

  const bodyEl = document.body;
  const endpoint = bodyEl.dataset.endpoint || '';

  const levelBtns = Array.from(document.querySelectorAll('.sr-level-btn'));
  const levelStarsBadge = document.getElementById('srLevelStarsBadge');
  const totalStarsBadge = document.getElementById('srTotalStarsBadge');
  const newRoundBtn = document.getElementById('srNewRoundBtn');

  const rocketEl = document.getElementById('srRocket');
  const fuelTitleEl = document.getElementById('srFuelTitle');
  const fuelPercentEl = document.getElementById('srFuelPercent');
  const fuelFillEl = document.getElementById('srFuelFill');
  const fuelStatusEl = document.getElementById('srFuelStatus');
  const winBannerEl = document.getElementById('srWinBanner');

  const sentenceCounterEl = document.getElementById('srSentenceCounter');
  const patternTagEl = document.getElementById('srPatternTag');
  const categoriesTagEl = document.getElementById('srCategoriesTag');
  const sentenceTextEl = document.getElementById('srSentenceText');
  const wordChipsEl = document.getElementById('srWordChips');

  const micBtn = document.getElementById('srMicBtn');
  const listenBtn = document.getElementById('srListenBtn');
  const verifyBtn = document.getElementById('srVerifyBtn');
  const feedbackEl = document.getElementById('srFeedback');
  const transcriptEl = document.getElementById('srTranscript');

  let currentLevel = 'easy';
  let sentences = [];
  let currentIndex = 0;
  let earnedStars = 0;
  let isLaunched = false;
  let isListening = false;
  let mediaRecorder = null;
  let audioChunks = [];

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function normalizeArabic(text) {
    return (text || '')
      .toLowerCase()
      .replace(/[ًٌٍَُِّْـ]/g, '')
      .replace(/[إأآا]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[^\u0600-\u06FF\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function generateSentenceForLevel(level) {
    const cfg = LEVEL_CONFIG[level];
    const catKey1 = pickRandom(CATEGORY_KEYS);
    const catKey2 = pickRandom(CATEGORY_KEYS);
    const catKey3 = pickRandom(CATEGORY_KEYS);

    const cat1 = CATEGORIES[catKey1];
    const cat2 = CATEGORIES[catKey2];
    const cat3 = CATEGORIES[catKey3];

    const subject = pickRandom(cat1.subjects);
    const verb = pickRandom(cat2.verbs);

    const words = [
      { role: 'Subject / فاعل', text: subject, category: cat1.label },
      { role: 'Verb / فعل', text: verb, category: cat2.label }
    ];

    if (cfg.wordsPerSentence === 3) {
      const adj = pickRandom(cat3.adjectives);
      words.push({ role: 'Adjective / صفة', text: adj, category: cat3.label });
    }

    const uniqueCats = [...new Set(words.map((w) => w.category))];

    return {
      text: words.map((w) => w.text).join(' '),
      words,
      categories: uniqueCats,
      solved: false
    };
  }

  function buildRound(level) {
    const cfg = LEVEL_CONFIG[level];
    sentences = Array.from({ length: cfg.sentenceCount }, () => generateSentenceForLevel(level));
    currentIndex = 0;
    earnedStars = 0;
    isLaunched = false;

    rocketEl.classList.remove('launched', 'fueled');
    winBannerEl.classList.remove('show');
    micBtn.disabled = false;
    verifyBtn.disabled = false;
    transcriptEl.textContent = '';

    setFeedback(
      `Level ${level.toUpperCase()}: Read sentence 1 of ${sentences.length} aloud to earn +2 stars!`,
      ''
    );
    renderAll();
  }

  function setFeedback(message, type) {
    feedbackEl.textContent = message;
    feedbackEl.className = 'sr-feedback' + (type ? ` ${type}` : '');
  }

  function renderFuelMeter() {
    const cfg = LEVEL_CONFIG[currentLevel];
    const target = cfg.targetStars;
    const clampedStars = Math.min(earnedStars, target);
    const percent = Math.round((clampedStars / target) * 100);

    fuelTitleEl.textContent = `FUEL LEVEL (${target} Stars to Launch)`;
    fuelPercentEl.textContent = `${percent}% (${clampedStars} / ${target} Stars)`;
    fuelFillEl.style.width = `${percent}%`;
    levelStarsBadge.textContent = `⭐ Level Stars: ${clampedStars} / ${target}`;

    if (clampedStars > 0 && !isLaunched) {
      rocketEl.classList.add('fueled');
    }

    if (clampedStars >= target) {
      fuelStatusEl.textContent = 'Fuel tank is 100% full! Liftoff!';
      rocketEl.classList.remove('fueled');
      rocketEl.classList.add('launched');
      winBannerEl.classList.add('show');
      isLaunched = true;
      micBtn.disabled = true;
      verifyBtn.disabled = true;
    } else {
      const remainingStars = target - clampedStars;
      fuelStatusEl.textContent = `Earn ${remainingStars} more ${remainingStars === 1 ? 'star' : 'stars'} to launch!`;
    }
  }

  function renderSentencePrompt() {
    const cfg = LEVEL_CONFIG[currentLevel];
    const current = sentences[currentIndex] || sentences[sentences.length - 1];

    sentenceCounterEl.textContent = `Sentence ${Math.min(currentIndex + 1, sentences.length)} of ${sentences.length}`;
    patternTagEl.textContent = cfg.patternText;
    categoriesTagEl.textContent = `Categories: ${current.categories.join(' • ')}`;
    sentenceTextEl.textContent = current.text;

    wordChipsEl.innerHTML = '';
    current.words.forEach((w) => {
      const chip = document.createElement('div');
      chip.className = 'sr-word-chip';
      chip.innerHTML = `<span>${w.role} • ${w.category}</span>${w.text}`;
      wordChipsEl.appendChild(chip);
    });
  }

  function renderAll() {
    renderFuelMeter();
    renderSentencePrompt();
  }

  async function persistStarsToServer(sentenceText) {
    if (!endpoint) return;
    try {
      const formData = new URLSearchParams();
      formData.append('action', 'award_stars');
      formData.append('stars', String(STARS_PER_SENTENCE));
      formData.append('level', currentLevel);
      formData.append('sentence', sentenceText);

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData.toString()
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.total_stars === 'number') {
          totalStarsBadge.textContent = `🏆 Total Stars: ${data.total_stars}`;
        }
      }
    } catch (_) {
      // Keep local fuel meter responsive even if network request fails
    }
  }

  async function awardSentenceSuccess(spokenText) {
    const targetSentence = sentences[currentIndex];
    if (!targetSentence || targetSentence.solved || isLaunched) return;

    targetSentence.solved = true;
    earnedStars += STARS_PER_SENTENCE;

    if (spokenText) {
      transcriptEl.textContent = `سمعناك بتقول: "${spokenText}"`;
    }

    setFeedback(
      `Great job! +2 ⭐ added to the rocket fuel meter!`,
      'success'
    );

    await persistStarsToServer(targetSentence.text);

    const cfg = LEVEL_CONFIG[currentLevel];
    if (earnedStars >= cfg.targetStars) {
      renderFuelMeter();
      return;
    }

    if (currentIndex + 1 < sentences.length) {
      currentIndex += 1;
      renderAll();
    } else {
      renderFuelMeter();
    }
  }

  function isPronunciationMatch(spoken, target) {
    const normSpoken = normalizeArabic(spoken);
    const normTarget = normalizeArabic(target);
    if (!normSpoken || !normTarget) return false;
    if (normSpoken === normTarget || normSpoken.includes(normTarget)) return true;

    const targetWords = normTarget.split(' ').filter(Boolean);
    const spokenWords = normSpoken.split(' ').filter(Boolean);
    const matchedCount = targetWords.filter((tw) =>
      spokenWords.some((sw) => sw === tw || sw.includes(tw) || tw.includes(sw))
    ).length;

    return matchedCount >= Math.max(1, Math.ceil(targetWords.length * 0.6));
  }

  function speakTargetSentence() {
    const targetSentence = sentences[currentIndex];
    if (!targetSentence) return;

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(targetSentence.text);
      utterance.lang = 'ar-EG';
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  }

  async function startAudioCapture() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunks = [];
      mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunks.push(e.data);
      };
      mediaRecorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
      };
      mediaRecorder.start();
    } catch (_) {
      // Microphone permission declined or unavailable
    }
  }

  function stopAudioCapture() {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    }
  }

  function startSpeechRecognition() {
    if (isLaunched) return;

    const SpeechRecognitionCtor =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    const currentSentence = sentences[currentIndex];
    if (!currentSentence) return;

    if (!SpeechRecognitionCtor) {
      setFeedback(
        'Speech recognition is not supported in this browser. You can use "✅ I Read It! (+2 ⭐)" to test.',
        'retry'
      );
      return;
    }

    if (isListening) return;

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = 'ar-EG';
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;

    isListening = true;
    micBtn.classList.add('listening');
    micBtn.textContent = '🎙️ LISTENING...';
    setFeedback('Listening... read the sentence clearly!', '');
    startAudioCapture();

    let handledResult = false;

    recognition.onresult = async (event) => {
      handledResult = true;
      const alternatives = Array.from(event.results[0] || []).map((alt) => alt.transcript);
      const bestTranscript = alternatives[0] || '';
      transcriptEl.textContent = bestTranscript ? `سمعناك بتقول: "${bestTranscript}"` : '';

      const matched = alternatives.some((t) => isPronunciationMatch(t, currentSentence.text));
      if (matched) {
        await awardSentenceSuccess(bestTranscript);
      } else {
        setFeedback(
          `Almost! Try reading "${currentSentence.text}" again to earn +2 ⭐.`,
          'retry'
        );
      }
    };

    recognition.onerror = () => {
      handledResult = true;
      setFeedback(
        'Could not hear clearly. Try pressing the mic again or use "✅ I Read It! (+2 ⭐)".',
        'retry'
      );
    };

    recognition.onend = () => {
      stopAudioCapture();
      isListening = false;
      micBtn.classList.remove('listening');
      micBtn.textContent = '🎙️ PRESS TO SPEAK';
      if (!handledResult && !isLaunched) {
        setFeedback('No speech detected. Press the mic and try again!', 'retry');
      }
    };

    recognition.start();
  }

  levelBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const chosenLevel = btn.dataset.level;
      if (!LEVEL_CONFIG[chosenLevel]) return;
      currentLevel = chosenLevel;
      levelBtns.forEach((b) => b.classList.toggle('active', b === btn));
      buildRound(currentLevel);
    });
  });

  micBtn.addEventListener('click', startSpeechRecognition);
  listenBtn.addEventListener('click', speakTargetSentence);
  verifyBtn.addEventListener('click', () => {
    const currentSentence = sentences[currentIndex];
    if (currentSentence && !isLaunched) {
      awardSentenceSuccess(currentSentence.text);
    }
  });
  newRoundBtn.addEventListener('click', () => buildRound(currentLevel));

  // Initialize Easy level on load
  buildRound(currentLevel);
})();