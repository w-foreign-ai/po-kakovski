// Логика игрового таймера «ПО-КАКОВСКИ?!»
(() => {
  const timerBtn = document.getElementById('timer');
  const numEl = document.getElementById('num');
  const hintEl = document.getElementById('hint');
  const progressRect = document.getElementById('progressRect');
  const resetBtn = document.getElementById('resetBtn');
  const soundBtn = document.getElementById('soundBtn');

  const shopwrap = document.getElementById('shopwrap');
  const moreBtn = document.getElementById('moreBtn');

  const rulesBtn = document.getElementById('rulesBtn');
  const rulesModal = document.getElementById('rulesModal');
  const rulesBackdrop = document.getElementById('rulesBackdrop');
  const closeRulesBtn = document.getElementById('closeRulesBtn');

  // Длина периметра SVG-прямоугольника для плавного прогресс-бара
  const ringLength = progressRect.getTotalLength();
  progressRect.style.strokeDasharray = `${ringLength}`;
  progressRect.style.strokeDashoffset = '0';

  let duration = 60;
  let remaining = 60;
  let state = 'idle'; // 'idle' | 'running' | 'zero'
  let intervalId = null;
  let soundEnabled = true;
  let audioCtx = null;

  // Инициализация Web Audio API по действию пользователя
  function ensureAudio() {
    if (!soundEnabled) return null;
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    return audioCtx;
  }

  // Простой синтезатор игровых звуков (с гарантированным resume AudioContext)
  function playTone(freq, durationSec, type = 'sine', volume = 0.2, delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;

    const trigger = () => {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    };

    if (ctx.state === 'suspended') {
      ctx.resume().then(trigger).catch(() => {});
    } else {
      trigger();
    }
  }

  function playStartSound() {
    playTone(523.25, 0.09, 'triangle', 0.26, 0);
    playTone(783.99, 0.14, 'triangle', 0.26, 0.07);
  }

  function playTickSound(isUrgent) {
    if (isUrgent) {
      playTone(880, 0.08, 'square', 0.18, 0);
    } else {
      playTone(520, 0.05, 'triangle', 0.14, 0);
    }
  }

  function playFinishSound() {
    playTone(587.33, 0.14, 'sawtooth', 0.24, 0);
    playTone(493.88, 0.14, 'sawtooth', 0.24, 0.14);
    playTone(392.0, 0.34, 'sawtooth', 0.28, 0.28);
    if (navigator.vibrate) {
      navigator.vibrate([160, 80, 220]);
    }
  }

  let lastRenderedText = '';

  // Рендер числа по разрядам в фиксированные ячейки, чтобы цифры не дёргались
  function renderDigits(value) {
    const text = String(value);
    if (text === lastRenderedText) return;
    lastRenderedText = text;

    numEl.textContent = '';
    for (const ch of text) {
      const span = document.createElement('span');
      span.className = 'timer__digit';
      span.textContent = ch;
      numEl.appendChild(span);
    }
  }

  // Обновление визуального состояния кнопки и прогресса (от 12 часов по часовой)
  function render() {
    renderDigits(remaining);

    const ratio = duration > 0 ? remaining / duration : 0;
    const offset = -ringLength * (1 - ratio);
    progressRect.style.strokeDashoffset = `${offset}`;

    timerBtn.classList.remove('is-running', 'is-urgent', 'is-zero');

    if (state === 'idle') {
      hintEl.textContent = 'Жми кнопку, чтобы запустить обратный отсчёт!';
      timerBtn.setAttribute('aria-label', 'Запустить таймер');
    } else if (state === 'running') {
      timerBtn.classList.add('is-running');
      if (remaining <= 10 && remaining > 0) {
        timerBtn.classList.add('is-urgent');
        hintEl.textContent = 'Осталось совсем чуть-чуть!';
      } else {
        hintEl.textContent = 'Время пошло! Объясняй слова!';
      }
      timerBtn.setAttribute('aria-label', 'Таймер запущен');
    } else if (state === 'zero') {
      timerBtn.classList.add('is-zero');
      hintEl.textContent = 'Время вышло! Жми на кнопку для нового раунда.';
      timerBtn.setAttribute('aria-label', 'Запустить новый раунд');
    }
  }

  function popNumber() {
    numEl.classList.remove('is-pop');
    // Перезапуск CSS-анимации
    void numEl.offsetWidth;
    numEl.classList.add('is-pop');
    window.setTimeout(() => numEl.classList.remove('is-pop'), 150);
  }

  function stopInterval() {
    if (intervalId !== null) {
      window.clearInterval(intervalId);
      intervalId = null;
    }
  }

  function startTimer() {
    if (state === 'zero') {
      remaining = duration;
    }
    state = 'running';
    playStartSound();

    // Как в оригинале: при старте с полного значения сразу тикаем на 1 секунду
    if (remaining === duration) {
      remaining = Math.max(0, remaining - 1);
      popNumber();
    }
    render();

    stopInterval();
    intervalId = window.setInterval(() => {
      remaining = Math.max(0, remaining - 1);
      popNumber();

      if (remaining === 0) {
        stopInterval();
        state = 'zero';
        playFinishSound();
        render();
        return;
      }

      playTickSound(remaining <= 10);
      render();
    }, 1000);
  }

  function resetTimer() {
    stopInterval();
    remaining = duration;
    state = 'idle';
    render();
  }

  function handleMainAction() {
    if (state === 'idle' || state === 'zero') {
      startTimer();
    }
  }

  // События таймера
  timerBtn.addEventListener('click', handleMainAction);
  resetBtn.addEventListener('click', resetTimer);

  // Переключатель звука
  soundBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundBtn.classList.toggle('is-muted', !soundEnabled);
    soundBtn.setAttribute('aria-pressed', String(soundEnabled));
    if (soundEnabled) {
      playTone(660, 0.08, 'triangle', 0.12);
    }
  });

  // Выдвижная панель магазинов
  moreBtn.addEventListener('click', () => {
    const isOpen = shopwrap.classList.toggle('is-open');
    moreBtn.setAttribute('aria-expanded', String(isOpen));
  });

  // Модальное окно правил
  function openRules() {
    rulesModal.hidden = false;
  }

  function closeRules() {
    rulesModal.hidden = true;
  }

  rulesBtn.addEventListener('click', openRules);
  closeRulesBtn.addEventListener('click', closeRules);
  rulesBackdrop.addEventListener('click', closeRules);

  // Горячие клавиши для десктопа
  document.addEventListener('keydown', (event) => {
    if (!rulesModal.hidden) {
      if (event.key === 'Escape') {
        closeRules();
      }
      return;
    }

    if (event.code === 'Space') {
      event.preventDefault();
      handleMainAction();
    } else if (event.key === 'r' || event.key === 'R' || event.key === 'к' || event.key === 'К') {
      resetTimer();
    }
  });

  render();
})();
