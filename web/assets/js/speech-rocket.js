(() => {
  const HARDCODED_SENTENCES = {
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

  const STARS_PER_SENTENCE = 2;

  const bodyEl = document.body;
  const endpoint = bodyEl.dataset.endpoint || window.location.href;

  const levelButtons = Array.from(document.querySelectorAll('.sr-level-btn'));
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
  let currentIndex = 0;
  let completedIndices = new Set();
  let isAwarding = false;
  let recognition = null;
  let isListening = false;

  function getLevelList(level = currentLevel) {
    return HARDCODED_SENTENCES[level] || HARDCODED_SENTENCES.easy;
  }

  function getTargetStars() {
    return getLevelList().length * STARS_PER_SENTENCE;
  }

  function getLevelStars() {
    return completedIndices.size * STARS_PER_SENTENCE;
  }

  function normalizeArabic(str) {
    return (str || '')
      .replace(/[\u064B-\u065F\u0670]/g, '') // strip tashkeel
      .replace(/[إأآا]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[^\u0621-\u064A\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function setFeedback(message, type = '') {
    feedbackEl.textContent = message;
    feedbackEl.className = 'sr-feedback' + (type ? ` ${type}` : '');
  }

  function renderFuelMeter() {
    const levelStars = getLevelStars();
    const targetStars = getTargetStars();
    const pct = Math.min(100, Math.round((levelStars / targetStars) * 100));

    fuelTitleEl.textContent = `FUEL LEVEL (${targetStars} Stars to Launch)`;
    fuelPercentEl.textContent = `${pct}% (${levelStars} / ${targetStars} Stars)`;
    fuelFillEl.style.width = `${pct}%`;
    levelStarsBadge.textContent = `⭐ Level Stars: ${levelStars} / ${targetStars}`;

    rocketEl.classList.remove('fueled', 'launched');

    if (levelStars >= targetStars) {
      rocketEl.classList.add('fueled', 'launched');
      fuelStatusEl.textContent = `Fuel full (${targetStars}/${targetStars} stars)! Rocket launched! 🚀`;
      winBannerEl.classList.add('show');
    } else {
      winBannerEl.classList.remove('show');
      if (levelStars > 0) {
        rocketEl.classList.add('fueled');
      }
      const remaining = targetStars - levelStars;
      fuelStatusEl.textContent = `Earn ${remaining} more star${remaining === 1 ? '' : 's'} to launch! (+${STARS_PER_SENTENCE} stars per sentence)`;
    }
  }

  function renderSentence() {
    const list = getLevelList();
    if (currentIndex >= list.length) {
      currentIndex = 0;
    }
    const item = list[currentIndex];
    const levelLabel = currentLevel.charAt(0).toUpperCase() + currentLevel.slice(1);

    sentenceCounterEl.textContent = `Sentence ${currentIndex + 1} of ${list.length}`;
    patternTagEl.textContent = `Level: ${levelLabel} (${list.length} sentences)`;
    categoriesTagEl.textContent = `Topic: ${item.topic}`;
    sentenceTextEl.textContent = item.text;

    const words = item.text.split(/\s+/).filter(Boolean);
    wordChipsEl.innerHTML = '';
    words.forEach((word) => {
      const chip = document.createElement('div');
      chip.className = 'sr-word-chip';
      chip.innerHTML = `${word}<span>${item.meaning}</span>`;
      wordChipsEl.appendChild(chip);
    });

    const alreadyDone = completedIndices.has(currentIndex);
    if (alreadyDone) {
      setFeedback(`You already earned +${STARS_PER_SENTENCE} stars for this sentence! Try another or restart the level.`, 'success');
    } else {
      setFeedback(`Press the microphone and read "${item.text}" aloud to earn +${STARS_PER_SENTENCE} stars!`);
    }
    transcriptEl.textContent = '';
  }

  function speakCurrentSentence() {
    const item = getLevelList()[currentIndex];
    if (!item || !('speechSynthesis' in window)) {
      setFeedback('Audio playback is not supported in this browser.', 'retry');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(item.text);
    utterance.lang = 'ar-EG';
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  }

  async function awardStarsForCurrentSentence(spokenTranscript = '') {
    if (isAwarding) return;

    if (completedIndices.has(currentIndex)) {
      setFeedback('Already awarded for this sentence! Moving to the next sentence...', 'success');
      advanceToNextSentence();
      return;
    }

    isAwarding = true;
    micBtn.disabled = true;
    verifyBtn.disabled = true;

    const item = getLevelList()[currentIndex];

    try {
      const formData = new URLSearchParams();
      formData.append('action', 'award_stars');
      formData.append('stars', String(STARS_PER_SENTENCE));
      formData.append('level', currentLevel);
      formData.append('sentence', item.text);

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData.toString()
      });
      const data = await res.json();

      completedIndices.add(currentIndex);
      if (typeof data.total_stars === 'number') {
        totalStarsBadge.textContent = `🏆 Total Stars: ${data.total_stars}`;
      }

      renderFuelMeter();
      setFeedback(`Awesome! +${STARS_PER_SENTENCE} stars earned for "${item.text}"!`, 'success');
      if (spokenTranscript) {
        transcriptEl.textContent = `Heard: ${spokenTranscript}`;
      }

      setTimeout(() => {
        advanceToNextSentence();
      }, 950);
    } catch (err) {
      completedIndices.add(currentIndex);
      renderFuelMeter();
      setFeedback(`Great job! +${STARS_PER_SENTENCE} stars earned!`, 'success');
      setTimeout(() => {
        advanceToNextSentence();
      }, 950);
    } finally {
      isAwarding = false;
      micBtn.disabled = false;
      verifyBtn.disabled = false;
    }
  }

  function advanceToNextSentence() {
    const list = getLevelList();
    for (let offset = 1; offset <= list.length; offset++) {
      const nextIdx = (currentIndex + offset) % list.length;
      if (!completedIndices.has(nextIdx)) {
        currentIndex = nextIdx;
        renderSentence();
        return;
      }
    }
    currentIndex = (currentIndex + 1) % list.length;
    renderSentence();
  }

  function evaluateSpokenText(transcript) {
    const item = getLevelList()[currentIndex];
    const targetNorm = normalizeArabic(item.text);
    const spokenNorm = normalizeArabic(transcript);
    transcriptEl.textContent = `Heard: ${transcript}`;

    if (!spokenNorm) {
      setFeedback("I didn't catch that clearly. Try reading the sentence again!", 'retry');
      return;
    }

    const targetWords = targetNorm.split(' ').filter(Boolean);
    const spokenWords = new Set(spokenNorm.split(' ').filter(Boolean));
    const matchedCount = targetWords.filter((w) => spokenWords.has(w)).length;
    const ratio = targetWords.length > 0 ? matchedCount / targetWords.length : 0;

    if (spokenNorm.includes(targetNorm) || ratio >= 0.5) {
      awardStarsForCurrentSentence(transcript);
    } else {
      setFeedback(`Good try! You said "${transcript}". Try saying "${item.text}" again or tap "✅ I Read It!".`, 'retry');
    }
  }

  function setupSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      return null;
    }
    const rec = new SpeechRecognition();
    rec.lang = 'ar-EG';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      isListening = true;
      micBtn.classList.add('listening');
      micBtn.textContent = '🛑 LISTENING...';
      setFeedback('Speak clearly in Egyptian Arabic...');
    };

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      evaluateSpokenText(transcript);
    };

    rec.onerror = () => {
      setFeedback('Microphone couldn’t hear clearly. Try again or tap "✅ I Read It!".', 'retry');
    };

    rec.onend = () => {
      isListening = false;
      micBtn.classList.remove('listening');
      micBtn.textContent = '🎙️ PRESS TO SPEAK';
    };

    return rec;
  }

  function switchLevel(level) {
    if (!HARDCODED_SENTENCES[level]) return;
    currentLevel = level;
    currentIndex = 0;
    completedIndices = new Set();

    levelButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.level === level);
    });

    renderFuelMeter();
    renderSentence();
  }

  levelButtons.forEach((btn) => {
    btn.addEventListener('click', () => switchLevel(btn.dataset.level));
  });

  newRoundBtn.addEventListener('click', () => {
    switchLevel(currentLevel);
  });

  listenBtn.addEventListener('click', speakCurrentSentence);

  verifyBtn.addEventListener('click', () => {
    awardStarsForCurrentSentence('');
  });

  micBtn.addEventListener('click', () => {
    if (!recognition) {
      recognition = setupSpeechRecognition();
    }
    if (!recognition) {
      setFeedback('Speech recognition isn’t supported in this browser—use "🔊 Listen" or "✅ I Read It!" to earn stars.', 'retry');
      return;
    }
    if (isListening) {
      recognition.stop();
    } else {
      try {
        recognition.start();
      } catch (e) {
        setFeedback('Microphone is already starting—please wait a moment.', 'retry');
      }
    }
  });

  // Initial render
  renderFuelMeter();
  renderSentence();
})();