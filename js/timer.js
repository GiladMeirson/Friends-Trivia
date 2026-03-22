/* ============================================
   FRIENDS TRIVIA GAME - Timer Module
   Circular SVG countdown timer with color transitions
   Uses requestAnimationFrame for smooth visuals
   ============================================ */

const Timer = (function () {
  const CIRCUMFERENCE = 2 * Math.PI * 54; // ~339.292

  let rafId = null;
  let totalDuration = 0;
  let displayedSeconds = -1; // track displayed integer to avoid redundant updates
  let startTime = 0;
  let isRunning = false;
  let onTickCallback = null;
  let onCompleteCallback = null;
  let stoppedTimeRemaining = 0; // frozen value when stopped

  // DOM elements (cached)
  let progressCircle = null;
  let timerTextEl = null;
  let timerContainer = null;

  function init() {
    progressCircle = document.getElementById('timer-progress');
    timerTextEl = document.getElementById('timer-text');
    timerContainer = document.getElementById('timer-container');
  }

  function start(duration, onTick, onComplete) {
    init();
    stop();

    totalDuration = duration;
    displayedSeconds = -1;
    stoppedTimeRemaining = duration;
    onTickCallback = onTick;
    onCompleteCallback = onComplete;
    isRunning = true;

    // Reset visual
    progressCircle.style.strokeDasharray = CIRCUMFERENCE;
    progressCircle.style.strokeDashoffset = '0';
    timerTextEl.textContent = duration;
    timerContainer.classList.remove('timer--yellow', 'timer--red', 'timer--critical');

    startTime = performance.now();

    // Start animation loop
    tick();
  }

  function tick() {
    if (!isRunning) return;

    var elapsed = (performance.now() - startTime) / 1000;
    var remaining = Math.max(0, totalDuration - elapsed);
    var currentSecond = Math.ceil(remaining);

    // Update ring position smoothly
    var progress = 1 - (remaining / totalDuration);
    progressCircle.style.strokeDashoffset = (CIRCUMFERENCE * progress).toFixed(2);

    // Update text and color only when second changes
    if (currentSecond !== displayedSeconds) {
      displayedSeconds = currentSecond;
      timerTextEl.textContent = currentSecond;
      updateTimerColor(currentSecond, totalDuration);

      if (onTickCallback && currentSecond < totalDuration) {
        onTickCallback(currentSecond);
      }
    }

    // Store for getTimeRemaining
    stoppedTimeRemaining = currentSecond;

    if (remaining <= 0) {
      // Time's up
      stoppedTimeRemaining = 0;
      timerTextEl.textContent = '0';
      progressCircle.style.strokeDashoffset = CIRCUMFERENCE;
      isRunning = false;
      if (onCompleteCallback) onCompleteCallback();
      return;
    }

    rafId = requestAnimationFrame(tick);
  }

  function updateTimerColor(secondsLeft, total) {
    var pct = secondsLeft / total;

    timerContainer.classList.remove('timer--yellow', 'timer--red', 'timer--critical');

    if (secondsLeft <= 5) {
      timerContainer.classList.add('timer--red', 'timer--critical');
    } else if (pct <= 0.25) {
      timerContainer.classList.add('timer--red');
    } else if (pct <= 0.5) {
      timerContainer.classList.add('timer--yellow');
    }
    // else default green (no class needed)
  }

  function stop() {
    isRunning = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function getTimeRemaining() {
    if (isRunning) {
      var elapsed = (performance.now() - startTime) / 1000;
      return Math.max(0, Math.ceil(totalDuration - elapsed));
    }
    return stoppedTimeRemaining;
  }

  function getTotalDuration() {
    return totalDuration;
  }

  function isActive() {
    return isRunning;
  }

  return {
    start: start,
    stop: stop,
    getTimeRemaining: getTimeRemaining,
    getTotalDuration: getTotalDuration,
    isActive: isActive
  };
})();
