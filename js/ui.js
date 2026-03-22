/* ============================================
   FRIENDS TRIVIA GAME - UI Module
   DOM rendering, screen transitions, animations
   ============================================ */

const UI = (function () {
  const ANSWER_LABELS = ['א', 'ב', 'ג', 'ד'];
  const FEEDBACK_DELAY = 2800; // ms to show feedback before next question
  let currentScreen = null;

  // ----- Screen Transitions -----

  function transitionTo(screenId) {
    var current = document.querySelector('.screen--active');
    var next = document.getElementById(screenId);

    if (!next) return;

    if (current && current.id !== screenId) {
      current.classList.add('screen--exiting');
      // Use timeout as fallback since animationend may not fire reliably with child animations
      var exitDone = false;
      function cleanupCurrent() {
        if (exitDone) return;
        exitDone = true;
        current.classList.remove('screen--active', 'screen--exiting');
      }
      current.addEventListener('animationend', function handler(e) {
        if (e.target !== current) return; // Ignore child animations
        cleanupCurrent();
        current.removeEventListener('animationend', handler);
      });
      // Fallback timeout in case animationend doesn't fire on the screen element
      setTimeout(cleanupCurrent, 250);

      setTimeout(function () {
        next.classList.add('screen--active', 'screen--entering');
        next.addEventListener('animationend', function handler2(e) {
          if (e.target !== next) return;
          next.classList.remove('screen--entering');
          next.removeEventListener('animationend', handler2);
        });
      }, 200);
    } else if (!current) {
      next.classList.add('screen--active');
    }

    currentScreen = screenId;
  }

  // ----- Setup Screen -----

  function initToggleGroups() {
    var groups = document.querySelectorAll('.toggle-group');
    groups.forEach(function (group) {
      var buttons = group.querySelectorAll('.toggle-btn');
      buttons.forEach(function (btn) {
        btn.addEventListener('click', function () {
          // Deactivate all in group
          buttons.forEach(function (b) {
            b.classList.remove('toggle-btn--active');
            b.setAttribute('aria-checked', 'false');
          });
          // Activate clicked
          btn.classList.add('toggle-btn--active');
          btn.setAttribute('aria-checked', 'true');
        });

        // Keyboard support for radiogroup
        btn.addEventListener('keydown', function (e) {
          var allBtns = Array.from(buttons);
          var idx = allBtns.indexOf(btn);
          var nextIdx = -1;

          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            // RTL: ArrowRight = previous visually, but next in DOM for RTL
            nextIdx = (idx + 1) % allBtns.length;
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
            nextIdx = (idx - 1 + allBtns.length) % allBtns.length;
          }

          if (nextIdx >= 0) {
            e.preventDefault();
            allBtns[nextIdx].click();
            allBtns[nextIdx].focus();
          }
        });
      });
    });
  }

  function getSetupValues() {
    var lengthBtn = document.querySelector('#session-length .toggle-btn--active');
    var diffBtn = document.querySelector('#difficulty .toggle-btn--active');

    return {
      sessionLength: parseInt(lengthBtn.getAttribute('data-value')),
      difficulty: diffBtn.getAttribute('data-value'),
      timerDuration: parseInt(diffBtn.getAttribute('data-timer'))
    };
  }

  // ----- Game Screen -----

  function updateTopBar(currentIndex, totalQuestions, score) {
    document.getElementById('question-counter').textContent =
      'שאלה ' + (currentIndex + 1) + ' מתוך ' + totalQuestions;
    document.getElementById('score-display').textContent =
      'ניקוד: ' + Math.round(score).toLocaleString();
  }

  function updateProgressBar(currentIndex, totalQuestions) {
    var pct = ((currentIndex + 1) / totalQuestions) * 100;
    document.getElementById('progress-fill').style.width = pct + '%';
  }

  function renderQuestion(question, onAnswer) {
    // Category badge
    var categoryBadge = document.getElementById('category-badge');
    var categoryIcon = document.getElementById('category-icon');
    var categoryText = document.getElementById('category-text');

    categoryIcon.textContent = question.category.charAt(0);
    categoryText.textContent = question.category + ' | עונה ' + question.season + ', פרק ' + question.episode;
    categoryBadge.classList.remove('category-badge--enter');
    void categoryBadge.offsetWidth; // force reflow
    categoryBadge.classList.add('category-badge--enter');

    // Question text
    var questionCard = document.getElementById('question-card');
    document.getElementById('question-text').textContent = question.question;
    questionCard.classList.remove('question-card--enter');
    void questionCard.offsetWidth;
    questionCard.classList.add('question-card--enter');

    // Hide feedback elements
    document.getElementById('explanation-box').hidden = true;
    document.getElementById('explanation-box').classList.remove('explanation-box--enter');
    document.getElementById('points-float').hidden = true;
    var timeoutOverlay = document.getElementById('timeout-overlay');
    timeoutOverlay.hidden = true;
    timeoutOverlay.classList.remove('timeout-overlay--show', 'timeout-overlay--hide');

    // Render answer cards
    var grid = document.getElementById('answers-grid');
    grid.innerHTML = '';

    question.options.forEach(function (option, index) {
      var card = document.createElement('button');
      card.className = 'answer-card';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', ANSWER_LABELS[index] + ': ' + option);

      card.innerHTML =
        '<span class="answer-label">' + ANSWER_LABELS[index] + '</span>' +
        '<span class="answer-text">' + escapeHtml(option) + '</span>' +
        '<span class="answer-icon">' +
          '<svg width="24" height="24"><use href="#icon-check"/></svg>' +
        '</span>';

      card.addEventListener('click', function () {
        if (card.classList.contains('answer-card--disabled')) return;
        onAnswer(index);
      });

      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (!card.classList.contains('answer-card--disabled')) {
            onAnswer(index);
          }
        }
      });

      grid.appendChild(card);

      // Staggered entrance animation
      setTimeout(function () {
        card.classList.add('anim-stagger-in');
      }, index * 60);
    });
  }

  function showAnswerFeedback(selectedIndex, correctIndex, points, explanation, onNext) {
    var cards = document.querySelectorAll('.answer-card');
    var isCorrect = selectedIndex === correctIndex;
    var isTimeout = selectedIndex === -1;

    // Disable all cards immediately
    cards.forEach(function (card, i) {
      card.classList.add('answer-card--disabled');

      if (i === correctIndex) {
        card.classList.add('answer-card--correct');
        // Change icon to check
        card.querySelector('.answer-icon').innerHTML =
          '<svg width="24" height="24"><use href="#icon-check"/></svg>';
      } else if (i === selectedIndex && !isCorrect) {
        card.classList.add('answer-card--wrong', 'anim-shake');
        // Change icon to X
        card.querySelector('.answer-icon').innerHTML =
          '<svg width="24" height="24"><use href="#icon-x"/></svg>';
      } else {
        card.classList.add('answer-card--dimmed');
      }
    });

    // Show timeout overlay if time expired
    if (isTimeout) {
      var overlay = document.getElementById('timeout-overlay');
      overlay.hidden = false;
      overlay.classList.remove('timeout-overlay--show', 'timeout-overlay--hide');
      void overlay.offsetWidth;
      overlay.classList.add('timeout-overlay--show');

      setTimeout(function () {
        overlay.classList.add('timeout-overlay--hide');
        setTimeout(function () {
          overlay.hidden = true;
        }, 300);
      }, 1200);
    }

    // Show floating points
    if (!isTimeout) {
      var floatEl = document.getElementById('points-float');
      var pointsText = isCorrect
        ? '+' + Math.round(points) + ' נקודות'
        : '0 נקודות';
      floatEl.textContent = pointsText;
      floatEl.className = 'points-float ' +
        (isCorrect ? 'points-float--correct' : 'points-float--wrong') +
        ' points-float--animate';
      floatEl.hidden = false;
    }

    // Show explanation after a short delay
    setTimeout(function () {
      var explBox = document.getElementById('explanation-box');
      document.getElementById('explanation-text').textContent = explanation;
      explBox.hidden = false;
      explBox.classList.add('explanation-box--enter');
    }, 400);

    // Auto-advance after delay
    setTimeout(function () {
      onNext();
    }, FEEDBACK_DELAY);
  }

  // ----- Results Screen -----

  function renderResults(results) {
    // Character rank
    var rankEl = document.getElementById('character-rank');
    rankEl.textContent = results.characterText;
    rankEl.style.color = getCharacterColor(results.characterKey);

    // Character initial/placeholder
    var charInitial = document.getElementById('character-initial');
    var charPlaceholder = document.getElementById('character-image');
    charInitial.textContent = getCharacterInitial(results.characterKey);
    charPlaceholder.style.borderColor = getCharacterColor(results.characterKey);

    if (results.characterKey === 'monica') {
      charPlaceholder.style.borderWidth = '5px';
      charPlaceholder.style.borderColor = '#D4A017';
      charPlaceholder.classList.add('character-placeholder--perfect');
    } else {
      charPlaceholder.classList.remove('character-placeholder--perfect');
    }

    // Subtitle
    var subtitle = document.getElementById('character-subtitle');
    subtitle.textContent = getCharacterSubtitle(results.characterKey);

    // Animated score counter
    animateScoreCounter(results.totalScore);

    // Stats with stagger
    document.getElementById('stat-accuracy').textContent = results.accuracy + '%';
    document.getElementById('stat-avg-time').textContent = results.averageTime + 's';
    document.getElementById('stat-correct').textContent =
      results.correctCount + '/' + results.totalQuestions;

    // Stagger stats animation
    var statItems = document.querySelectorAll('.stat-item');
    statItems.forEach(function (item, i) {
      item.classList.remove('anim-stagger-in');
      item.style.opacity = '0';
      setTimeout(function () {
        item.classList.add('anim-stagger-in');
      }, 700 + (i * 100));
    });

    // Close the review section if it was left open from a previous game
    var reviewDetails = document.querySelector('.review-section');
    if (reviewDetails) reviewDetails.removeAttribute('open');

    // Reset save button state
    document.getElementById('btn-save-score').hidden = false;
    document.getElementById('name-input-container').hidden = true;
    document.getElementById('player-name').value = '';

    // Confetti on high score
    if (results.accuracy >= 96) {
      setTimeout(function () {
        showConfetti();
      }, 800);
    }
  }

  function renderReviewList(answers, questions) {
    var container = document.getElementById('review-list');
    container.innerHTML = '';

    answers.forEach(function (answer, index) {
      var q = questions[index];
      var isCorrect = answer.correct;
      var isTimeout = answer.selectedAnswer === -1;

      var item = document.createElement('div');
      item.className = 'review-item ' +
        (isCorrect ? 'review-item--correct' : 'review-item--wrong');

      var userAnswerText = isTimeout
        ? 'לא נענתה (נגמר הזמן)'
        : q.options[answer.selectedAnswer];

      var userAnswerClass = isCorrect
        ? 'review-your-answer review-your-answer--correct'
        : 'review-your-answer review-your-answer--wrong';

      var html =
        '<div class="review-question">' +
          (index + 1) + '. ' + escapeHtml(q.question) +
        '</div>' +
        '<div class="review-answers">' +
          '<div class="' + userAnswerClass + '">' +
            'התשובה שלך: ' + escapeHtml(userAnswerText) +
          '</div>';

      if (!isCorrect) {
        html +=
          '<div class="review-correct-answer">' +
            'התשובה הנכונה: ' + escapeHtml(q.options[q.correctAnswer]) +
          '</div>';
      }

      html +=
          '<div>נקודות: ' + Math.round(answer.pointsEarned) + '</div>' +
        '</div>' +
        '<div class="review-explanation">' +
          escapeHtml(q.explanation) +
        '</div>';

      item.innerHTML = html;
      container.appendChild(item);
    });
  }

  function animateScoreCounter(targetScore) {
    var el = document.getElementById('score-final-number');
    var startTime = null;
    var duration = 1500;

    function easeOutQuad(t) {
      return t * (2 - t);
    }

    function step(timestamp) {
      if (!startTime) startTime = timestamp;
      var progress = Math.min((timestamp - startTime) / duration, 1);
      var easedProgress = easeOutQuad(progress);
      var currentValue = Math.round(easedProgress * targetScore);
      el.textContent = currentValue.toLocaleString();

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = targetScore.toLocaleString();
      }
    }

    el.textContent = '0';
    requestAnimationFrame(step);
  }

  function showConfetti() {
    var container = document.getElementById('confetti');
    container.innerHTML = '';

    var colors = [
      '#D4763B', // orange accent
      '#D4A017', // gold
      '#FFF8E7', // cream
      '#8B4513', // brick red
      '#C4A882', // caramel
      '#FF4136', // red
      '#FFDC00', // yellow
      '#2ECC40', // green
    ];

    for (var i = 0; i < 40; i++) {
      var piece = document.createElement('div');
      piece.className = 'confetti-piece';
      piece.style.setProperty('--x', (Math.random() * 100) + '%');
      piece.style.setProperty('--delay', (Math.random() * 1) + 's');
      piece.style.setProperty('--duration', (2 + Math.random() * 1.5) + 's');
      piece.style.setProperty('--rotation', (360 + Math.random() * 720) + 'deg');
      piece.style.setProperty('--color', colors[Math.floor(Math.random() * colors.length)]);
      piece.style.width = (6 + Math.random() * 8) + 'px';
      piece.style.height = (8 + Math.random() * 12) + 'px';
      piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
      container.appendChild(piece);
    }

    // Clean up after animation
    setTimeout(function () {
      container.innerHTML = '';
    }, 4000);
  }

  function showNameInput() {
    document.getElementById('btn-save-score').hidden = true;
    var inputContainer = document.getElementById('name-input-container');
    inputContainer.hidden = false;
    inputContainer.classList.add('anim-slide-up');
    document.getElementById('player-name').focus();
  }

  // ----- Character Helpers -----

  function getCharacterColor(key) {
    var colors = {
      gunther:  'var(--rank-gunther)',
      janice:   'var(--rank-janice)',
      ross:     'var(--rank-ross)',
      chandler: 'var(--rank-chandler)',
      joey:     'var(--rank-joey)',
      monica:   'var(--rank-monica)'
    };
    return colors[key] || 'var(--espresso)';
  }

  function getCharacterInitial(key) {
    var initials = {
      gunther:  'ג׳',
      janice:   'ג׳',
      ross:     'ר',
      chandler: 'צ׳',
      joey:     'ג׳',
      monica:   'מ'
    };
    return initials[key] || '?';
  }

  function getCharacterSubtitle(key) {
    var subtitles = {
      gunther:  'אולי כדאי לצפות שוב בסדרה מההתחלה...',
      janice:   'OH. MY. GOD. יש מקום לשיפור!',
      ross:     'לא רע, אבל PIVOT! - יש עוד מה ללמוד',
      chandler: 'Could this BE any more impressive?',
      joey:     'How you doin\'? מרשים מאוד!',
      monica:   'ניקיון, סדר, ושליטה מוחלטת בטריוויה!'
    };
    return subtitles[key] || '';
  }

  // ----- Fun Mode: Category Grid -----

  function renderCategoryGrid(categories, onSelect) {
    var grid = document.getElementById('category-grid');
    grid.innerHTML = '';

    if (categories.length === 0) {
      grid.innerHTML =
        '<div class="category-grid__empty">' +
          '<p>אין שאלות זמינות לרמת הקושי שנבחרה</p>' +
        '</div>';
      return;
    }

    categories.forEach(function (cat, index) {
      var card = document.createElement('button');
      card.className = 'category-card';
      card.style.setProperty('--category-color', cat.color);
      card.setAttribute('aria-label', cat.name + ' - ' + cat.count + ' שאלות');

      card.innerHTML =
        '<div class="category-card__icon" style="background:' + cat.color + '">' +
          escapeHtml(cat.initial) +
        '</div>' +
        '<span class="category-card__name">' + escapeHtml(cat.name) + '</span>' +
        '<span class="category-card__count">' + cat.count + ' שאלות</span>';

      card.addEventListener('click', function () {
        onSelect(cat.name);
      });

      grid.appendChild(card);

      // Stagger entrance
      setTimeout(function () {
        card.classList.add('anim-card-enter');
      }, index * 80);
    });
  }

  // ----- Fun Mode: Flashcards -----

  function renderFlashcard(question, index, total) {
    document.getElementById('flip-card-counter').textContent =
      'שאלה ' + (index + 1) + ' מתוך ' + total;

    document.getElementById('flip-card-question').textContent = question.question;

    // Back side
    document.getElementById('flip-card-answer').textContent =
      question.options[question.correctAnswer];

    document.getElementById('flip-card-explanation').textContent =
      question.explanation;

    document.getElementById('flip-card-episode').textContent =
      'עונה ' + question.season + ', פרק ' + question.episode;

    // Reset flip and animate entrance
    var flipCard = document.getElementById('flip-card');
    flipCard.classList.remove('flip-card--flipped', 'anim-flip-enter');
    void flipCard.offsetWidth;
    flipCard.classList.add('anim-flip-enter');
  }

  function flipCurrentCard(isFlipped) {
    var card = document.getElementById('flip-card');
    if (isFlipped) {
      card.classList.add('flip-card--flipped');
    } else {
      card.classList.remove('flip-card--flipped');
    }
  }

  function updateCardNavigation(index, total) {
    // Update prev/next button states
    document.getElementById('btn-prev-card').disabled = (index === 0);
    document.getElementById('btn-next-card').disabled = (index === total - 1);

    // Build dots
    var dotsContainer = document.getElementById('flashcard-dots');
    dotsContainer.innerHTML = '';

    for (var i = 0; i < total; i++) {
      var dot = document.createElement('button');
      dot.className = 'flashcard-dot';
      dot.setAttribute('aria-label', 'שאלה ' + (i + 1));

      if (i === index) {
        dot.classList.add('flashcard-dot--active');
      } else if (i < index) {
        dot.classList.add('flashcard-dot--visited');
      }

      dotsContainer.appendChild(dot);
    }
  }

  // ----- Utilities -----

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  return {
    transitionTo: transitionTo,
    initToggleGroups: initToggleGroups,
    getSetupValues: getSetupValues,
    updateTopBar: updateTopBar,
    updateProgressBar: updateProgressBar,
    renderQuestion: renderQuestion,
    showAnswerFeedback: showAnswerFeedback,
    renderResults: renderResults,
    renderReviewList: renderReviewList,
    showNameInput: showNameInput,
    showConfetti: showConfetti,
    renderCategoryGrid: renderCategoryGrid,
    renderFlashcard: renderFlashcard,
    flipCurrentCard: flipCurrentCard,
    updateCardNavigation: updateCardNavigation
  };
})();
