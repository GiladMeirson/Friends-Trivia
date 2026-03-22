/* ============================================
   FRIENDS TRIVIA GAME - Leaderboard Module
   localStorage persistence, top-10 sorting
   ============================================ */

const Leaderboard = (function () {
  const STORAGE_KEY = 'friends_trivia_leaderboard';
  const MAX_ENTRIES = 10;

  const DIFFICULTY_LABELS = {
    easy: 'קל',
    medium: 'בינוני',
    hard: 'קשה',
    'ultra-hard': 'אגדי',
    legendary: 'אגדי'  // backward compat for old localStorage entries
  };

  function load() {
    try {
      var data = localStorage.getItem(STORAGE_KEY);
      if (!data) return [];
      return JSON.parse(data);
    } catch (e) {
      return [];
    }
  }

  function save(entry) {
    var entries = load();
    entries.push({
      name: entry.name,
      score: entry.score,
      date: new Date().toLocaleDateString('he-IL'),
      sessionLength: entry.sessionLength,
      difficulty: entry.difficulty
    });

    // Sort by score descending
    entries.sort(function (a, b) { return b.score - a.score; });

    // Keep only top entries
    if (entries.length > MAX_ENTRIES) {
      entries = entries.slice(0, MAX_ENTRIES);
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch (e) {
      // localStorage full or unavailable - silent fail
    }

    return entries;
  }

  function clear() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      // silent fail
    }
  }

  function render(containerId) {
    var container = document.getElementById(containerId);
    var entries = load();

    if (entries.length === 0) {
      container.innerHTML =
        '<div class="leaderboard-empty">' +
          '<svg width="48" height="48"><use href="#icon-trophy"/></svg>' +
          '<p>עדיין אין תוצאות!</p>' +
          '<p style="font-size: 0.875rem; margin-top: 8px;">תהיה הראשון לשחק ולהיכנס לטבלה</p>' +
        '</div>';
      return;
    }

    var html = '<table class="leaderboard-table">';
    html += '<thead><tr>';
    html += '<th>#</th>';
    html += '<th>שם</th>';
    html += '<th>ניקוד</th>';
    html += '<th>שאלות</th>';
    html += '<th>קושי</th>';
    html += '<th>תאריך</th>';
    html += '</tr></thead>';
    html += '<tbody>';

    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i];
      var rankClass = '';
      if (i === 0) rankClass = 'leaderboard-rank--1';
      else if (i === 1) rankClass = 'leaderboard-rank--2';
      else if (i === 2) rankClass = 'leaderboard-rank--3';

      var rankDisplay = i < 3
        ? ['🥇', '🥈', '🥉'][i]
        : (i + 1);

      html += '<tr style="animation-delay: ' + (i * 40) + 'ms">';
      html += '<td class="leaderboard-rank ' + rankClass + '">' + rankDisplay + '</td>';
      html += '<td class="leaderboard-name">' + escapeHtml(entry.name) + '</td>';
      html += '<td class="leaderboard-score">' + entry.score.toLocaleString() + '</td>';
      html += '<td class="leaderboard-meta">' + entry.sessionLength + '</td>';
      html += '<td class="leaderboard-meta">' + (DIFFICULTY_LABELS[entry.difficulty] || entry.difficulty) + '</td>';
      html += '<td class="leaderboard-meta">' + entry.date + '</td>';
      html += '</tr>';
    }

    html += '</tbody></table>';
    container.innerHTML = html;

    // Stagger row entrance animations
    requestAnimationFrame(function () {
      var rows = container.querySelectorAll('tbody tr');
      rows.forEach(function (row, index) {
        setTimeout(function () {
          row.classList.add('anim-stagger-in');
        }, index * 40);
      });
    });
  }

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function getDifficultyLabel(key) {
    return DIFFICULTY_LABELS[key] || key;
  }

  return {
    load: load,
    save: save,
    clear: clear,
    render: render,
    getDifficultyLabel: getDifficultyLabel
  };
})();
