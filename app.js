(() => {
  const STORE_KEY = "uestc_pathophys_review_v2";
  const defaultState = {
    answers: {},
    starred: {},
    trapsDone: {},
    termsDone: {},
    activeTab: "home",
    dark: false,
    largeFont: false,
    learnChapter: "ch02",
    learnAllMode: false,
    quizFocusMode: true
  };

  let state = loadState();
  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY) || localStorage.getItem("uestc_pathophys_review_v1");
      return raw ? { ...defaultState, ...JSON.parse(raw) } : { ...defaultState };
    } catch { return { ...defaultState }; }
  }
  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {}
    updateStats();
  }

  // ===== Semantic Rich-Text Formatter =====
  function richText(str) {
    if (!str) return "";
    return str
      .replace(/\[\[(?:红|red):([^\]]+)\]\]/gi, '<span class="hl-red">$1</span>')
      .replace(/\[\[(?:金|gold):([^\]]+)\]\]/gi, '<span class="hl-gold">$1</span>')
      .replace(/\[\[(?:绿|green):([^\]]+)\]\]/gi, '<span class="hl-green">$1</span>')
      .replace(/\[\[(?:蓝|blue):([^\]]+)\]\]/gi, '<span class="hl-blue">$1</span>')
      .replace(/\{\{([^}]+)\}\}/g, '<span class="kw" tabindex="0">$1</span>')
      .replace(/`([^`]+)`/g, '<span class="hl-blue">$1</span>')
      .replace(/【([^】]+)】/g, '<strong>【$1】</strong>');
  }

  // ===== Theme & Font Size =====
  function applyPrefs() {
    document.body.classList.toggle("dark", !!state.dark);
    document.body.classList.toggle("large-font", !!state.largeFont);
    const themeLabel = state.dark ? "☀️ 浅色模式" : "🌙 护眼模式";
    const themeIcon = state.dark ? "☀️" : "🌙";
    document.getElementById("btn-theme-pc").textContent = themeLabel;
    document.getElementById("btn-theme-m").textContent = themeIcon;
    document.getElementById("btn-font-pc").textContent = state.largeFont ? "A- 标准字号" : "A+ 大号字";
    document.getElementById("btn-font-m").textContent = state.largeFont ? "A-" : "A+";
  }

  function toggleTheme() { state.dark = !state.dark; applyPrefs(); saveState(); }
  function toggleFont()  { state.largeFont = !state.largeFont; applyPrefs(); saveState(); }
  document.getElementById("btn-theme-pc").addEventListener("click", toggleTheme);
  document.getElementById("btn-theme-m").addEventListener("click", toggleTheme);
  document.getElementById("btn-font-pc").addEventListener("click", toggleFont);
  document.getElementById("btn-font-m").addEventListener("click", toggleFont);

  // ===== Navigation =====
  function switchTab(tab) {
    state.activeTab = tab;
    saveState();
    document.querySelectorAll(".nav-item, .mt-item").forEach(el => {
      el.classList.toggle("active", el.dataset.tab === tab);
    });
    document.querySelectorAll(".panel").forEach(p => {
      p.classList.toggle("active", p.id === `panel-${tab}`);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  document.querySelectorAll(".nav-item, .mt-item").forEach(btn => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
  document.querySelectorAll("[data-jump]").forEach(el => {
    el.addEventListener("click", () => switchTab(el.dataset.jump));
  });

  document.getElementById("btn-reset-pc").addEventListener("click", () => {
    if (confirm("确定清空所有刷题记录、错题本和背诵进度吗？")) {
      const keepDark = state.dark, keepFont = state.largeFont;
      state = { ...defaultState, dark: keepDark, largeFont: keepFont };
      saveState();
      renderAll();
    }
  });

  // ===== Global Stats & Home Dashboard =====
  function updateStats() {
    const totalQ = window.QUIZ_BANK.length;
    let done = 0, correct = 0, wrong = 0;
    window.QUIZ_BANK.forEach(q => {
      const a = state.answers[q.id];
      if (a) { done++; if (a === q.answer) correct++; else wrong++; }
    });
    const acc = done ? Math.round((correct / done) * 100) + "%" : "--";
    const trapsDone = Object.values(state.trapsDone).filter(Boolean).length;
    const termsDone = Object.values(state.termsDone).filter(Boolean).length;
    const totalItems = totalQ + window.AUDIO_INTEL.traps.length + window.SUBJECTIVE_DATA.terms.length;
    const masteredItems = correct + trapsDone + termsDone;
    const pct = Math.round((masteredItems / totalItems) * 100);

    document.getElementById("sb-overall-pct").textContent = `${pct}%`;
    document.getElementById("sb-overall-bar").style.width = `${pct}%`;
    document.getElementById("sb-done-meta").textContent = `真题 ${done}/${totalQ}`;
    document.getElementById("sb-wrong-meta").textContent = `错题 ${wrong}`;
    document.getElementById("mh-stats").textContent = `真题 ${done}/${totalQ} · 错题 ${wrong} · 掌握 ${pct}%`;

    document.getElementById("kpi-done").innerHTML = `${done} <small>/ ${totalQ}</small>`;
    document.getElementById("kpi-acc").textContent = `当前正确率 ${acc}`;
    document.getElementById("kpi-wrong").textContent = wrong;
    document.getElementById("kpi-traps").innerHTML = `${trapsDone} <small>/ ${window.AUDIO_INTEL.traps.length}</small>`;
    document.getElementById("kpi-terms").innerHTML = `${termsDone} <small>/ ${window.SUBJECTIVE_DATA.terms.length}</small>`;

    renderHomeChapterMap();
  }

  function chapterShortName(title) {
    return title.replace(/^第\d+章\s*/, "").replace(/（.*）/, "").replace("弥散性血管内凝血", "DIC").replace("水钠平衡及紊乱", "水钠平衡").replace("钾离子平衡紊乱", "钾离子平衡").replace("酸碱平衡紊乱", "酸碱平衡");
  }

  function renderHomeChapterMap() {
    const box = document.getElementById("home-chapter-map");
    box.innerHTML = window.CHAPTERS_DATA.map(ch => {
      const key = chapterShortName(ch.title);
      const qs = window.QUIZ_BANK.filter(q => q.chapter === key);
      const ok = qs.filter(q => state.answers[q.id] === q.answer).length;
      const pct = qs.length ? Math.round((ok / qs.length) * 100) : 0;
      return `
        <div class="cmap-card" data-open-ch="${ch.id}">
          <div class="cmap-top"><span>${ch.hours}</span><span>真题 ${ok}/${qs.length}</span></div>
          <div class="cmap-title">${ch.title}</div>
          <div class="cmap-bar"><div style="width:${pct}%"></div></div>
        </div>
      `;
    }).join("");
    box.querySelectorAll("[data-open-ch]").forEach(el => {
      el.addEventListener("click", () => {
        state.learnChapter = el.dataset.openCh;
        state.learnAllMode = false;
        saveState();
        switchTab("learn");
        renderLearn();
      });
    });
  }

  document.getElementById("kpi-wrong-card").addEventListener("click", () => {
    qFilter.status = "wrong";
    qFilter.chapter = "全部";
    qFilter.type = "all";
    syncQuizFilterUI();
    quizFocusIdx = 0;
    renderQuiz();
    switchTab("quiz");
  });
  document.getElementById("btn-home-mock").addEventListener("click", () => {
    switchTab("quiz");
    startMockExam();
  });
  document.getElementById("btn-home-feishu").addEventListener("click", () => {
    switchTab("cram");
    const fBtn = document.querySelector('[data-cram="feishu"]');
    if (fBtn) fBtn.click();
  });

  // ===== TAB 2: Learn (精讲知识点) =====
  function renderLearn() {
    const nav = document.getElementById("learn-chapter-nav");
    nav.innerHTML = window.CHAPTERS_DATA.map(c => `
      <button class="chip ${!state.learnAllMode && state.learnChapter === c.id ? "active" : ""}" data-lch="${c.id}">
        ${c.title}
      </button>
    `).join("");
    nav.querySelectorAll("[data-lch]").forEach(b => b.addEventListener("click", () => {
      state.learnChapter = b.dataset.lch;
      state.learnAllMode = false;
      saveState();
      renderLearn();
    }));
    const activeChip = nav.querySelector(".chip.active");
    if (activeChip) activeChip.scrollIntoView({ inline: "center", block: "nearest" });

    document.getElementById("btn-learn-view-mode").textContent = state.learnAllMode ? "切换：单章专注阅读" : "切换：全部12章展开";

    const list = state.learnAllMode
      ? window.CHAPTERS_DATA
      : window.CHAPTERS_DATA.filter(c => c.id === state.learnChapter);

    const box = document.getElementById("learn-content");
    box.innerHTML = list.map(c => {
      const enrich = window.CHAPTER_ENRICH[c.id] || {};
      const key = chapterShortName(c.title);
      const qCount = window.QUIZ_BANK.filter(q => q.chapter === key).length;
      const idx = window.CHAPTERS_DATA.findIndex(x => x.id === c.id);
      const prevCh = idx > 0 ? window.CHAPTERS_DATA[idx - 1] : null;
      const nextCh = idx < window.CHAPTERS_DATA.length - 1 ? window.CHAPTERS_DATA[idx + 1] : null;

      return `
        <article class="ch-card">
          <div class="ch-head">
            <div>
              <span class="tag tag-primary">${c.part} · ${c.hours}</span>
              <h2 style="margin-top:6px;">${c.title}</h2>
            </div>
            <div class="row">${c.hot.map(h => `<span class="tag tag-gold">🔥 ${h}</span>`).join("")}</div>
          </div>

          ${enrich.flow ? `
            <div class="flow-box">
              <div class="flow-label">🧭 核心病理生理机理主线</div>
              <div class="flow-steps">
                ${enrich.flow.map((node, i) => `<span class="flow-node">${node}</span>${i < enrich.flow.length - 1 ? '<span class="flow-arrow">→</span>' : ''}`).join("")}
              </div>
            </div>
          ` : ""}

          ${enrich.deepTip ? `<div class="deep-tip"><strong>💡 一句话先抓本质：</strong>${richText(enrich.deepTip)}</div>` : ""}

          ${(window.DEEP_LECTURES && window.DEEP_LECTURES[c.id]) ? `
            <div class="deep-section">
              <div class="deep-sec-title">🎓 名师逐点精讲（彻底听懂“为什么”，不靠死背）</div>
              <div class="deep-list">
                ${window.DEEP_LECTURES[c.id].map(lec => `
                  <div class="deep-card">
                    <div class="deep-card-head">
                      <span class="tag tag-primary">${lec.tag}</span>
                      <span class="deep-card-title">${lec.title}</span>
                    </div>
                    ${lec.body.map(p => `<p>${richText(p)}</p>`).join("")}
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ""}

          <div class="ch-summary"><strong>📌 核心纲要（可配合遮字盲测）：</strong>${richText(c.summary)}</div>

          <div class="table-wrap">
            <table>
              <thead><tr>${c.table.headers.map(h => `<th>${h}</th>`).join("")}</tr></thead>
              <tbody>
                ${c.table.rows.map(r => `<tr>${r.map(cell => `<td>${richText(cell)}</td>`).join("")}</tr>`).join("")}
              </tbody>
            </table>
          </div>

          <ul class="ch-bullets">
            ${c.bullets.map(b => `<li>${richText(b)}</li>`).join("")}
          </ul>

          <div class="ch-foot">
            <div class="row">
              ${!state.learnAllMode && prevCh ? `<button class="btn-outline" data-goto-ch="${prevCh.id}">← 上一章：${prevCh.title}</button>` : ""}
              ${!state.learnAllMode && nextCh ? `<button class="btn-outline" data-goto-ch="${nextCh.id}">下一章：${nextCh.title} →</button>` : ""}
            </div>
            ${qCount ? `<button class="btn-primary" data-jump-quiz-ch="${key}">🎯 去刷本章真题（${qCount} 题）→</button>` : ""}
          </div>
        </article>
      `;
    }).join("");

    box.querySelectorAll(".kw").forEach(span => {
      span.addEventListener("click", () => span.classList.toggle("revealed"));
    });
    box.querySelectorAll("[data-goto-ch]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.learnChapter = btn.dataset.gotoCh;
        saveState();
        renderLearn();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
    box.querySelectorAll("[data-jump-quiz-ch]").forEach(btn => {
      btn.addEventListener("click", () => {
        qFilter.chapter = btn.dataset.jumpQuizCh;
        qFilter.status = "all";
        qFilter.type = "all";
        quizFocusIdx = 0;
        syncQuizFilterUI();
        renderQuiz();
        switchTab("quiz");
      });
    });
  }

  document.getElementById("btn-learn-view-mode").addEventListener("click", () => {
    state.learnAllMode = !state.learnAllMode;
    saveState();
    renderLearn();
  });
  document.getElementById("blur-mode-toggle").addEventListener("change", e => {
    document.body.classList.toggle("blur-mode", e.target.checked);
    document.querySelectorAll(".kw.revealed").forEach(x => x.classList.remove("revealed"));
  });

  // ===== TAB 3: Cram (考前速记) =====
  let activeTrapChapter = "全部";
  function renderCram() {
    // 1. Traps
    const chapters = ["全部", ...new Set(window.AUDIO_INTEL.traps.map(t => t.chapter))];
    const fRow = document.getElementById("trap-filter-row");
    fRow.innerHTML = chapters.map(ch => `
      <button class="chip ${ch === activeTrapChapter ? "active" : ""}" data-tchap="${ch}">${ch}</button>
    `).join("");
    fRow.querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => {
      activeTrapChapter = b.dataset.tchap;
      renderCram();
    }));

    const list = window.AUDIO_INTEL.traps.filter(t => activeTrapChapter === "全部" || t.chapter === activeTrapChapter);
    const trapsEl = document.getElementById("audio-traps");
    trapsEl.innerHTML = list.map(t => {
      const done = !!state.trapsDone[t.id];
      return `
        <div class="trap-card ${done ? "mastered" : ""}">
          <div class="trap-top">
            <div class="row">
              <span class="tag tag-primary">${t.chapter}</span>
              <span class="tag ${t.level === "极高危" ? "tag-danger" : "tag-gold"}">${t.level}</span>
            </div>
            <button class="btn-outline" data-trap-toggle="${t.id}">${done ? "✅ 已避坑" : "标为已掌握"}</button>
          </div>
          <div class="trap-title">${t.title}</div>
          <div class="trap-wrong"><strong>❌ 常见误区：</strong>${t.wrong}</div>
          <div class="trap-right"><strong>✅ 老师纠偏：</strong>${richText(t.right)}</div>
        </div>
      `;
    }).join("");
    trapsEl.querySelectorAll("[data-trap-toggle]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.trapToggle;
        state.trapsDone[id] = !state.trapsDone[id];
        saveState();
        renderCram();
      });
    });

    // 2. Numbers Wall
    document.getElementById("cram-numbers-wall").innerHTML = window.CRAM_DATA.numbersWall.map(g => `
      <div>
        <h3>🔢 ${g.group}</h3>
        <div class="num-grid">
          ${g.items.map(it => `
            <div class="num-card">
              <div class="num-k">${it.k}</div>
              <div class="num-v">${it.v}</div>
              <div class="num-tip">${it.tip}</div>
            </div>
          `).join("")}
        </div>
      </div>
    `).join("");

    // 3. Mnemonics
    document.getElementById("cram-mnemonics-list").innerHTML = window.CRAM_DATA.mnemonics.map(m => `
      <div class="mne-card">
        <span class="tag tag-primary">${m.chapter}</span>
        <div class="mne-title">${m.title}</div>
        <div class="mne-body">${richText(m.content)}</div>
      </div>
    `).join("");

    // 4. Audio Intel & Skip list
    document.getElementById("audio-exam-format").innerHTML = window.AUDIO_INTEL.examFormat.highlights.map(h => `
      <div class="hero-card">
        <span class="tag tag-gold">🎙️ ${h.tag}</span>
        <p>${richText(h.text)}</p>
      </div>
    `).join("");
    document.getElementById("audio-skip-list").innerHTML = window.AUDIO_INTEL.skipList.map(s => `
      <div class="skip-card">
        <span class="tag">${s.chapter}</span>
        <div class="skip-title">✂️ ${s.item}</div>
        <p>${richText(s.detail)}</p>
      </div>
    `).join("");

    // 5. Feishu Supplement & 2024-2026 Past Exams
    const fs = window.FEISHU_SUPPLEMENT;
    if (fs) {
      document.getElementById("feishu-content").innerHTML = `
        <div class="deep-tip" style="margin-bottom:16px;">
          <strong>📎 外部补充来源声明：</strong>${fs.meta.credit}
          <a href="${fs.meta.url}" target="_blank" rel="noopener" style="color:var(--primary);font-weight:800;margin-left:6px;">打开原飞书文档 ↗</a>
        </div>
        <div class="section-bar" style="margin-top:8px;">
          <h3>🏆 2024–2026 电子科技大学医学院历年期末真题回忆（4 套）</h3>
        </div>
        <div class="shorts-stack" style="margin-bottom:22px;">
          ${fs.pastExams.map(ex => `
            <div class="short-card">
              <div class="trap-top">
                <div class="row">
                  <strong style="font-size:1rem;">${ex.year}</strong>
                  <span class="tag ${ex.badge.includes("必重点") ? "tag-danger" : "tag-gold"}">${ex.badge}</span>
                </div>
                <span class="muted">${ex.structure}</span>
              </div>
              <ul class="short-points" style="margin-top:10px;">
                ${ex.items.map(it => `<li><strong>【${it.type}】</strong>${richText(it.content)}</li>`).join("")}
              </ul>
            </div>
          `).join("")}
        </div>
        <div class="section-bar">
          <h3>📚 飞书文档深度补充考点（补齐教材细节，注明来源）</h3>
        </div>
        <div class="shorts-stack">
          ${fs.extraNotes.map(n => `
            <div class="short-card">
              <span class="tag tag-primary">${n.chapter}</span>
              <h3 style="margin-top:6px;">${n.title}</h3>
              <ul class="short-points" style="margin-top:8px;">
                ${n.points.map(p => `<li>${richText(p)}</li>`).join("")}
              </ul>
            </div>
          `).join("")}
        </div>
      `;
    }
  }

  document.querySelectorAll("[data-cram]").forEach(b => b.addEventListener("click", () => {
    const t = b.dataset.cram;
    document.querySelectorAll("[data-cram]").forEach(x => x.classList.toggle("active", x === b));
    ["traps", "numbers", "mnemonics", "intel", "feishu"].forEach(v => {
      document.getElementById(`cram-view-${v}`).classList.toggle("hidden", v !== t);
    });
  }));

  // ===== TAB 4: Quiz Bank (Focus Mode + List Mode + Mock Exam) =====
  let quizOrder = window.QUIZ_BANK.map(q => q.id);
  let qFilter = { type: "all", status: "all", chapter: "全部", query: "" };
  let quizFocusIdx = 0;
  let mockMode = false, mockIds = [], mockAnswers = {}, mockSubmitted = false, mockTimer = null, mockSec = 1800;

  function renderQuizChapterChips() {
    const chs = ["全部", ...new Set(window.QUIZ_BANK.map(q => q.chapter))];
    const box = document.getElementById("quiz-chapter-filters");
    box.innerHTML = chs.map(ch => {
      const cnt = ch === "全部" ? window.QUIZ_BANK.length : window.QUIZ_BANK.filter(q => q.chapter === ch).length;
      return `<button class="chip ${ch === qFilter.chapter ? "active" : ""}" data-qchap="${ch}">${ch} (${cnt})</button>`;
    }).join("");
    box.querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => {
      qFilter.chapter = b.dataset.qchap;
      quizFocusIdx = 0;
      renderQuizChapterChips();
      renderQuiz();
    }));
  }

  function syncQuizFilterUI() {
    document.querySelectorAll("[data-qtype]").forEach(x => x.classList.toggle("active", x.dataset.qtype === qFilter.type));
    document.querySelectorAll("[data-qstatus]").forEach(x => x.classList.toggle("active", x.dataset.qstatus === qFilter.status));
    renderQuizChapterChips();
  }

  document.querySelectorAll("[data-qtype]").forEach(b => b.addEventListener("click", () => {
    qFilter.type = b.dataset.qtype; quizFocusIdx = 0; syncQuizFilterUI(); renderQuiz();
  }));
  document.querySelectorAll("[data-qstatus]").forEach(b => b.addEventListener("click", () => {
    qFilter.status = b.dataset.qstatus; quizFocusIdx = 0; syncQuizFilterUI(); renderQuiz();
  }));
  document.getElementById("quiz-search").addEventListener("input", e => {
    qFilter.query = e.target.value.trim().toLowerCase(); quizFocusIdx = 0; renderQuiz();
  });
  document.getElementById("btn-shuffle").addEventListener("click", () => {
    for (let i = quizOrder.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [quizOrder[i], quizOrder[j]] = [quizOrder[j], quizOrder[i]];
    }
    quizFocusIdx = 0;
    renderQuiz();
  });
  document.getElementById("btn-quiz-mode").addEventListener("click", () => {
    state.quizFocusMode = !state.quizFocusMode;
    saveState();
    renderQuiz();
  });

  function getFilteredQuestions() {
    const qMap = Object.fromEntries(window.QUIZ_BANK.map(q => [q.id, q]));
    if (mockMode) return mockIds.map(id => qMap[id]);
    return quizOrder.map(id => qMap[id]).filter(q => {
      if (qFilter.type !== "all" && q.type !== qFilter.type) return false;
      if (qFilter.chapter !== "全部" && q.chapter !== qFilter.chapter) return false;
      const ans = state.answers[q.id];
      if (qFilter.status === "unanswered" && ans) return false;
      if (qFilter.status === "wrong" && (!ans || ans === q.answer)) return false;
      if (qFilter.status === "starred" && !state.starred[q.id]) return false;
      if (qFilter.query) {
        const hay = (q.stem + " " + (q.options || []).join(" ") + " " + q.explanation).toLowerCase();
        if (!hay.includes(qFilter.query)) return false;
      }
      return true;
    });
  }

  function renderQuestionCard(q, idx, total) {
    const chosen = mockMode ? mockAnswers[q.id] : state.answers[q.id];
    const reveal = mockMode ? mockSubmitted : !!chosen;
    const opts = q.type === "mcq" ? q.options : ["对", "错"];
    const isCorrect = chosen === q.answer;
    const starred = !!state.starred[q.id];

    return `
      <div class="q-card" data-qid="${q.id}">
        <div class="q-meta">
          <div class="row">
            <span class="tag tag-primary">第 ${idx + 1} / ${total} 题</span>
            <span class="tag">${q.chapter}</span>
            <span class="tag tag-gold">${q.type === "mcq" ? "单选" : "判断"} · ${q.source}</span>
          </div>
          <button class="star-btn" data-star="${q.id}" title="收藏本题">${starred ? "⭐" : "☆"}</button>
        </div>
        <p class="q-stem">${q.stem}</p>
        <div class="q-opts">
          ${opts.map(opt => {
            const val = q.type === "mcq" ? opt.trim().charAt(0) : opt;
            let cls = "opt-btn";
            if (reveal) {
              if (val === q.answer) cls += " correct";
              else if (val === chosen) cls += " wrong";
            } else if (val === chosen) {
              cls += " selected";
            }
            return `<button class="${cls}" data-choose="${q.id}" data-val="${val}">${opt}</button>`;
          }).join("")}
        </div>
        ${reveal ? `
          <div class="q-exp ${isCorrect ? "" : "is-wrong"}">
            <strong>${isCorrect ? "✅ 回答正确！" : `❌ 你的选择：${chosen || "未答"} ｜ 正确答案：${q.answer}`}</strong>
            <div style="margin-top:5px;"><strong>🧠 详解：</strong>${richText(q.explanation)}</div>
          </div>
        ` : ""}
      </div>
    `;
  }

  function renderQuiz() {
    document.getElementById("btn-quiz-mode").textContent = state.quizFocusMode ? "📋 切为列表模式" : "🎯 切为单题专注模式";
    document.getElementById("quiz-toolbar").classList.toggle("hidden", mockMode);
    const items = getFilteredQuestions();
    const stage = document.getElementById("quiz-stage");

    if (!items.length) {
      stage.innerHTML = `<div class="card"><p class="muted">当前筛选条件下暂无题目，可以切换筛选条件或点击“全部”。</p></div>`;
      return;
    }

    if (quizFocusIdx >= items.length) quizFocusIdx = items.length - 1;
    if (quizFocusIdx < 0) quizFocusIdx = 0;

    if (state.quizFocusMode) {
      const curQ = items[quizFocusIdx];
      stage.innerHTML = `
        <div class="focus-shell">
          <div>
            ${renderQuestionCard(curQ, quizFocusIdx, items.length)}
            <div class="focus-nav">
              <button class="btn-outline" id="btn-q-prev" ${quizFocusIdx === 0 ? "disabled" : ""}>← 上一题</button>
              <span class="muted">快捷键：A/B/C/D 选答案 · ←/→ 切题</span>
              <button class="btn-primary" id="btn-q-next" ${quizFocusIdx === items.length - 1 ? "disabled" : ""}>下一题 →</button>
            </div>
          </div>
          <aside class="sheet-card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:.85rem;">答题卡</strong>
              <span class="muted" style="font-size:.75rem;">${items.length} 题</span>
            </div>
            <div class="sheet-grid">
              ${items.map((q, i) => {
                const a = mockMode ? mockAnswers[q.id] : state.answers[q.id];
                let cls = "sheet-dot";
                if (i === quizFocusIdx) cls += " cur";
                if (a) {
                  if (mockMode && !mockSubmitted) cls += " picked";
                  else cls += (a === q.answer ? " ok" : " err");
                }
                return `<button class="${cls}" data-jump-idx="${i}">${i + 1}</button>`;
              }).join("")}
            </div>
          </aside>
        </div>
      `;
      document.getElementById("btn-q-prev").addEventListener("click", () => { if (quizFocusIdx > 0) { quizFocusIdx--; renderQuiz(); } });
      document.getElementById("btn-q-next").addEventListener("click", () => { if (quizFocusIdx < items.length - 1) { quizFocusIdx++; renderQuiz(); } });
      stage.querySelectorAll("[data-jump-idx]").forEach(b => b.addEventListener("click", () => {
        quizFocusIdx = Number(b.dataset.jumpIdx); renderQuiz();
      }));
    } else {
      stage.innerHTML = `<div class="quiz-list">${items.map((q, i) => renderQuestionCard(q, i, items.length)).join("")}</div>`;
    }

    stage.querySelectorAll("[data-choose]").forEach(btn => {
      btn.addEventListener("click", () => chooseOption(btn.dataset.choose, btn.dataset.val));
    });
    stage.querySelectorAll("[data-star]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.star;
        state.starred[id] = !state.starred[id];
        saveState();
        renderQuiz();
      });
    });
  }

  function chooseOption(qid, val) {
    if (mockMode) {
      if (mockSubmitted) return;
      mockAnswers[qid] = val;
      updateMockTimerUI();
    } else {
      state.answers[qid] = val;
      saveState();
    }
    renderQuiz();
  }

  // Keyboard shortcuts in Focus Quiz Mode
  document.addEventListener("keydown", e => {
    if (state.activeTab !== "quiz" || !state.quizFocusMode) return;
    if (["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
    const items = getFilteredQuestions();
    if (!items.length) return;
    const curQ = items[quizFocusIdx];
    if (e.key === "ArrowLeft" && quizFocusIdx > 0) { quizFocusIdx--; renderQuiz(); }
    else if (e.key === "ArrowRight" && quizFocusIdx < items.length - 1) { quizFocusIdx++; renderQuiz(); }
    else if (curQ.type === "mcq" && ["a","b","c","d","e"].includes(e.key.toLowerCase())) {
      const letter = e.key.toUpperCase();
      if ((curQ.options || []).some(o => o.trim().startsWith(letter))) chooseOption(curQ.id, letter);
    } else if (curQ.type === "tf" && (e.key === "1" || e.key === "2")) {
      chooseOption(curQ.id, e.key === "1" ? "对" : "错");
    }
  });

  // Mock Exam
  function startMockExam() {
    const mcqs = window.QUIZ_BANK.filter(q => q.type === "mcq").sort(() => Math.random() - 0.5).slice(0, 25);
    const tfs = window.QUIZ_BANK.filter(q => q.type === "tf").sort(() => Math.random() - 0.5).slice(0, 10);
    mockIds = [...mcqs, ...tfs].map(q => q.id);
    mockAnswers = {}; mockSubmitted = false; mockMode = true; mockSec = 1800; quizFocusIdx = 0;
    document.getElementById("mock-banner").classList.remove("hidden");
    document.getElementById("mock-result").classList.add("hidden");
    updateMockTimerUI();
    clearInterval(mockTimer);
    mockTimer = setInterval(() => { mockSec--; updateMockTimerUI(); if (mockSec <= 0) submitMockExam(); }, 1000);
    renderQuiz();
  }
  function updateMockTimerUI() {
    const m = String(Math.floor(Math.max(0, mockSec) / 60)).padStart(2, "0");
    const s = String(Math.max(0, mockSec) % 60).padStart(2, "0");
    document.getElementById("mock-timer").textContent = `${m}:${s}`;
    document.getElementById("mock-progress").textContent = `已答 ${Object.keys(mockAnswers).length}/${mockIds.length}`;
  }
  function submitMockExam() {
    clearInterval(mockTimer);
    mockSubmitted = true;
    let score = 0; const weak = {};
    mockIds.forEach(id => {
      const q = window.QUIZ_BANK.find(x => x.id === id);
      const a = mockAnswers[id];
      if (a) state.answers[id] = a;
      if (a === q.answer) score++; else weak[q.chapter] = (weak[q.chapter] || 0) + 1;
    });
    saveState();
    const weakStr = Object.entries(weak).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}(错${v})`).join("、") || "全对满分！";
    const res = document.getElementById("mock-result");
    res.innerHTML = `<h3>🏁 模考成绩：${score} / ${mockIds.length} 分（正确率 ${Math.round(score / mockIds.length * 100)}%）</h3><p class="muted" style="margin-top:4px;">薄弱章节：<strong>${weakStr}</strong>。错题已自动入错题本，可点击右侧答题卡红点逐题复盘。</p>`;
    res.classList.remove("hidden");
    renderQuiz();
  }
  function exitMockExam() {
    clearInterval(mockTimer);
    mockMode = false; mockSubmitted = false; quizFocusIdx = 0;
    document.getElementById("mock-banner").classList.add("hidden");
    document.getElementById("mock-result").classList.add("hidden");
    renderQuiz();
  }
  document.getElementById("btn-mock-exam").addEventListener("click", startMockExam);
  document.getElementById("btn-submit-mock").addEventListener("click", submitMockExam);
  document.getElementById("btn-exit-mock").addEventListener("click", exitMockExam);

  // ===== TAB 5: Subjective (名解 / 简答 / 病例) =====
  let termChap = "全部", shortChap = "全部", onlyHotTerms = false, allDefsOpen = false;

  function renderTerms() {
    const chs = ["全部", ...new Set(window.SUBJECTIVE_DATA.terms.map(t => t.chapter))];
    const fBox = document.getElementById("terms-chapter-filters");
    fBox.innerHTML = chs.map(ch => `<button class="chip ${ch === termChap ? "active" : ""}" data-termch="${ch}">${ch}</button>`).join("");
    fBox.querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => { termChap = b.dataset.termch; renderTerms(); }));

    const list = window.SUBJECTIVE_DATA.terms.filter(t => (!onlyHotTerms || t.hot) && (termChap === "全部" || t.chapter === termChap));
    const el = document.getElementById("subjective-terms-view");
    el.innerHTML = list.map(t => {
      const done = !!state.termsDone[t.id];
      return `
        <div class="term-card ${done ? "mastered" : ""}">
          <div class="trap-top">
            <div class="row">
              <span class="tag tag-primary">${t.chapter}</span>
              ${t.hot ? `<span class="tag tag-danger">🔥 必考</span>` : ""}
            </div>
            <button class="btn-outline" data-term-done="${t.id}">${done ? "✅ 已背熟" : "标为已背"}</button>
          </div>
          <div class="term-title" data-term-flip="${t.id}">${t.term} <small class="muted" style="white-space:nowrap;">（点击显隐）</small></div>
          <div class="term-def ${allDefsOpen ? "" : "hidden"}" id="def-${t.id}">${richText(t.def)}</div>
        </div>
      `;
    }).join("");
    el.querySelectorAll("[data-term-flip]").forEach(btn => btn.addEventListener("click", () => {
      document.getElementById(`def-${btn.dataset.termFlip}`).classList.toggle("hidden");
    }));
    el.querySelectorAll("[data-term-done]").forEach(btn => btn.addEventListener("click", () => {
      const id = btn.dataset.termDone; state.termsDone[id] = !state.termsDone[id]; saveState(); renderTerms();
    }));
  }

  function renderShorts() {
    const chs = ["全部", ...new Set(window.SUBJECTIVE_DATA.shorts.map(s => s.chapter))];
    const fBox = document.getElementById("shorts-chapter-filters");
    fBox.innerHTML = chs.map(ch => `<button class="chip ${ch === shortChap ? "active" : ""}" data-shortch="${ch}">${ch}</button>`).join("");
    fBox.querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => { shortChap = b.dataset.shortch; renderShorts(); }));

    const list = window.SUBJECTIVE_DATA.shorts.filter(s => shortChap === "全部" || s.chapter === shortChap);
    const el = document.getElementById("subjective-shorts-view");
    el.innerHTML = list.map((s, idx) => `
      <div class="short-card">
        <div class="trap-top">
          <div class="row">
            <span class="tag tag-primary">简答 #${idx + 1}</span>
            <span class="tag">${s.chapter}</span>
            ${s.hot ? `<span class="tag tag-danger">🔥 高频大题</span>` : ""}
          </div>
          <button class="btn-outline" data-short-flip="${s.id}">展开/收起采分点</button>
        </div>
        <h3 style="margin-top:8px;">${s.q}</h3>
        <ul class="short-points hidden" id="short-${s.id}">
          ${s.points.map(p => `<li>${richText(p)}</li>`).join("")}
        </ul>
      </div>
    `).join("");
    el.querySelectorAll("[data-short-flip]").forEach(btn => btn.addEventListener("click", () => {
      document.getElementById(`short-${btn.dataset.shortFlip}`).classList.toggle("hidden");
    }));
  }

  function renderCases() {
    document.getElementById("case-templates").innerHTML = window.SUBJECTIVE_DATA.templates.map(t => `
      <div class="tpl-item"><strong>${t.name}</strong>${t.steps}</div>
    `).join("");
    const el = document.getElementById("cases-list");
    el.innerHTML = window.SUBJECTIVE_DATA.cases.map(c => `
      <article class="case-card">
        <div class="trap-top">
          <div class="row">
            <span class="tag tag-primary">${c.chapter}</span>
            <span class="tag tag-gold">${c.tag}</span>
          </div>
          <button class="btn-primary" data-case-flip="${c.id}">查看老师标准解析</button>
        </div>
        <h3 style="margin-top:8px;">${c.title}</h3>
        <div class="vitals-row">
          ${c.vitals.map(v => {
            const cls = v.includes("↑") ? "vital-pill abn-hi" : v.includes("↓") ? "vital-pill abn-lo" : "vital-pill";
            return `<span class="${cls}">${v}</span>`;
          }).join("")}
        </div>
        <p style="font-size:.9rem;margin:8px 0;">${c.desc}</p>
        <div class="case-q">
          <strong>思考与追问：</strong>
          <ul style="margin:4px 0 0;padding-left:18px;">${c.questions.map(q => `<li>${q}</li>`).join("")}</ul>
        </div>
        <div class="case-sol hidden" id="sol-${c.id}">
          ${c.solution.map(p => `<p>${richText(p)}</p>`).join("")}
        </div>
      </article>
    `).join("");
    el.querySelectorAll("[data-case-flip]").forEach(btn => btn.addEventListener("click", () => {
      const box = document.getElementById(`sol-${btn.dataset.caseFlip}`);
      btn.textContent = box.classList.toggle("hidden") ? "查看老师标准解析" : "收起标准解析";
    }));
  }

  document.querySelectorAll("[data-subtab]").forEach(b => b.addEventListener("click", () => {
    const t = b.dataset.subtab;
    document.querySelectorAll("[data-subtab]").forEach(x => x.classList.toggle("active", x === b));
    ["terms", "shorts", "cases"].forEach(v => {
      document.getElementById(`subj-view-${v}`).classList.toggle("hidden", v !== t);
    });
  }));
  document.getElementById("only-hot-terms").addEventListener("change", e => { onlyHotTerms = e.target.checked; renderTerms(); });
  document.getElementById("btn-toggle-all-defs").addEventListener("click", () => { allDefsOpen = !allDefsOpen; renderTerms(); });

  // ===== TAB 6: ABG Calculator =====
  const PRESETS = {
    copd_mix: { ph: 7.24, paco2: 65, pao2: 45, ab: 38, sb: 36, na: 138, cl: 82, k: 5.2 },
    ckd_met:  { ph: 7.22, paco2: 29, pao2: 92, ab: 17.2, sb: 18.5, na: 138, cl: 102, k: 5.9 },
    pe_resp:  { ph: 7.46, paco2: 28, pao2: 40, ab: 20, sb: 22, na: 140, cl: 106, k: 3.3 },
    vomit_alk:{ ph: 7.53, paco2: 49, pao2: 90, ab: 40, sb: 37, na: 137, cl: 85, k: 2.9 }
  };

  function calcABG() {
    const ph = parseFloat(document.getElementById("in-ph").value);
    const paco2 = parseFloat(document.getElementById("in-paco2").value);
    const pao2 = parseFloat(document.getElementById("in-pao2").value);
    const ab = parseFloat(document.getElementById("in-ab").value);
    const sb = parseFloat(document.getElementById("in-sb").value);
    const na = parseFloat(document.getElementById("in-na").value);
    const cl = parseFloat(document.getElementById("in-cl").value);
    const k = parseFloat(document.getElementById("in-k").value);
    const ag = +(na - cl - ab).toFixed(1);

    const step1 = ph < 7.35 ? `pH = ${ph} (< 7.35) → <span class="hl-red">失代偿性酸中毒</span>`
      : ph > 7.45 ? `pH = ${ph} (> 7.45) → <span class="hl-gold">失代偿性碱中毒</span>`
      : `pH = ${ph} (7.35–7.45) → 正常范围（可能为无紊乱、完全代偿或相互抵消混合型）`;

    let disorders = [], step2 = "";
    if (ph < 7.35) {
      if (paco2 > 46 && ab < 22) { disorders.push("呼吸性酸中毒", "代谢性酸中毒"); step2 = "PaCO₂ 升高且 AB 下降（反向变化）→ <span class='hl-red'>明确为呼酸合并代酸</span>！"; }
      else if (paco2 > 46) { disorders.push("呼吸性酸中毒"); step2 = `PaCO₂ ${paco2} > 46 mmHg 与 pH 偏酸同向 → 原发 <span class="hl-gold">呼吸性酸中毒</span>；${ab > 27 ? "AB/SB 升高提示肾脏慢性代偿。" : "AB 未明显升高提示急性期。"}`; }
      else if (ab < 22) { disorders.push("代谢性酸中毒"); step2 = `AB ${ab} < 22 mmol/L 与 pH 偏酸同向 → 原发 <span class="hl-gold">代谢性酸中毒</span>；${paco2 < 33 ? "PaCO₂ 下降提示肺呼吸加深加快代偿。" : "PaCO₂ 未降警惕合并呼酸。"}`; }
    } else if (ph > 7.45) {
      if (paco2 < 33 && ab > 27) { disorders.push("呼吸性碱中毒", "代谢性碱中毒"); step2 = "PaCO₂ 下降且 AB 升高（反向变化）→ <span class='hl-red'>明确为呼碱合并代碱</span>！"; }
      else if (paco2 < 33) { disorders.push("呼吸性碱中毒"); step2 = `PaCO₂ ${paco2} < 33 mmHg 与 pH 偏碱同向 → 原发 <span class="hl-gold">呼吸性碱中毒</span>。`; }
      else if (ab > 27) { disorders.push("代谢性碱中毒"); step2 = `AB ${ab} > 27 mmol/L 与 pH 偏碱同向 → 原发 <span class="hl-gold">代谢性碱中毒</span>；${paco2 > 46 ? "PaCO₂ 升高提示肺呼吸浅慢代偿。" : ""}`; }
    } else {
      step2 = `PaCO₂ = ${paco2} mmHg，AB = ${ab} mmol/L，请结合临床病史判断代偿或抵消型混合紊乱。`;
    }

    const abSbDiff = ab > sb + 0.5 ? `AB (${ab}) > SB (${sb}) → <span class="hl-gold">提示 CO₂ 潴留</span>（呼酸或代碱代偿）`
      : ab < sb - 0.5 ? `AB (${ab}) < SB (${sb}) → <span class="hl-blue">提示 CO₂ 排出过多</span>（呼碱或代酸代偿）`
      : `AB ≈ SB → 呼吸因素未见明显偏离`;

    let step4 = `计算 <span class="hl-blue">AG = ${na} - (${cl} + ${ab}) = ${ag} mmol/L</span>（正常 12±2）。`;
    if (ag > 16) {
      step4 += ` <span class="hl-red">AG > 16 铁律：必存在高 AG 型代谢性酸中毒！</span>`;
      if (!disorders.includes("代谢性酸中毒")) disorders.push("合并高 AG 型代谢性酸中毒");
    } else {
      step4 += ` AG 正常（≤16），若存在代酸属【高血氯正常 AG 型代酸】。`;
    }

    const rfText = pao2 < 60
      ? (paco2 > 50 ? `<span class="hl-red">Ⅱ型呼吸衰竭</span>（PaO₂ ${pao2} < 60 且 PaCO₂ ${pao2 ? paco2 : ""} > 50）→ <span class="hl-green">低浓度(<30%)低流量持续吸氧</span>${paco2 >= 80 ? "；⚠️ PaCO₂≥80 警惕肺性脑病！" : ""}`
        : `<span class="hl-gold">Ⅰ型呼吸衰竭</span>（PaO₂ ${pao2} < 60，PaCO₂ 未升高）→ <span class="hl-green">可高浓度吸氧</span>`)
      : `PaO₂ = ${pao2} mmHg（≥60），未达呼吸衰竭低氧标准。`;

    const kText = k > 5.5 ? `<span class="hl-red">高钾血症 (${k})</span>：防心跳骤停！ECG 查 T 波高尖；急救 <span class="hl-green">钙剂护心 + 糖和胰岛素</span>`
      : k < 3.5 ? `<span class="hl-gold">低钾血症 (${k})</span>：ECG 查 T 低平/U 波；防反常性酸性尿；<span class="hl-green">见尿补钾四不宜</span>`
      : `血钾 ${k} mmol/L（正常 3.5–5.5）。`;

    document.getElementById("abg-output").innerHTML = `
      <div class="abg-verdict">
        <span class="tag tag-primary" style="margin-bottom:6px;">综合判读结论</span>
        <h3 style="margin:0;color:var(--primary);">${disorders.length ? disorders.join(" + ") : "请结合临床病史判断"}</h3>
      </div>
      <div class="abg-step"><strong>第 1 步（看 pH）：</strong>${step1}</div>
      <div class="abg-step"><strong>第 2 步（看 PaCO₂ 与 HCO₃⁻）：</strong>${step2}</div>
      <div class="abg-step"><strong>第 3 步（比 AB 与 SB）：</strong>${abSbDiff}</div>
      <div class="abg-step"><strong>第 4 步（算 AG）：</strong>${step4}</div>
      <div class="abg-step"><strong>🫁 呼衰评估：</strong>${rfText}</div>
      <div class="abg-step" style="margin-bottom:0;"><strong>⚡ 血钾联动：</strong>${kText}</div>
    `;
  }

  document.querySelectorAll("[data-preset]").forEach(btn => btn.addEventListener("click", () => {
    const p = PRESETS[btn.dataset.preset];
    document.getElementById("in-ph").value = p.ph;
    document.getElementById("in-paco2").value = p.paco2;
    document.getElementById("in-pao2").value = p.pao2;
    document.getElementById("in-ab").value = p.ab;
    document.getElementById("in-sb").value = p.sb;
    document.getElementById("in-na").value = p.na;
    document.getElementById("in-cl").value = p.cl;
    document.getElementById("in-k").value = p.k;
    calcABG();
  }));
  document.getElementById("btn-calc-abg").addEventListener("click", calcABG);

  function renderAll() {
    applyPrefs();
    renderLearn();
    renderCram();
    renderQuizChapterChips();
    renderQuiz();
    renderTerms();
    renderShorts();
    renderCases();
    calcABG();
    updateStats();
  }

  renderAll();
  if (state.activeTab && state.activeTab !== "home") switchTab(state.activeTab);
})();
