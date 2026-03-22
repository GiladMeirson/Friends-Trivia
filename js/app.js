/* ============================================
   FRIENDS TRIVIA GAME - App Module
   Game state machine, scoring, orchestration
   ============================================ */

const App = (function () {
  const BASE_POINTS = 1000;

  const TIMER_MAP = {
    easy: 30,
    medium: 20,
    hard: 15,
    'ultra-hard': 10
  };

  const CHARACTER_RANKS = [
    { min: 96, text: 'אתה מוניקה - מושלם!', key: 'monica' },
    { min: 81, text: "אתה ג'ואי - How you doin'?", key: 'joey' },
    { min: 61, text: "אתה צ'נדלר", key: 'chandler' },
    { min: 41, text: 'אתה רוס', key: 'ross' },
    { min: 21, text: "אתה ג'ייניס", key: 'janice' },
    { min: 0,  text: 'אתה גנטר', key: 'gunther' }
  ];

  // Category merge map and display config
  const CATEGORY_MERGE = {
    'בניין': 'דירות ובניין',
    'דירות': 'דירות ובניין',
    'רוס וצ\'נדלר': 'צ\'נדלר',
    'continuity': 'שגיאות רצף',
    'background': 'פרטי רקע',
    'props': 'אביזרים',
    'lines': 'משפטים'
  };

  const CATEGORY_CONFIG = {
    "ג'ואי":         { color: '#EF5350', initial: "ג'" },
    'שאלון הדירה':   { color: '#FF7043', initial: '?' },
    'דירות ובניין':  { color: '#8D6E63', initial: 'ד' },
    "צ'נדלר":        { color: '#42A5F5', initial: "צ'" },
    'פיבי':          { color: '#FFCA28', initial: 'פ' },
    'רוס':           { color: '#66BB6A', initial: 'ר' },
    'מוניקה':        { color: '#AB47BC', initial: 'מ' },
    "רייצ'ל":        { color: '#EC407A', initial: "ר'" },
    'כללי':          { color: '#78909C', initial: 'כ' },
    'שגיאות רצף':   { color: '#7E57C2', initial: 'ש' },
    'פרטי רקע':     { color: '#26A69A', initial: 'פ' },
    'אביזרים':      { color: '#FFA726', initial: 'א' },
    'משפטים':       { color: '#EF5350', initial: 'מ' }
  };

  // Game State
  var state = {
    currentScreen: 'welcome',
    previousScreen: null,
    config: {
      sessionLength: 10,
      difficulty: 'medium',
      timerDuration: 20
    },
    game: {
      questions: [],
      currentIndex: 0,
      score: 0,
      answers: [],
      isActive: false,
      isProcessingAnswer: false
    },
    results: {
      totalScore: 0,
      accuracy: 0,
      averageTime: 0,
      correctCount: 0,
      totalQuestions: 0,
      characterText: '',
      characterKey: ''
    },
    funMode: {
      categories: [],
      selectedCategory: null,
      difficultyFilter: 'all',
      cards: [],
      currentCardIndex: 0,
      isFlipped: false
    }
  };

  // ----- Initialization -----

  function init() {
    UI.initToggleGroups();
    bindEvents();
    updateSessionLengthAvailability('medium'); // default difficulty
  }

  function bindEvents() {
    // Welcome screen
    document.getElementById('btn-start').addEventListener('click', showSetup);
    document.getElementById('btn-leaderboard-link').addEventListener('click', function () {
      state.previousScreen = 'welcome';
      showLeaderboard();
    });

    // Setup screen
    document.getElementById('btn-back-setup').addEventListener('click', showWelcome);
    document.getElementById('btn-start-game').addEventListener('click', startGame);

    // Update session length availability when difficulty changes
    document.getElementById('difficulty').addEventListener('click', function (e) {
      var btn = e.target.closest('.toggle-btn');
      if (!btn) return;
      setTimeout(function () {
        var diffBtn = document.querySelector('#difficulty .toggle-btn--active');
        if (diffBtn) {
          updateSessionLengthAvailability(diffBtn.getAttribute('data-value'));
        }
      }, 0);
    });

    // Results screen
    document.getElementById('btn-save-score').addEventListener('click', function () {
      UI.showNameInput();
    });

    document.getElementById('btn-confirm-save').addEventListener('click', saveScore);

    document.getElementById('player-name').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        saveScore();
      }
    });

    document.getElementById('btn-play-again').addEventListener('click', showSetup);
    document.getElementById('btn-home').addEventListener('click', showWelcome);

    // Leaderboard screen
    document.getElementById('btn-back-leaderboard').addEventListener('click', function () {
      if (state.previousScreen === 'results') {
        UI.transitionTo('screen-results');
      } else {
        showWelcome();
      }
    });

    document.getElementById('btn-clear-leaderboard').addEventListener('click', showClearDialog);

    // Dialog
    document.getElementById('dialog-cancel').addEventListener('click', hideDialog);
    document.getElementById('dialog-confirm').addEventListener('click', function () {
      Leaderboard.clear();
      Leaderboard.render('leaderboard-table');
      hideDialog();
    });

    // Close dialog on overlay click
    document.getElementById('dialog-overlay').addEventListener('click', function (e) {
      if (e.target === this) hideDialog();
    });

    // Keyboard: Escape to close dialog
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var dialog = document.getElementById('dialog-overlay');
        if (!dialog.hidden) hideDialog();
      }
    });

    // Fun Mode
    document.getElementById('btn-fun-mode').addEventListener('click', showFunCategories);
    document.getElementById('btn-back-fun').addEventListener('click', showWelcome);

    // Fun mode difficulty filter
    document.getElementById('fun-difficulty').addEventListener('click', function (e) {
      var btn = e.target.closest('.toggle-btn');
      if (!btn) return;
      setTimeout(function () {
        var diffFilter = getFunDifficultyFilter();
        state.funMode.difficultyFilter = diffFilter;
        state.funMode.categories = buildCategories(diffFilter);
        UI.renderCategoryGrid(state.funMode.categories, selectFunCategory);
      }, 0);
    });
    document.getElementById('btn-back-cards').addEventListener('click', showFunCategories);

    // Flip card
    document.getElementById('flip-card').addEventListener('click', toggleFlipCard);
    document.getElementById('flip-card').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleFlipCard();
      }
    });

    // Card navigation
    document.getElementById('btn-prev-card').addEventListener('click', prevCard);
    document.getElementById('btn-next-card').addEventListener('click', nextCard);

    // Keyboard navigation for flashcards
    document.addEventListener('keydown', function (e) {
      if (state.currentScreen !== 'fun-cards') return;
      if (e.key === 'ArrowRight') prevCard();   // RTL: right = previous
      if (e.key === 'ArrowLeft') nextCard();     // RTL: left = next
    });
  }

  // ----- Navigation -----

  function showWelcome() {
    state.currentScreen = 'welcome';
    UI.transitionTo('screen-welcome');
  }

  function showSetup() {
    state.currentScreen = 'setup';
    UI.transitionTo('screen-setup');
  }

  function showLeaderboard() {
    state.currentScreen = 'leaderboard';
    Leaderboard.render('leaderboard-table');
    UI.transitionTo('screen-leaderboard');
  }

  function showClearDialog() {
    document.getElementById('dialog-overlay').hidden = false;
  }

  function hideDialog() {
    document.getElementById('dialog-overlay').hidden = true;
  }

  // ----- Session Length Availability -----

  function updateSessionLengthAvailability(difficulty) {
    var available = questionsData.questions.filter(function (q) {
      return q.difficulty === difficulty;
    }).length;

    var buttons = document.querySelectorAll('#session-length .toggle-btn');
    var activeDisabled = false;

    buttons.forEach(function (btn) {
      var value = parseInt(btn.getAttribute('data-value'));
      if (value > available) {
        btn.disabled = true;
        btn.classList.add('toggle-btn--disabled');
        btn.setAttribute('aria-disabled', 'true');
        if (btn.classList.contains('toggle-btn--active')) {
          btn.classList.remove('toggle-btn--active');
          btn.setAttribute('aria-checked', 'false');
          activeDisabled = true;
        }
      } else {
        btn.disabled = false;
        btn.classList.remove('toggle-btn--disabled');
        btn.removeAttribute('aria-disabled');
      }
    });

    // If the active button was disabled, select the largest available option
    if (activeDisabled) {
      var best = null;
      buttons.forEach(function (btn) {
        if (btn.disabled) return;
        var value = parseInt(btn.getAttribute('data-value'));
        if (!best || value > parseInt(best.getAttribute('data-value'))) {
          best = btn;
        }
      });
      if (best) {
        best.classList.add('toggle-btn--active');
        best.setAttribute('aria-checked', 'true');
      }
    }
  }

  // ----- Game Flow -----

  function startGame() {
    var setup = UI.getSetupValues();
    state.config.sessionLength = setup.sessionLength;
    state.config.difficulty = setup.difficulty;
    state.config.timerDuration = TIMER_MAP[setup.difficulty] || setup.timerDuration;

    // Select random questions filtered by difficulty
    state.game.questions = selectQuestions(state.config.sessionLength, state.config.difficulty);
    state.config.sessionLength = state.game.questions.length;
    state.game.currentIndex = 0;
    state.game.score = 0;
    state.game.answers = [];
    state.game.isActive = true;
    state.game.isProcessingAnswer = false;

    // Reset progress bar
    document.getElementById('progress-fill').style.width = '0%';

    state.currentScreen = 'game';
    UI.transitionTo('screen-game');

    // Short delay before loading first question (let screen transition finish)
    setTimeout(function () {
      loadQuestion(0);
    }, 400);
  }

  function selectQuestions(count, difficulty) {
    var pool = questionsData.questions.filter(function (q) {
      return q.difficulty === difficulty;
    });
    // Fisher-Yates shuffle
    for (var i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var temp = pool[i];
      pool[i] = pool[j];
      pool[j] = temp;
    }
    return pool.slice(0, Math.min(count, pool.length));
  }

  function loadQuestion(index) {
    state.game.currentIndex = index;
    state.game.isProcessingAnswer = false;

    var question = state.game.questions[index];
    var total = state.config.sessionLength;

    UI.updateTopBar(index, total, state.game.score);
    UI.updateProgressBar(index, total);
    UI.renderQuestion(question, handleAnswer);

    // Start timer
    Timer.start(
      state.config.timerDuration,
      function onTick(remaining) {
        // Could update score display or add urgency effects here
      },
      function onComplete() {
        handleTimeout();
      }
    );
  }

  function handleAnswer(selectedIndex) {
    if (state.game.isProcessingAnswer) return;
    state.game.isProcessingAnswer = true;

    Timer.stop();

    var question = state.game.questions[state.game.currentIndex];
    var isCorrect = selectedIndex === question.correctAnswer;
    var timeRemaining = Timer.getTimeRemaining();
    var totalTime = state.config.timerDuration;

    var pointsEarned = 0;
    if (isCorrect) {
      pointsEarned = BASE_POINTS * (timeRemaining / totalTime);
    }

    state.game.score += pointsEarned;

    state.game.answers.push({
      questionId: question.id,
      selectedAnswer: selectedIndex,
      correct: isCorrect,
      timeRemaining: timeRemaining,
      pointsEarned: pointsEarned
    });

    // Update score display immediately
    UI.updateTopBar(state.game.currentIndex, state.config.sessionLength, state.game.score);

    UI.showAnswerFeedback(
      selectedIndex,
      question.correctAnswer,
      pointsEarned,
      question.explanation,
      nextQuestion
    );
  }

  function handleTimeout() {
    if (state.game.isProcessingAnswer) return;
    state.game.isProcessingAnswer = true;

    var question = state.game.questions[state.game.currentIndex];

    state.game.answers.push({
      questionId: question.id,
      selectedAnswer: -1,
      correct: false,
      timeRemaining: 0,
      pointsEarned: 0
    });

    UI.showAnswerFeedback(
      -1,
      question.correctAnswer,
      0,
      question.explanation,
      nextQuestion
    );
  }

  function nextQuestion() {
    var nextIndex = state.game.currentIndex + 1;

    if (nextIndex >= state.config.sessionLength) {
      endGame();
    } else {
      loadQuestion(nextIndex);
    }
  }

  function endGame() {
    state.game.isActive = false;
    Timer.stop();

    var results = computeResults();
    state.results = results;

    state.currentScreen = 'results';
    UI.transitionTo('screen-results');

    // Small delay for screen transition
    setTimeout(function () {
      UI.renderResults(results);
      UI.renderReviewList(state.game.answers, state.game.questions);
    }, 300);
  }

  // ----- Scoring & Results -----

  function computeResults() {
    var answers = state.game.answers;
    var totalQuestions = state.config.sessionLength;
    var correctAnswers = answers.filter(function (a) { return a.correct; });
    var totalScore = answers.reduce(function (sum, a) { return sum + a.pointsEarned; }, 0);
    var accuracy = (correctAnswers.length / totalQuestions) * 100;

    var totalTimeUsed = answers.reduce(function (sum, a) {
      return sum + (state.config.timerDuration - a.timeRemaining);
    }, 0);
    var averageTime = totalTimeUsed / totalQuestions;

    var rank = getCharacterRank(accuracy);

    return {
      totalScore: Math.round(totalScore),
      accuracy: Math.round(accuracy),
      averageTime: averageTime.toFixed(1),
      correctCount: correctAnswers.length,
      totalQuestions: totalQuestions,
      characterText: rank.text,
      characterKey: rank.key
    };
  }

  function getCharacterRank(accuracy) {
    for (var i = 0; i < CHARACTER_RANKS.length; i++) {
      if (accuracy >= CHARACTER_RANKS[i].min) {
        return CHARACTER_RANKS[i];
      }
    }
    return CHARACTER_RANKS[CHARACTER_RANKS.length - 1];
  }

  // ----- Fun Mode -----

  function buildCategories(difficultyFilter) {
    var categoryMap = {};

    questionsData.questions.forEach(function (q) {
      if (difficultyFilter && difficultyFilter !== 'all' && q.difficulty !== difficultyFilter) {
        return;
      }
      var cat = q.category;
      // Merge small categories
      if (CATEGORY_MERGE[cat]) {
        cat = CATEGORY_MERGE[cat];
      }
      if (!categoryMap[cat]) {
        categoryMap[cat] = [];
      }
      categoryMap[cat].push(q);
    });

    // Convert to array and sort by count descending
    var categories = [];
    for (var name in categoryMap) {
      if (categoryMap.hasOwnProperty(name)) {
        var config = CATEGORY_CONFIG[name] || { color: '#D4763B', initial: name.charAt(0) };
        categories.push({
          name: name,
          questions: categoryMap[name],
          count: categoryMap[name].length,
          color: config.color,
          initial: config.initial
        });
      }
    }

    categories.sort(function (a, b) { return b.count - a.count; });
    return categories;
  }

  function getFunDifficultyFilter() {
    var btn = document.querySelector('#fun-difficulty .toggle-btn--active');
    return btn ? btn.getAttribute('data-value') : 'all';
  }

  function showFunCategories() {
    state.currentScreen = 'fun-categories';
    var diffFilter = getFunDifficultyFilter();
    state.funMode.difficultyFilter = diffFilter;
    state.funMode.categories = buildCategories(diffFilter);
    UI.transitionTo('screen-fun-categories');

    setTimeout(function () {
      UI.renderCategoryGrid(state.funMode.categories, selectFunCategory);
    }, 300);
  }

  function selectFunCategory(categoryName) {
    var cat = state.funMode.categories.filter(function (c) {
      return c.name === categoryName;
    })[0];

    if (!cat) return;

    state.funMode.selectedCategory = cat;
    state.funMode.cards = cat.questions;
    state.funMode.currentCardIndex = 0;
    state.funMode.isFlipped = false;

    state.currentScreen = 'fun-cards';
    UI.transitionTo('screen-fun-cards');

    setTimeout(function () {
      UI.renderFlashcard(
        state.funMode.cards[0],
        0,
        state.funMode.cards.length
      );
      UI.updateCardNavigation(0, state.funMode.cards.length);

      // Update header
      document.getElementById('fun-header-category').textContent = cat.name;
      document.getElementById('fun-header-count').textContent =
        cat.count + ' שאלות';
    }, 300);
  }

  function toggleFlipCard() {
    state.funMode.isFlipped = !state.funMode.isFlipped;
    UI.flipCurrentCard(state.funMode.isFlipped);
  }

  function nextCard() {
    var total = state.funMode.cards.length;
    var next = state.funMode.currentCardIndex + 1;
    if (next >= total) return;

    state.funMode.currentCardIndex = next;
    state.funMode.isFlipped = false;
    UI.flipCurrentCard(false);

    setTimeout(function () {
      UI.renderFlashcard(state.funMode.cards[next], next, total);
      UI.updateCardNavigation(next, total);
    }, 100);
  }

  function prevCard() {
    var prev = state.funMode.currentCardIndex - 1;
    if (prev < 0) return;

    state.funMode.currentCardIndex = prev;
    state.funMode.isFlipped = false;
    UI.flipCurrentCard(false);

    setTimeout(function () {
      UI.renderFlashcard(
        state.funMode.cards[prev],
        prev,
        state.funMode.cards.length
      );
      UI.updateCardNavigation(prev, state.funMode.cards.length);
    }, 100);
  }

  // ----- Leaderboard -----

  function saveScore() {
    var nameInput = document.getElementById('player-name');
    var name = nameInput.value.trim();

    if (!name) {
      nameInput.style.borderColor = 'var(--wrong-red)';
      nameInput.focus();
      setTimeout(function () {
        nameInput.style.borderColor = '';
      }, 1500);
      return;
    }

    Leaderboard.save({
      name: name,
      score: state.results.totalScore,
      sessionLength: state.config.sessionLength,
      difficulty: state.config.difficulty
    });

    // Show leaderboard
    state.previousScreen = 'results';
    showLeaderboard();
  }

  // ----- Start -----

  // Auto-init when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return {
    getState: function () { return state; }
  };
})();
