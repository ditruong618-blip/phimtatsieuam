/**
 * Quản lý tiến trình học bằng LocalStorage (kèm bộ nhớ dự phòng nếu trình duyệt chặn).
 */
window.StorageManager = (function () {
  var STORAGE_KEY = "ultrasound_shortcuts_progress_v1";

  var defaultState = function () {
    return {
      memorizedIds: [],
      wrongIds: [],
      totalAnswered: 0,
      totalCorrect: 0,
      sessionsCompleted: 0
    };
  };

  var memoryFallback = defaultState();

  function safeRead() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      var parsed = JSON.parse(raw);
      return {
        memorizedIds: Array.isArray(parsed.memorizedIds) ? parsed.memorizedIds : [],
        wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [],
        totalAnswered: typeof parsed.totalAnswered === "number" ? parsed.totalAnswered : 0,
        totalCorrect: typeof parsed.totalCorrect === "number" ? parsed.totalCorrect : 0,
        sessionsCompleted: typeof parsed.sessionsCompleted === "number" ? parsed.sessionsCompleted : 0
      };
    } catch (e) {
      return memoryFallback;
    }
  }

  function safeWrite(state) {
    memoryFallback = state;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Bỏ qua nếu LocalStorage bị tắt
    }
  }

  var state = safeRead();

  return {
    load: function () {
      state = safeRead();
      return state;
    },

    getState: function () {
      return state;
    },

    save: function () {
      safeWrite(state);
    },

    isMemorized: function (id) {
      return state.memorizedIds.indexOf(id) !== -1;
    },

    isWrong: function (id) {
      return state.wrongIds.indexOf(id) !== -1;
    },

    setMemorized: function (id, value) {
      var idx = state.memorizedIds.indexOf(id);
      if (value && idx === -1) {
        state.memorizedIds.push(id);
      } else if (!value && idx !== -1) {
        state.memorizedIds.splice(idx, 1);
      }
      safeWrite(state);
    },

    toggleMemorized: function (id) {
      var next = !this.isMemorized(id);
      this.setMemorized(id, next);
      return next;
    },

    markWrong: function (id) {
      if (state.wrongIds.indexOf(id) === -1) {
        state.wrongIds.push(id);
      }
      safeWrite(state);
    },

    clearWrong: function (id) {
      var idx = state.wrongIds.indexOf(id);
      if (idx !== -1) {
        state.wrongIds.splice(idx, 1);
        safeWrite(state);
      }
    },

    recordAnswer: function (id, isCorrect) {
      state.totalAnswered += 1;
      if (isCorrect) {
        state.totalCorrect += 1;
        // Khi trả lời đúng một câu từng sai, gỡ khỏi danh sách câu sai
        var wIdx = state.wrongIds.indexOf(id);
        if (wIdx !== -1) {
          state.wrongIds.splice(wIdx, 1);
        }
      } else {
        if (state.wrongIds.indexOf(id) === -1) {
          state.wrongIds.push(id);
        }
      }
      safeWrite(state);
    },

    recordSession: function (correct, total) {
      if (total > 0) {
        state.sessionsCompleted += 1;
        safeWrite(state);
      }
    },

    resetAll: function () {
      state = defaultState();
      safeWrite(state);
      return state;
    }
  };
})();
