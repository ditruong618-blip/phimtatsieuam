(function () {
  "use strict";

  var DATA = window.SHORTCUT_DATA || [];
  var Storage = window.StorageManager;

  var appHeader = document.getElementById("app-header");
  var appMain = document.getElementById("app-main");
  var bottomNav = document.getElementById("bottom-nav");
  var wrongBadge = document.getElementById("nav-wrong-badge");
  var modalBackdrop = document.getElementById("app-modal");
  var modalBox = document.getElementById("app-modal-box");

  // Trạng thái ứng dụng
  var state = {
    view: "home", // home | learn | practice | quiz | result | wrong
    learnTab: "list", // list | flashcard
    searchQuery: "",
    learnFilter: "all", // all | unmemorized | memorized | mau | mota
    flashcard: {
      scope: "all",
      reversed: false,
      shuffled: false,
      deck: [],
      index: 0,
      flipped: false
    },
    practiceConfig: {
      scope: "all", // all | unmemorized | wrong | mau | mota
      count: "10", // 10 | 20 | all
      shuffle: true
    },
    quiz: null, // Dữ liệu phiên đang làm bài
    lastResult: null
  };

  // Tiện ích hỗ trợ
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeText(str) {
    return String(str)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d");
  }

  function shuffleArray(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var temp = copy[i];
      copy[i] = copy[j];
      copy[j] = temp;
    }
    return copy;
  }

  function getItemById(id) {
    for (var i = 0; i < DATA.length; i++) {
      if (DATA[i].id === id) return DATA[i];
    }
    return null;
  }

  function getFilteredItems(scope, query) {
    var st = Storage.getState();
    var q = query ? normalizeText(query.trim()) : "";

    return DATA.filter(function (item) {
      if (scope === "memorized" && st.memorizedIds.indexOf(item.id) === -1) return false;
      if (scope === "unmemorized" && st.memorizedIds.indexOf(item.id) !== -1) return false;
      if (scope === "wrong" && st.wrongIds.indexOf(item.id) === -1) return false;
      if (scope === "mau" && item.group !== "mau") return false;
      if (scope === "mota" && item.group !== "mota") return false;

      if (q) {
        var matchCode = normalizeText(item.code).indexOf(q) !== -1;
        var matchName = normalizeText(item.name).indexOf(q) !== -1;
        if (!matchCode && !matchName) return false;
      }
      return true;
    });
  }

  function buildFlashcardDeck() {
    var list = getFilteredItems(state.flashcard.scope, "");
    state.flashcard.deck = state.flashcard.shuffled ? shuffleArray(list) : list;
    if (state.flashcard.index >= state.flashcard.deck.length) {
      state.flashcard.index = 0;
    }
    state.flashcard.flipped = false;
  }

  // Biểu tượng SVG y tế & giao diện hỗ trợ ghi nhớ
  function svgUltrasoundHero() {
    return (
      '<svg width="68" height="68" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '  <rect x="8" y="10" width="64" height="44" rx="8" fill="#0C4A6E" stroke="#38BDF8" stroke-width="2.5"/>' +
      '  <path d="M18 44 Q40 16 62 44" stroke="#2DD4BF" stroke-width="2.5" stroke-linecap="round" fill="rgba(45,212,191,0.18)"/>' +
      '  <path d="M25 44 Q40 24 55 44" stroke="#7DD3FC" stroke-width="2" stroke-linecap="round"/>' +
      '  <path d="M32 44 Q40 32 48 44" stroke="#E0F2FE" stroke-width="2" stroke-linecap="round"/>' +
      '  <circle cx="40" cy="21" r="2.5" fill="#38BDF8"/>' +
      '  <rect x="33" y="54" width="14" height="6" rx="2" fill="#0284C7"/>' +
      '  <rect x="24" y="60" width="32" height="10" rx="4" fill="#E0F2FE" stroke="#0284C7" stroke-width="2"/>' +
      '  <circle cx="32" cy="65" r="2" fill="#0284C7"/>' +
      '  <circle cx="40" cy="65" r="2" fill="#0D9488"/>' +
      '  <circle cx="48" cy="65" r="2" fill="#0284C7"/>' +
      '</svg>'
    );
  }

  function svgProbeMini() {
    return (
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
      '  <rect x="3" y="4" width="18" height="12" rx="2.5"></rect>' +
      '  <path d="M7 13 Q12 7 17 13"></path>' +
      '  <path d="M9 20h6"></path>' +
      '  <path d="M12 16v4"></path>' +
      '</svg>'
    );
  }

  // Cập nhật thanh điều hướng & header
  function updateChrome() {
    var st = Storage.getState();
    var wrongCount = st.wrongIds.length;
    if (wrongCount > 0) {
      wrongBadge.style.display = "flex";
      wrongBadge.textContent = wrongCount > 99 ? "99+" : String(wrongCount);
    } else {
      wrongBadge.style.display = "none";
    }

    var navItems = bottomNav.querySelectorAll(".nav-item");
    for (var i = 0; i < navItems.length; i++) {
      var target = navItems[i].getAttribute("data-nav");
      var active =
        state.view === target ||
        ((state.view === "quiz" || state.view === "result") && target === "practice");
      navItems[i].classList.toggle("active", active);
    }

    var memCount = st.memorizedIds.length;
    var title = "SỔ TAY PHÍM TẮT SIÊU ÂM";
    var subtitle = "Ghi nhớ nhanh mã phím & chức năng";
    var showBack = false;

    if (state.view === "learn") {
      title = state.learnTab === "flashcard" ? "Flashcard lật thẻ" : "Tra cứu & Học phím tắt";
      subtitle = "Nguồn chuẩn: " + DATA.length + " phím tắt";
    } else if (state.view === "practice") {
      title = "Luyện tập ghi nhớ";
      subtitle = "Chọn hình thức ôn tập phù hợp";
    } else if (state.view === "quiz" && state.quiz) {
      var modeLabels = {
        "mcq": "Trắc nghiệm chọn chức năng",
        "guess-code": "Đoán mã phím (chiều ngược)",
        "match": "Ghép đôi mã & chức năng",
        "fill": "Điền mã phím còn thiếu"
      };
      title = modeLabels[state.quiz.mode] || "Đang luyện tập";
      subtitle = "Mỗi màn hình một câu hỏi";
      showBack = true;
    } else if (state.view === "result") {
      title = "Kết quả phiên ôn tập";
      subtitle = "Tổng hợp tỷ lệ ghi nhớ";
      showBack = true;
    } else if (state.view === "wrong") {
      title = "Ôn tập câu sai";
      subtitle = wrongCount > 0 ? wrongCount + " phím cần củng cố" : "Chưa có câu trả lời sai";
    }

    var leftHtml = showBack
      ? '<button class="header-back-btn" id="btn-header-back" type="button" aria-label="Quay lại">' +
        '  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>' +
        "</button>"
      : '<div class="header-logo-icon">' + svgProbeMini() + "</div>";

    appHeader.innerHTML =
      '<div class="header-left">' +
      leftHtml +
      '  <div class="header-title-wrap">' +
      '    <h1 class="header-title">' + escapeHtml(title) + "</h1>" +
      '    <p class="header-subtitle">' + escapeHtml(subtitle) + "</p>" +
      "  </div>" +
      "</div>" +
      '<div class="header-pill">' + memCount + "/" + DATA.length + "</div>";

    var backBtn = document.getElementById("btn-header-back");
    if (backBtn) {
      backBtn.addEventListener("click", function () {
        if (state.view === "quiz" || state.view === "result") {
          navigate("practice");
        } else {
          navigate("home");
        }
      });
    }
  }

  function navigate(view, options) {
    options = options || {};
    state.view = view;
    if (options.learnTab) state.learnTab = options.learnTab;
    if (options.learnFilter) state.learnFilter = options.learnFilter;
    if (view === "learn" && state.learnTab === "flashcard") {
      buildFlashcardDeck();
    }
    render();
    appMain.scrollTop = 0;
  }

  // Modal xác nhận
  function showConfirmModal(title, message, confirmLabel, onConfirm) {
    modalBox.innerHTML =
      "<h3>" + escapeHtml(title) + "</h3>" +
      "<p>" + escapeHtml(message) + "</p>" +
      '<div class="modal-actions">' +
      '  <button class="btn btn-soft" id="modal-cancel" type="button">Hủy</button>' +
      '  <button class="btn btn-primary" id="modal-ok" type="button">' + escapeHtml(confirmLabel) + "</button>" +
      "</div>";
    modalBackdrop.classList.remove("hidden");

    document.getElementById("modal-cancel").onclick = function () {
      modalBackdrop.classList.add("hidden");
    };
    document.getElementById("modal-ok").onclick = function () {
      modalBackdrop.classList.add("hidden");
      onConfirm();
    };
  }

  // =========================================================================
  // 1. TRANG CHỦ
  // =========================================================================
  function renderHome() {
    var st = Storage.getState();
    var total = DATA.length;
    var mem = st.memorizedIds.length;
    var unmem = total - mem;
    var wrong = st.wrongIds.length;
    var pct = total > 0 ? Math.round((mem / total) * 100) : 0;

    var mauCount = DATA.filter(function (x) { return x.group === "mau"; }).length;
    var motaCount = DATA.filter(function (x) { return x.group === "mota"; }).length;

    appMain.innerHTML =
      '<section class="hero-card">' +
      '  <div class="hero-top">' +
      '    <div class="hero-text">' +
      '      <h2>SỔ TAY PHÍM TẮT SIÊU ÂM</h2>' +
      '      <p>Tổng cộng <strong>' + total + ' phím tắt</strong> chính xác từ tài liệu Word (' + mauCount + ' mã mẫu · ' + motaCount + ' mã mô tả).</p>' +
      "    </div>" +
      '    <div class="hero-svg-box">' + svgUltrasoundHero() + "</div>" +
      "  </div>" +
      '  <div class="progress-box">' +
      '    <div class="progress-header">' +
      '      <span>Tiến trình ghi nhớ</span>' +
      '      <span>' + pct + "% (" + mem + "/" + total + ")</span>" +
      "    </div>" +
      '    <div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
      '    <div class="stats-row">' +
      '      <div class="stat-chip ok"><strong>' + mem + "</strong><span>Đã nhớ</span></div>" +
      '      <div class="stat-chip todo"><strong>' + unmem + "</strong><span>Chưa nhớ</span></div>" +
      '      <div class="stat-chip err"><strong>' + wrong + "</strong><span>Câu sai</span></div>" +
      "    </div>" +
      "  </div>" +
      "</section>" +

      '<div class="search-box">' +
      '  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/></svg>' +
      '  <input id="home-quick-search" class="search-input" type="search" placeholder="Tìm nhanh mã phím (vd: 04, cgn, xv) hoặc tên..." />' +
      "</div>" +

      '<h3 class="section-title">Chức năng chính</h3>' +
      '<div class="menu-grid">' +
      '  <button class="menu-btn" id="home-btn-learn" type="button">' +
      '    <div class="menu-icon blue">' +
      '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>' +
      "    </div>" +
      "    <h3>Học phím tắt</h3>" +
      "    <p>Danh sách tra cứu &amp; Flashcard lật thẻ 2 chiều</p>" +
      "  </button>" +

      '  <button class="menu-btn" id="home-btn-quiz" type="button">' +
      '    <div class="menu-icon teal">' +
      '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>' +
      "    </div>" +
      "    <h3>Trắc nghiệm</h3>" +
      "    <p>4 lựa chọn ngẫu nhiên, đoán mã &amp; điền mã</p>" +
      "  </button>" +

      '  <button class="menu-btn" id="home-btn-match" type="button">' +
      '    <div class="menu-icon indigo">' +
      '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="4" width="7" height="6" rx="1.5"/><rect x="14" y="4" width="7" height="6" rx="1.5"/><rect x="3" y="14" width="7" height="6" rx="1.5"/><rect x="14" y="14" width="7" height="6" rx="1.5"/><path d="M10 7h4M10 17h4"/></svg>' +
      "    </div>" +
      "    <h3>Ghép đôi</h3>" +
      "    <p>Chạm lần lượt hoặc kéo thả ghép cặp nhanh</p>" +
      "  </button>" +

      '  <button class="menu-btn" id="home-btn-wrong" type="button">' +
      (wrong > 0 ? '<span class="menu-badge">' + wrong + "</span>" : "") +
      '    <div class="menu-icon rose">' +
      '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 9v4"/><circle cx="12" cy="17" r=".8" fill="currentColor"/><path d="M10.3 3.9L2.6 17.3A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.7L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>' +
      "    </div>" +
      "    <h3>Ôn tập câu sai</h3>" +
      "    <p>Tập trung vào các mã bạn hay nhầm lẫn</p>" +
      "  </button>" +
      "</div>" +

      '<div class="card" style="display:flex;align-items:center;justify-content:space-between;gap:10px;">' +
      '  <div>' +
      '    <div style="font-size:13.5px;font-weight:800;">Lưu tự động trên máy</div>' +
      '    <div style="font-size:12px;color:var(--text-muted);">Không cần đăng nhập · Đã hoàn thành ' + st.sessionsCompleted + " lượt luyện tập</div>" +
      "  </div>" +
      '  <button class="tool-btn" id="home-reset-btn" type="button" style="color:#b91c1c;border-color:#fecaca;">Đặt lại</button>' +
      "</div>";

    var homeSearch = document.getElementById("home-quick-search");
    homeSearch.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        state.searchQuery = homeSearch.value;
        navigate("learn", { learnTab: "list" });
      }
    });

    document.getElementById("home-btn-learn").onclick = function () {
      navigate("learn", { learnTab: "list" });
    };
    document.getElementById("home-btn-quiz").onclick = function () {
      navigate("practice");
    };
    document.getElementById("home-btn-match").onclick = function () {
      startQuiz("match");
    };
    document.getElementById("home-btn-wrong").onclick = function () {
      navigate("wrong");
    };
    document.getElementById("home-reset-btn").onclick = function () {
      showConfirmModal(
        "Đặt lại tiến trình?",
        "Toàn bộ trạng thái đã nhớ và danh sách câu sai sẽ được xóa về ban đầu.",
        "Xác nhận xóa",
        function () {
          Storage.resetAll();
          render();
        }
      );
    };
  }

  // =========================================================================
  // 2. TRANG HỌC (DANH SÁCH + FLASHCARD)
  // =========================================================================
  function renderLearn() {
    var html =
      '<div class="segmented">' +
      '  <button type="button" id="seg-list" class="' + (state.learnTab === "list" ? "active" : "") + '">Danh sách (' + DATA.length + ")</button>" +
      '  <button type="button" id="seg-flash" class="' + (state.learnTab === "flashcard" ? "active" : "") + '">Flashcard lật thẻ</button>' +
      "</div>";

    if (state.learnTab === "list") {
      html += buildLearnListHtml();
    } else {
      html += buildFlashcardHtml();
    }

    appMain.innerHTML = html;

    document.getElementById("seg-list").onclick = function () {
      state.learnTab = "list";
      render();
    };
    document.getElementById("seg-flash").onclick = function () {
      state.learnTab = "flashcard";
      buildFlashcardDeck();
      render();
    };

    if (state.learnTab === "list") {
      bindLearnListEvents();
    } else {
      bindFlashcardEvents();
    }
  }

  function buildLearnListHtml() {
    var items = getFilteredItems(state.learnFilter, state.searchQuery);
    var st = Storage.getState();

    var filters = [
      { id: "all", label: "Tất cả (" + DATA.length + ")" },
      { id: "unmemorized", label: "Chưa nhớ (" + (DATA.length - st.memorizedIds.length) + ")" },
      { id: "memorized", label: "Đã nhớ (" + st.memorizedIds.length + ")" },
      { id: "mau", label: "Mã mẫu" },
      { id: "mota", label: "Mã mô tả" }
    ];

    var chipsHtml = '<div class="chip-scroll">';
    for (var i = 0; i < filters.length; i++) {
      var f = filters[i];
      chipsHtml +=
        '<button type="button" class="chip ' + (state.learnFilter === f.id ? "active" : "") + '" data-filter="' + f.id + '">' +
        escapeHtml(f.label) +
        "</button>";
    }
    chipsHtml += "</div>";

    var searchHtml =
      '<div class="search-box">' +
      '  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/></svg>' +
      '  <input id="learn-search-input" class="search-input" type="text" value="' + escapeHtml(state.searchQuery) + '" placeholder="Tìm theo mã phím hoặc tên chức năng..." />' +
      (state.searchQuery ? '<button id="learn-search-clear" class="search-clear" type="button" aria-label="Xóa tìm kiếm">✕</button>' : "") +
      "</div>";

    var listHtml = "";
    if (items.length === 0) {
      listHtml =
        '<div class="empty-state">' +
        "  <h4>Không tìm thấy phím tắt phù hợp</h4>" +
        "  <p>Thử xóa từ khóa hoặc chuyển bộ lọc sang Tất cả.</p>" +
        '  <button class="btn btn-secondary" id="btn-reset-filter" type="button">Xem tất cả phím tắt</button>' +
        "</div>";
    } else {
      listHtml = '<div class="shortcut-list">';
      for (var k = 0; k < items.length; k++) {
        var it = items[k];
        var isMem = Storage.isMemorized(it.id);
        var isWrong = Storage.isWrong(it.id);
        listHtml +=
          '<div class="shortcut-item ' + (isMem ? "memorized" : "") + '">' +
          '  <div class="code-badge ' + it.group + '">' + escapeHtml(it.code) + "</div>" +
          '  <div class="shortcut-info">' +
          '    <div class="shortcut-name">' + escapeHtml(it.name) + "</div>" +
          '    <div class="shortcut-meta">' +
          '      <span class="tag-pill ' + it.group + '">' + (it.group === "mau" ? "Mã mẫu" : "Mã mô tả") + "</span>" +
          (isWrong ? '<span class="tag-pill wrong">Hay sai</span>' : "") +
          "    </div>" +
          "  </div>" +
          '  <button type="button" class="mem-toggle-btn ' + (isMem ? "active" : "") + '" data-mem-id="' + it.id + '" title="' + (isMem ? "Đã nhớ" : "Đánh dấu đã nhớ") + '" aria-label="Đánh dấu đã nhớ">' +
          '    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>' +
          "  </button>" +
          "</div>";
      }
      listHtml += "</div>";
    }

    return searchHtml + chipsHtml + listHtml;
  }

  function bindLearnListEvents() {
    var input = document.getElementById("learn-search-input");
    if (input) {
      input.addEventListener("input", function () {
        var pos = input.selectionStart;
        state.searchQuery = input.value;
        render();
        var newInput = document.getElementById("learn-search-input");
        if (newInput) {
          newInput.focus();
          try { newInput.setSelectionRange(pos, pos); } catch (e) {}
        }
      });
    }

    var clearBtn = document.getElementById("learn-search-clear");
    if (clearBtn) {
      clearBtn.onclick = function () {
        state.searchQuery = "";
        render();
      };
    }

    var chips = appMain.querySelectorAll("[data-filter]");
    for (var i = 0; i < chips.length; i++) {
      chips[i].onclick = function () {
        state.learnFilter = this.getAttribute("data-filter");
        render();
      };
    }

    var resetBtn = document.getElementById("btn-reset-filter");
    if (resetBtn) {
      resetBtn.onclick = function () {
        state.learnFilter = "all";
        state.searchQuery = "";
        render();
      };
    }

    var memBtns = appMain.querySelectorAll("[data-mem-id]");
    for (var j = 0; j < memBtns.length; j++) {
      memBtns[j].onclick = function () {
        var id = Number(this.getAttribute("data-mem-id"));
        Storage.toggleMemorized(id);
        render();
      };
    }
  }

  function buildFlashcardHtml() {
    var fc = state.flashcard;
    var scopes = [
      { id: "all", label: "Tất cả" },
      { id: "unmemorized", label: "Chưa nhớ" },
      { id: "wrong", label: "Câu sai" },
      { id: "mau", label: "Mã mẫu" },
      { id: "mota", label: "Mã mô tả" }
    ];

    var scopeHtml = '<div class="chip-scroll">';
    for (var i = 0; i < scopes.length; i++) {
      scopeHtml +=
        '<button type="button" class="chip ' + (fc.scope === scopes[i].id ? "active" : "") + '" data-fc-scope="' + scopes[i].id + '">' +
        escapeHtml(scopes[i].label) +
        "</button>";
    }
    scopeHtml += "</div>";

    var toolbarHtml =
      '<div class="flashcard-toolbar">' +
      '  <button type="button" id="fc-shuffle-btn" class="tool-btn ' + (fc.shuffled ? "active" : "") + '">' +
      '    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>' +
      "    Xáo trộn" +
      "  </button>" +
      '  <button type="button" id="fc-reverse-btn" class="tool-btn ' + (fc.reversed ? "active" : "") + '">' +
      '    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M7 16V4M7 4L3 8M7 4l4 4M17 8v12M17 20l4-4M17 20l-4-4"/></svg>' +
      (fc.reversed ? "Chức năng → Mã" : "Mã → Chức năng") +
      "  </button>" +
      "</div>";

    if (fc.deck.length === 0) {
      return (
        scopeHtml +
        toolbarHtml +
        '<div class="empty-state">' +
        "  <h4>Không có thẻ nào trong nhóm này</h4>" +
        "  <p>Hãy chuyển sang bộ lọc Tất cả để tiếp tục ôn tập.</p>" +
        '  <button type="button" class="btn btn-secondary" id="fc-show-all">Xem tất cả thẻ</button>' +
        "</div>"
      );
    }

    var item = fc.deck[fc.index];
    var isMem = Storage.isMemorized(item.id);
    var pct = Math.round(((fc.index + 1) / fc.deck.length) * 100);

    var frontContent = fc.reversed
      ? '<div class="flashcard-fn-text">' + escapeHtml(item.name) + "</div>"
      : '<div class="code-badge large ' + item.group + '">' + escapeHtml(item.code) + "</div>";

    var backContent = fc.reversed
      ? '<div class="code-badge large ' + item.group + '">' + escapeHtml(item.code) + "</div>" +
        '<div style="margin-top:14px;font-size:14px;color:var(--text-muted);font-weight:600;">' + escapeHtml(item.name) + "</div>"
      : '<div class="flashcard-fn-text">' + escapeHtml(item.name) + "</div>" +
        '<div style="margin-top:14px;"><span class="code-badge ' + item.group + '">' + escapeHtml(item.code) + "</span></div>";

    var cardHtml =
      '<div class="quiz-progress-row">' +
      "  <span>Thẻ " + (fc.index + 1) + " / " + fc.deck.length + "</span>" +
      "  <span>" + (item.group === "mau" ? "Nhóm: Mã mẫu" : "Nhóm: Mã mô tả") + "</span>" +
      "</div>" +
      '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +

      '<div class="flashcard-scene" id="fc-card-scene">' +
      '  <div class="flashcard-inner ' + (fc.flipped ? "flipped" : "") + '" id="fc-card-inner">' +
      '    <div class="flashcard-face flashcard-front">' +
      '      <span class="flashcard-label">' + (fc.reversed ? "Tên chức năng" : "Mã phím tắt") + "</span>" +
      '      <span class="flashcard-status-dot ' + (isMem ? "ok" : "todo") + '">' + (isMem ? "Đã nhớ" : "Chưa nhớ") + "</span>" +
             frontContent +
      '      <span class="flashcard-hint">Chạm vào thẻ để lật xem đáp án</span>' +
      "    </div>" +
      '    <div class="flashcard-face flashcard-back">' +
      '      <span class="flashcard-label">' + (fc.reversed ? "Mã phím tắt" : "Tên chức năng") + "</span>" +
      '      <span class="flashcard-status-dot ' + (isMem ? "ok" : "todo") + '">' + (isMem ? "Đã nhớ" : "Chưa nhớ") + "</span>" +
             backContent +
      '      <span class="flashcard-hint">Chạm lại để úp thẻ</span>' +
      "    </div>" +
      "  </div>" +
      "</div>" +

      '<div class="flashcard-actions">' +
      '  <button type="button" id="fc-mark-unmem" class="btn btn-outline-danger">Chưa nhớ</button>' +
      '  <button type="button" id="fc-mark-mem" class="btn btn-outline-success">Đã nhớ ✓</button>' +
      "</div>" +

      '<div class="flashcard-nav">' +
      '  <button type="button" id="fc-prev" class="btn btn-secondary">← Trước</button>' +
      '  <button type="button" id="fc-flip" class="btn btn-primary">Lật thẻ</button>' +
      '  <button type="button" id="fc-next" class="btn btn-secondary">Tiếp →</button>' +
      "</div>";

    return scopeHtml + toolbarHtml + cardHtml;
  }

  function bindFlashcardEvents() {
    var fc = state.flashcard;
    var scopeBtns = appMain.querySelectorAll("[data-fc-scope]");
    for (var i = 0; i < scopeBtns.length; i++) {
      scopeBtns[i].onclick = function () {
        fc.scope = this.getAttribute("data-fc-scope");
        fc.index = 0;
        buildFlashcardDeck();
        render();
      };
    }

    var showAll = document.getElementById("fc-show-all");
    if (showAll) {
      showAll.onclick = function () {
        fc.scope = "all";
        fc.index = 0;
        buildFlashcardDeck();
        render();
      };
    }

    document.getElementById("fc-shuffle-btn").onclick = function () {
      fc.shuffled = !fc.shuffled;
      fc.index = 0;
      buildFlashcardDeck();
      render();
    };

    document.getElementById("fc-reverse-btn").onclick = function () {
      fc.reversed = !fc.reversed;
      fc.flipped = false;
      render();
    };

    if (fc.deck.length === 0) return;

    var currentItem = fc.deck[fc.index];
    var cardScene = document.getElementById("fc-card-scene");
    var cardInner = document.getElementById("fc-card-inner");

    function toggleFlip() {
      fc.flipped = !fc.flipped;
      cardInner.classList.toggle("flipped", fc.flipped);
    }

    cardScene.onclick = toggleFlip;
    document.getElementById("fc-flip").onclick = toggleFlip;

    document.getElementById("fc-prev").onclick = function () {
      fc.index = (fc.index - 1 + fc.deck.length) % fc.deck.length;
      fc.flipped = false;
      render();
    };

    document.getElementById("fc-next").onclick = function () {
      fc.index = (fc.index + 1) % fc.deck.length;
      fc.flipped = false;
      render();
    };

    document.getElementById("fc-mark-unmem").onclick = function () {
      Storage.setMemorized(currentItem.id, false);
      Storage.markWrong(currentItem.id);
      fc.index = (fc.index + 1) % fc.deck.length;
      fc.flipped = false;
      render();
    };

    document.getElementById("fc-mark-mem").onclick = function () {
      Storage.setMemorized(currentItem.id, true);
      Storage.clearWrong(currentItem.id);
      if (fc.scope === "unmemorized" || fc.scope === "wrong") {
        buildFlashcardDeck();
      } else {
        fc.index = (fc.index + 1) % fc.deck.length;
      }
      fc.flipped = false;
      render();
    };
  }

  // =========================================================================
  // 3. TRANG LUYỆN TẬP (CẤU HÌNH & CHỌN DẠNG BÀI)
  // =========================================================================
  function renderPractice() {
    var cfg = state.practiceConfig;
    var st = Storage.getState();
    var pool = getFilteredItems(cfg.scope, "");

    var scopes = [
      { id: "all", label: "Tất cả (" + DATA.length + ")" },
      { id: "unmemorized", label: "Chưa nhớ (" + (DATA.length - st.memorizedIds.length) + ")" },
      { id: "wrong", label: "Câu sai (" + st.wrongIds.length + ")" },
      { id: "mau", label: "Mã mẫu" },
      { id: "mota", label: "Mã mô tả" }
    ];

    var counts = [
      { id: "10", label: "10 câu" },
      { id: "20", label: "20 câu" },
      { id: "all", label: "Tất cả (" + pool.length + ")" }
    ];

    var html =
      '<div class="card" style="margin-bottom:14px;">' +
      '  <div class="section-title" style="margin-bottom:8px;">1. Phạm vi &amp; số câu</div>' +
      '  <div class="chip-scroll">';

    for (var i = 0; i < scopes.length; i++) {
      html +=
        '<button type="button" class="chip ' + (cfg.scope === scopes[i].id ? "active" : "") + '" data-p-scope="' + scopes[i].id + '">' +
        escapeHtml(scopes[i].label) +
        "</button>";
    }

    html += '</div><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:6px;">' +
      '  <div style="display:flex;gap:6px;">';

    for (var j = 0; j < counts.length; j++) {
      html +=
        '<button type="button" class="chip ' + (cfg.count === counts[j].id ? "active" : "") + '" data-p-count="' + counts[j].id + '">' +
        escapeHtml(counts[j].label) +
        "</button>";
    }

    html +=
      "  </div>" +
      '  <button type="button" id="p-shuffle-toggle" class="tool-btn ' + (cfg.shuffle ? "active" : "") + '">Xáo trộn: ' + (cfg.shuffle ? "Bật" : "Tắt") + "</button>" +
      "</div></div>";

    if (pool.length === 0) {
      html +=
        '<div class="empty-state">' +
        "  <h4>Nhóm này hiện chưa có mục nào</h4>" +
        "  <p>Hãy chọn phạm vi Tất cả hoặc Chưa nhớ để bắt đầu luyện tập.</p>" +
        '  <button type="button" id="p-reset-scope" class="btn btn-secondary">Chọn Tất cả</button>' +
        "</div>";
      appMain.innerHTML = html;
      bindPracticeSetupEvents();
      return;
    }

    html +=
      '<h3 class="section-title">2. Chọn hình thức ôn tập</h3>' +
      '<div class="mode-list">' +
      '  <button type="button" class="mode-card" data-start-mode="mcq">' +
      '    <div class="mode-card-icon" style="background:#e0f2fe;color:#0284c7;">' +
      '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>' +
      "    </div>" +
      '    <div class="mode-card-body">' +
      "      <h4>B. Trắc nghiệm (4 đáp án)</h4>" +
      "      <p>Hiển thị mã phím, chọn đúng tên chức năng tương ứng</p>" +
      "    </div>" +
      "  </button>" +

      '  <button type="button" class="mode-card" data-start-mode="guess-code">' +
      '    <div class="mode-card-icon" style="background:#ccfbf1;color:#0d9488;">' +
      '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M7 16V4M7 4L3 8M7 4l4 4M17 8v12M17 20l4-4M17 20l-4-4"/></svg>' +
      "    </div>" +
      '    <div class="mode-card-body">' +
      "      <h4>C. Đoán mã phím (chiều ngược)</h4>" +
      "      <p>Hiển thị tên chức năng, chọn đúng mã phím tắt</p>" +
      "    </div>" +
      "  </button>" +

      '  <button type="button" class="mode-card" data-start-mode="match">' +
      '    <div class="mode-card-icon" style="background:#e0e7ff;color:#4f46e5;">' +
      '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="4" width="7" height="6" rx="1.5"/><rect x="14" y="4" width="7" height="6" rx="1.5"/><rect x="3" y="14" width="7" height="6" rx="1.5"/><rect x="14" y="14" width="7" height="6" rx="1.5"/></svg>' +
      "    </div>" +
      '    <div class="mode-card-body">' +
      "      <h4>D. Ghép đôi mã &amp; chức năng</h4>" +
      "      <p>Chạm lần lượt hoặc kéo thả ghép từng cặp chính xác</p>" +
      "    </div>" +
      "  </button>" +

      '  <button type="button" class="mode-card" data-start-mode="fill">' +
      '    <div class="mode-card-icon" style="background:#fef3c7;color:#d97706;">' +
      '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>' +
      "    </div>" +
      '    <div class="mode-card-body">' +
      "      <h4>E. Điền mã còn thiếu</h4>" +
      "      <p>Đọc tên chức năng và tự gõ lại chính xác mã phím</p>" +
      "    </div>" +
      "  </button>" +
      "</div>";

    appMain.innerHTML = html;
    bindPracticeSetupEvents();
  }

  function bindPracticeSetupEvents() {
    var cfg = state.practiceConfig;
    var sBtns = appMain.querySelectorAll("[data-p-scope]");
    for (var i = 0; i < sBtns.length; i++) {
      sBtns[i].onclick = function () {
        cfg.scope = this.getAttribute("data-p-scope");
        render();
      };
    }

    var cBtns = appMain.querySelectorAll("[data-p-count]");
    for (var j = 0; j < cBtns.length; j++) {
      cBtns[j].onclick = function () {
        cfg.count = this.getAttribute("data-p-count");
        render();
      };
    }

    var shBtn = document.getElementById("p-shuffle-toggle");
    if (shBtn) {
      shBtn.onclick = function () {
        cfg.shuffle = !cfg.shuffle;
        render();
      };
    }

    var resetScope = document.getElementById("p-reset-scope");
    if (resetScope) {
      resetScope.onclick = function () {
        cfg.scope = "all";
        render();
      };
    }

    var modeBtns = appMain.querySelectorAll("[data-start-mode]");
    for (var k = 0; k < modeBtns.length; k++) {
      modeBtns[k].onclick = function () {
        startQuiz(this.getAttribute("data-start-mode"));
      };
    }
  }

  // =========================================================================
  // 4. PHIÊN LÀM BÀI (B, C, D, E)
  // =========================================================================
  function buildDistractors(correctItem, totalNeeded) {
    var sameGroup = DATA.filter(function (x) {
      return x.id !== correctItem.id && x.group === correctItem.group;
    });
    var otherGroup = DATA.filter(function (x) {
      return x.id !== correctItem.id && x.group !== correctItem.group;
    });
    var candidates = shuffleArray(sameGroup).concat(shuffleArray(otherGroup));
    var chosen = [correctItem];
    for (var i = 0; i < candidates.length && chosen.length < totalNeeded; i++) {
      chosen.push(candidates[i]);
    }
    return shuffleArray(chosen);
  }

  function startQuiz(mode, overrideScope) {
    var scope = overrideScope || state.practiceConfig.scope;
    var pool = getFilteredItems(scope, "");
    if (pool.length === 0) {
      pool = DATA.slice();
    }
    if (state.practiceConfig.shuffle) {
      pool = shuffleArray(pool);
    }
    if (state.practiceConfig.count !== "all") {
      var limit = parseInt(state.practiceConfig.count, 10);
      if (pool.length > limit) pool = pool.slice(0, limit);
    }

    var quizObj = {
      mode: mode,
      scope: scope,
      items: pool,
      index: 0,
      correctCount: 0,
      wrongCount: 0,
      missedIds: [],
      answered: false,
      selectedOptionId: null,
      options: [],
      hintUsed: false,
      fillInput: "",
      fillCorrect: false
    };

    if (mode === "mcq" || mode === "guess-code") {
      quizObj.options = buildDistractors(pool[0], 4);
    } else if (mode === "match") {
      setupMatchRound(quizObj, 0);
    }

    state.quiz = quizObj;
    navigate("quiz");
  }

  function setupMatchRound(quizObj, startIdx) {
    var slice = quizObj.items.slice(startIdx, startIdx + 5);
    quizObj.matchStart = startIdx;
    quizObj.matchPairs = slice;
    quizObj.matchLeft = shuffleArray(slice);
    quizObj.matchRight = shuffleArray(slice);
    quizObj.matchedIds = [];
    quizObj.selectedLeftId = null;
    quizObj.selectedRightId = null;
    quizObj.roundMistakes = {};
  }

  function renderQuiz() {
    var q = state.quiz;
    if (!q) {
      navigate("practice");
      return;
    }

    if (q.mode === "mcq" || q.mode === "guess-code") {
      renderMcqQuiz(q);
    } else if (q.mode === "match") {
      renderMatchQuiz(q);
    } else if (q.mode === "fill") {
      renderFillQuiz(q);
    }
  }

  function renderMcqQuiz(q) {
    var item = q.items[q.index];
    var total = q.items.length;
    var pct = Math.round(((q.index + (q.answered ? 1 : 0)) / total) * 100);
    var isReverse = q.mode === "guess-code";
    var letters = ["A", "B", "C", "D"];

    var promptHtml = isReverse
      ? '<div class="quiz-prompt-label">Chọn mã phím tương ứng với chức năng</div>' +
        '<div class="quiz-prompt-fn">' + escapeHtml(item.name) + "</div>"
      : '<div class="quiz-prompt-label">Mã phím này tương ứng chức năng nào?</div>' +
        '<div class="code-badge large ' + item.group + '">' + escapeHtml(item.code) + "</div>";

    var optionsContainerClass = isReverse ? "options-grid-2" : "options-list";
    var optsHtml = '<div class="' + optionsContainerClass + '">';

    for (var i = 0; i < q.options.length; i++) {
      var opt = q.options[i];
      var cls = "option-btn";
      if (q.answered) {
        if (opt.id === item.id) cls += " correct";
        else if (opt.id === q.selectedOptionId) cls += " wrong";
      }

      if (isReverse) {
        optsHtml +=
          '<button type="button" class="' + cls + '" data-opt-id="' + opt.id + '" ' + (q.answered ? "disabled" : "") + ">" +
          escapeHtml(opt.code) +
          "</button>";
      } else {
        optsHtml +=
          '<button type="button" class="' + cls + '" data-opt-id="' + opt.id + '" ' + (q.answered ? "disabled" : "") + ">" +
          '  <span class="option-letter">' + letters[i] + "</span>" +
          '  <span>' + escapeHtml(opt.name) + "</span>" +
          "</button>";
      }
    }
    optsHtml += "</div>";

    var feedbackHtml = "";
    if (q.answered) {
      var isRight = q.selectedOptionId === item.id;
      feedbackHtml =
        '<div class="feedback-banner ' + (isRight ? "ok" : "err") + '">' +
        (isRight ? "✓ Chính xác! " : "✕ Chưa đúng. Đáp án đúng: ") +
        "<strong>" + escapeHtml(item.code) + "</strong> → " + escapeHtml(item.name) +
        "</div>" +
        '<button type="button" id="quiz-next-btn" class="btn btn-primary btn-full" style="margin-top:12px;">' +
        (q.index + 1 < total ? "Câu tiếp theo →" : "Xem kết quả") +
        "</button>";
    }

    appMain.innerHTML =
      '<div class="quiz-progress-row">' +
      "  <span>Câu " + (q.index + 1) + " / " + total + "</span>" +
      "  <span>Đúng: " + q.correctCount + " · Sai: " + q.wrongCount + "</span>" +
      "</div>" +
      '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="quiz-prompt-card">' + promptHtml + "</div>" +
      optsHtml +
      feedbackHtml;

    var optBtns = appMain.querySelectorAll("[data-opt-id]");
    for (var j = 0; j < optBtns.length; j++) {
      optBtns[j].onclick = function () {
        if (q.answered) return;
        var chosenId = Number(this.getAttribute("data-opt-id"));
        q.answered = true;
        q.selectedOptionId = chosenId;
        var ok = chosenId === item.id;
        if (ok) {
          q.correctCount += 1;
        } else {
          q.wrongCount += 1;
          if (q.missedIds.indexOf(item.id) === -1) q.missedIds.push(item.id);
        }
        Storage.recordAnswer(item.id, ok);
        render();
      };
    }

    var nextBtn = document.getElementById("quiz-next-btn");
    if (nextBtn) {
      nextBtn.onclick = function () {
        if (q.index + 1 < total) {
          q.index += 1;
          q.answered = false;
          q.selectedOptionId = null;
          q.options = buildDistractors(q.items[q.index], 4);
          render();
        } else {
          finishQuiz();
        }
      };
    }
  }

  function renderMatchQuiz(q) {
    var totalItems = q.items.length;
    var doneCount = q.matchStart + q.matchedIds.length;
    var pct = Math.round((doneCount / totalItems) * 100);
    var roundDone = q.matchedIds.length === q.matchPairs.length;

    var leftHtml = '<div class="match-col">';
    for (var i = 0; i < q.matchLeft.length; i++) {
      var l = q.matchLeft[i];
      var lMatched = q.matchedIds.indexOf(l.id) !== -1;
      var lSel = q.selectedLeftId === l.id;
      leftHtml +=
        '<button type="button" draggable="' + (!lMatched) + '" class="match-tile code-tile ' + (lMatched ? "matched" : "") + (lSel ? " selected" : "") + '" data-left-id="' + l.id + '" ' + (lMatched ? "disabled" : "") + ">" +
        escapeHtml(l.code) +
        "</button>";
    }
    leftHtml += "</div>";

    var rightHtml = '<div class="match-col">';
    for (var j = 0; j < q.matchRight.length; j++) {
      var r = q.matchRight[j];
      var rMatched = q.matchedIds.indexOf(r.id) !== -1;
      var rSel = q.selectedRightId === r.id;
      rightHtml +=
        '<button type="button" class="match-tile ' + (rMatched ? "matched" : "") + (rSel ? " selected" : "") + '" data-right-id="' + r.id + '" ' + (rMatched ? "disabled" : "") + ">" +
        escapeHtml(r.name) +
        "</button>";
    }
    rightHtml += "</div>";

    var roundNumber = Math.floor(q.matchStart / 5) + 1;
    var totalRounds = Math.ceil(totalItems / 5);

    var footerHtml = "";
    if (roundDone) {
      var hasMore = q.matchStart + q.matchPairs.length < totalItems;
      footerHtml =
        '<div class="feedback-banner ok">✓ Đã ghép xong lượt ' + roundNumber + "/" + totalRounds + "!</div>" +
        '<button type="button" id="match-next-round" class="btn btn-primary btn-full" style="margin-top:12px;">' +
        (hasMore ? "Lượt tiếp theo →" : "Xem kết quả") +
        "</button>";
    } else {
      footerHtml =
        '<p style="text-align:center;font-size:12.5px;color:var(--text-soft);margin:14px 0 0;">Chạm 1 mã bên trái rồi chạm chức năng tương ứng bên phải (hoặc kéo thả).</p>';
    }

    appMain.innerHTML =
      '<div class="quiz-progress-row">' +
      "  <span>Lượt " + roundNumber + " / " + totalRounds + "</span>" +
      "  <span>Đã ghép: " + doneCount + " / " + totalItems + "</span>" +
      "</div>" +
      '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="match-board">' + leftHtml + rightHtml + "</div>" +
      footerHtml;

    function tryPair(leftId, rightId) {
      if (leftId === null || rightId === null) return;
      if (leftId === rightId) {
        q.matchedIds.push(leftId);
        if (!q.roundMistakes[leftId]) {
          q.correctCount += 1;
          Storage.recordAnswer(leftId, true);
        }
        q.selectedLeftId = null;
        q.selectedRightId = null;
        render();
      } else {
        if (!q.roundMistakes[leftId]) {
          q.roundMistakes[leftId] = true;
          q.wrongCount += 1;
          if (q.missedIds.indexOf(leftId) === -1) q.missedIds.push(leftId);
          Storage.recordAnswer(leftId, false);
        }
        var lEl = appMain.querySelector('[data-left-id="' + leftId + '"]');
        var rEl = appMain.querySelector('[data-right-id="' + rightId + '"]');
        if (lEl) lEl.classList.add("mismatch");
        if (rEl) rEl.classList.add("mismatch");
        q.selectedLeftId = null;
        q.selectedRightId = null;
        setTimeout(function () {
          if (lEl) lEl.classList.remove("mismatch", "selected");
          if (rEl) rEl.classList.remove("mismatch", "selected");
        }, 360);
      }
    }

    var leftTiles = appMain.querySelectorAll("[data-left-id]");
    for (var a = 0; a < leftTiles.length; a++) {
      leftTiles[a].onclick = function () {
        var id = Number(this.getAttribute("data-left-id"));
        q.selectedLeftId = q.selectedLeftId === id ? null : id;
        if (q.selectedLeftId !== null && q.selectedRightId !== null) {
          tryPair(q.selectedLeftId, q.selectedRightId);
        } else {
          render();
        }
      };
      leftTiles[a].addEventListener("dragstart", function (e) {
        var id = this.getAttribute("data-left-id");
        if (e.dataTransfer) e.dataTransfer.setData("text/plain", id);
        q.selectedLeftId = Number(id);
      });
    }

    var rightTiles = appMain.querySelectorAll("[data-right-id]");
    for (var b = 0; b < rightTiles.length; b++) {
      rightTiles[b].onclick = function () {
        var id = Number(this.getAttribute("data-right-id"));
        q.selectedRightId = q.selectedRightId === id ? null : id;
        if (q.selectedLeftId !== null && q.selectedRightId !== null) {
          tryPair(q.selectedLeftId, q.selectedRightId);
        } else {
          render();
        }
      };
      rightTiles[b].addEventListener("dragover", function (e) {
        e.preventDefault();
      });
      rightTiles[b].addEventListener("drop", function (e) {
        e.preventDefault();
        var rightId = Number(this.getAttribute("data-right-id"));
        var leftId = q.selectedLeftId;
        if (e.dataTransfer && e.dataTransfer.getData("text/plain")) {
          leftId = Number(e.dataTransfer.getData("text/plain"));
        }
        tryPair(leftId, rightId);
      });
    }

    var nextRoundBtn = document.getElementById("match-next-round");
    if (nextRoundBtn) {
      nextRoundBtn.onclick = function () {
        var nextStart = q.matchStart + q.matchPairs.length;
        if (nextStart < totalItems) {
          setupMatchRound(q, nextStart);
          render();
        } else {
          finishQuiz();
        }
      };
    }
  }

  function renderFillQuiz(q) {
    var item = q.items[q.index];
    var total = q.items.length;
    var pct = Math.round(((q.index + (q.answered ? 1 : 0)) / total) * 100);

    var hintText = "";
    if (q.hintUsed && !q.answered) {
      hintText =
        '<div style="font-size:13px;color:#0369a1;font-weight:700;margin-bottom:10px;text-align:center;">' +
        "Gợi ý: Mã gồm " + item.code.length + ' ký tự, bắt đầu bằng "' + escapeHtml(item.code.charAt(0)) + '"' +
        "</div>";
    }

    var actionArea = "";
    if (!q.answered) {
      actionArea =
        '<input id="fill-code-input" class="fill-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + escapeHtml(q.fillInput) + '" placeholder="Nhập mã phím..." />' +
        hintText +
        '<div style="display:grid;grid-template-columns:1fr 1.6fr;gap:10px;">' +
        '  <button type="button" id="fill-hint-btn" class="btn btn-secondary">Gợi ý</button>' +
        '  <button type="button" id="fill-check-btn" class="btn btn-primary">Kiểm tra</button>' +
        "</div>";
    } else {
      actionArea =
        '<div class="feedback-banner ' + (q.fillCorrect ? "ok" : "err") + '">' +
        (q.fillCorrect
          ? "✓ Chính xác! "
          : '✕ Bạn nhập "' + escapeHtml(q.fillInput || "(trống)") + '". Đáp án đúng là: ') +
        '<div style="margin-top:6px;"><strong>' + escapeHtml(item.code) + "</strong> → " + escapeHtml(item.name) + "</div>" +
        '<div style="margin-top:4px;font-size:12.5px;opacity:0.9;">Nhóm tài liệu: ' + (item.group === "mau" ? "Mã chọn mẫu siêu âm" : "Phím gõ tắt mô tả kết quả") + "</div>" +
        "</div>" +
        '<button type="button" id="fill-next-btn" class="btn btn-primary btn-full" style="margin-top:12px;">' +
        (q.index + 1 < total ? "Câu tiếp theo →" : "Xem kết quả") +
        "</button>";
    }

    appMain.innerHTML =
      '<div class="quiz-progress-row">' +
      "  <span>Câu " + (q.index + 1) + " / " + total + "</span>" +
      "  <span>Đúng: " + q.correctCount + " · Sai: " + q.wrongCount + "</span>" +
      "</div>" +
      '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="quiz-prompt-card">' +
      '  <div class="quiz-prompt-label">Nhập mã phím tương ứng chức năng</div>' +
      '  <div class="quiz-prompt-fn">' + escapeHtml(item.name) + "</div>" +
      "</div>" +
      actionArea;

    if (!q.answered) {
      var input = document.getElementById("fill-code-input");
      input.focus();

      function submitFill() {
        var val = input.value.trim();
        q.fillInput = val;
        var ok = val.toLowerCase() === item.code.trim().toLowerCase();
        q.answered = true;
        q.fillCorrect = ok;
        if (ok) {
          q.correctCount += 1;
        } else {
          q.wrongCount += 1;
          if (q.missedIds.indexOf(item.id) === -1) q.missedIds.push(item.id);
        }
        Storage.recordAnswer(item.id, ok);
        render();
      }

      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") submitFill();
      });
      document.getElementById("fill-check-btn").onclick = submitFill;
      document.getElementById("fill-hint-btn").onclick = function () {
        q.fillInput = input.value;
        q.hintUsed = true;
        render();
      };
    } else {
      document.getElementById("fill-next-btn").onclick = function () {
        if (q.index + 1 < total) {
          q.index += 1;
          q.answered = false;
          q.hintUsed = false;
          q.fillInput = "";
          render();
        } else {
          finishQuiz();
        }
      };
    }
  }

  function finishQuiz() {
    var q = state.quiz;
    var total = q.items.length;
    Storage.recordSession(q.correctCount, total);
    state.lastResult = {
      mode: q.mode,
      scope: q.scope,
      total: total,
      correct: q.correctCount,
      wrong: q.wrongCount,
      missedIds: q.missedIds.slice()
    };
    state.quiz = null;
    navigate("result");
  }

  // =========================================================================
  // 5. TRANG KẾT QUẢ
  // =========================================================================
  function renderResult() {
    var res = state.lastResult;
    if (!res) {
      navigate("practice");
      return;
    }

    var st = Storage.getState();
    var acc = res.total > 0 ? Math.round((res.correct / res.total) * 100) : 0;
    var memRate = Math.round((st.memorizedIds.length / DATA.length) * 100);
    var radius = 48;
    var circum = 2 * Math.PI * radius;
    var dashOffset = circum - (acc / 100) * circum;

    var missedItemsHtml = "";
    if (res.missedIds.length > 0) {
      missedItemsHtml =
        '<h3 class="section-title" style="margin-top:16px;">Các mã vừa làm sai (' + res.missedIds.length + ")</h3>" +
        '<div class="shortcut-list">';
      for (var i = 0; i < res.missedIds.length; i++) {
        var it = getItemById(res.missedIds[i]);
        if (!it) continue;
        missedItemsHtml +=
          '<div class="shortcut-item">' +
          '  <div class="code-badge ' + it.group + '">' + escapeHtml(it.code) + "</div>" +
          '  <div class="shortcut-info"><div class="shortcut-name">' + escapeHtml(it.name) + "</div></div>" +
          "</div>";
      }
      missedItemsHtml += "</div>";
    }

    appMain.innerHTML =
      '<div class="result-hero">' +
      '  <div class="ring-wrap">' +
      '    <svg width="120" height="120" viewBox="0 0 120 120">' +
      '      <circle cx="60" cy="60" r="' + radius + '" fill="none" stroke="#dbeafe" stroke-width="10"/>' +
      '      <circle cx="60" cy="60" r="' + radius + '" fill="none" stroke="#0284c7" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + circum.toFixed(1) + '" stroke-dashoffset="' + dashOffset.toFixed(1) + '" transform="rotate(-90 60 60)"/>' +
      "    </svg>" +
      '    <div class="ring-text"><strong>' + acc + "%</strong><span>Chính xác</span></div>" +
      "  </div>" +
      '  <h2 style="margin:0 0 4px;font-size:19px;">' + (acc >= 80 ? "Ghi nhớ rất tốt!" : "Tiếp tục cố gắng nhé!") + "</h2>" +
      '  <p style="margin:0;font-size:13px;color:var(--text-muted);">Tỷ lệ ghi nhớ toàn sổ tay: <strong>' + memRate + "%</strong> (" + st.memorizedIds.length + "/" + DATA.length + ")</p>" +
      '  <div class="stats-row" style="margin-top:14px;">' +
      '    <div class="stat-chip ok"><strong>' + res.correct + "</strong><span>Câu đúng</span></div>" +
      '    <div class="stat-chip err"><strong>' + res.wrong + "</strong><span>Câu sai</span></div>" +
      '    <div class="stat-chip todo"><strong>' + res.total + "</strong><span>Tổng câu</span></div>" +
      "  </div>" +
      "</div>" +

      '<div style="display:flex;flex-direction:column;gap:9px;">' +
      (res.missedIds.length > 0
        ? '<button type="button" id="res-retry-wrong" class="btn btn-primary btn-full">Ôn tập lại câu sai</button>'
        : "") +
      '  <button type="button" id="res-retry-same" class="btn btn-secondary btn-full">Làm lại dạng bài này</button>' +
      '  <button type="button" id="res-home" class="btn btn-soft btn-full">Về trang chủ</button>' +
      "</div>" +
      missedItemsHtml;

    var retryWrong = document.getElementById("res-retry-wrong");
    if (retryWrong) {
      retryWrong.onclick = function () {
        startQuiz(res.mode, "wrong");
      };
    }

    document.getElementById("res-retry-same").onclick = function () {
      startQuiz(res.mode, res.scope);
    };
    document.getElementById("res-home").onclick = function () {
      navigate("home");
    };
  }

  // =========================================================================
  // 6. TRANG ÔN TẬP CÂU SAI
  // =========================================================================
  function renderWrong() {
    var wrongItems = getFilteredItems("wrong", "");

    if (wrongItems.length === 0) {
      appMain.innerHTML =
        '<div class="empty-state">' +
        '  <div style="width:60px;height:60px;margin:0 auto;border-radius:18px;background:#ecfdf5;color:#10b981;display:flex;align-items:center;justify-content:center;">' +
        '    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6L9 17l-5-5"/></svg>' +
        "  </div>" +
        "  <h4>Tuyệt vời! Chưa có câu sai nào</h4>" +
        "  <p>Khi bạn trả lời sai trong lúc luyện tập hoặc đánh dấu Chưa nhớ, các mã sẽ tự động lưu tại đây để ôn lại.</p>" +
        '  <button type="button" id="wrong-go-practice" class="btn btn-primary">Bắt đầu luyện tập ngay</button>' +
        "</div>";

      document.getElementById("wrong-go-practice").onclick = function () {
        navigate("practice");
      };
      return;
    }

    var listHtml = '<div class="shortcut-list">';
    for (var i = 0; i < wrongItems.length; i++) {
      var it = wrongItems[i];
      listHtml +=
        '<div class="shortcut-item">' +
        '  <div class="code-badge ' + it.group + '">' + escapeHtml(it.code) + "</div>" +
        '  <div class="shortcut-info"><div class="shortcut-name">' + escapeHtml(it.name) + "</div></div>" +
        '  <button type="button" class="tool-btn" data-clear-wrong="' + it.id + '" style="height:34px;font-size:12px;">Đã thuộc</button>' +
        "</div>";
    }
    listHtml += "</div>";

    appMain.innerHTML =
      '<div class="card" style="margin-bottom:12px;">' +
      '  <div class="section-title">Ôn nhanh ' + wrongItems.length + " mã hay nhầm</div>" +
      '  <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
      '    <button type="button" class="btn btn-primary" data-wrong-mode="mcq" style="height:44px;font-size:13.5px;">Trắc nghiệm</button>' +
      '    <button type="button" class="btn btn-secondary" data-wrong-mode="guess-code" style="height:44px;font-size:13.5px;">Đoán mã</button>' +
      '    <button type="button" class="btn btn-secondary" data-wrong-mode="match" style="height:44px;font-size:13.5px;">Ghép đôi</button>' +
      '    <button type="button" class="btn btn-secondary" data-wrong-mode="fill" style="height:44px;font-size:13.5px;">Điền mã</button>' +
      "  </div>" +
      "</div>" +
      '<h3 class="section-title">Danh sách câu sai</h3>' +
      listHtml;

    var modeBtns = appMain.querySelectorAll("[data-wrong-mode]");
    for (var j = 0; j < modeBtns.length; j++) {
      modeBtns[j].onclick = function () {
        startQuiz(this.getAttribute("data-wrong-mode"), "wrong");
      };
    }

    var clearBtns = appMain.querySelectorAll("[data-clear-wrong]");
    for (var k = 0; k < clearBtns.length; k++) {
      clearBtns[k].onclick = function () {
        var id = Number(this.getAttribute("data-clear-wrong"));
        Storage.clearWrong(id);
        Storage.setMemorized(id, true);
        render();
      };
    }
  }

  // Render tổng
  function render() {
    updateChrome();
    if (state.view === "home") renderHome();
    else if (state.view === "learn") renderLearn();
    else if (state.view === "practice") renderPractice();
    else if (state.view === "quiz") renderQuiz();
    else if (state.view === "result") renderResult();
    else if (state.view === "wrong") renderWrong();
  }

  // Gắn sự kiện thanh điều hướng dưới
  var navButtons = bottomNav.querySelectorAll(".nav-item");
  for (var n = 0; n < navButtons.length; n++) {
    navButtons[n].onclick = function () {
      var target = this.getAttribute("data-nav");
      navigate(target);
    };
  }

  // Khởi tạo ứng dụng
  Storage.load();
  render();
})();
