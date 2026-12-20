(() => {
  const STORE_KEY = "uestc_pathophys_review_v1";
  const defaultState = {
    answers: {},       // qid -> chosen option ("A" | "对" ...)
    starred: {},       // qid -> true
    trapsDone: {},     // tid -> true
    termsDone: {},     // nid -> true
    activeTab: "audio"
  };

  let state = loadState();
  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      return raw ? { ...defaultState, ...JSON.parse(raw) } : { ...defaultState };
    } catch { return { ...defaultState }; }
  }
  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {}
    updateGlobalStats();
  }

  // ===== Global Stats & Tabs =====
  function updateGlobalStats() {
    const total = window.QUIZ_BANK.length;
    let done = 0, correct = 0, wrong = 0;
    window.QUIZ_BANK.forEach(q => {
      const ans = state.answers[q.id];
      if (ans) {
        done++;
        if (ans === q.answer) correct++;
        else wrong++;
      }
    });
    const acc = done ? Math.round((correct / done) * 100) + "%" : "--";
    document.getElementById("stat-done").textContent = `真题 ${done}/${total}`;
    document.getElementById("stat-acc").textContent = `正确率 ${acc}`;
    document.getElementById("stat-wrong").textContent = `错题 ${wrong}`;
    const termsMastered = Object.keys(state.termsDone).filter(k => state.termsDone[k]).length;
    document.getElementById("stat-terms").textContent = `名解 ${termsMastered}/${window.SUBJECTIVE_DATA.terms.length}`;
  }

  document.querySelectorAll(".tab").forEach(btn => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      state.activeTab = target;
      saveState();
      document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b.dataset.tab === target));
      document.querySelectorAll(".panel").forEach(p => p.classList.toggle("active", p.id === `panel-${target}`));
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  document.getElementById("btn-reset").addEventListener("click", () => {
    if (confirm("确定清空所有刷题记录、错题本和背诵进度吗？")) {
      state = { ...defaultState };
      saveState();
      renderAudio();
      renderQuizList();
      renderTerms();
    }
  });

  // ===== TAB 1: Audio Highlights =====
  let activeTrapChapter = "全部";
  function renderAudio() {
    const fmt = document.getElementById("audio-exam-format");
    fmt.innerHTML = window.AUDIO_INTEL.examFormat.highlights.map(h => `
      <div class="hero-card">
        <span class="badge badge-amber">🔥 ${h.tag}</span>
        <p>${h.text}</p>
      </div>
    `).join("");

    const skip = document.getElementById("audio-skip-list");
    skip.innerHTML = window.AUDIO_INTEL.skipList.map(s => `
      <div class="skip-card">
        <span class="badge">${s.chapter}</span>
        <div class="skip-title">✂️ ${s.item}</div>
        <p>${s.detail}</p>
      </div>
    `).join("");

    const chapters = ["全部", ...new Set(window.AUDIO_INTEL.traps.map(t => t.chapter))];
    const fRow = document.getElementById("trap-filter-row");
    fRow.innerHTML = chapters.map(ch => `
      <button class="chip ${ch === activeTrapChapter ? "active" : ""}" data-tchap="${ch}">${ch}</button>
    `).join("");
    fRow.querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => {
      activeTrapChapter = b.dataset.tchap;
      renderAudio();
    }));

    const trapsEl = document.getElementById("audio-traps");
    const list = window.AUDIO_INTEL.traps.filter(t => activeTrapChapter === "全部" || t.chapter === activeTrapChapter);
    trapsEl.innerHTML = list.map(t => {
      const done = !!state.trapsDone[t.id];
      return `
        <div class="trap-card ${done ? "mastered" : ""}">
          <div class="trap-top">
            <div class="row">
              <span class="badge">${t.chapter}</span>
              <span class="badge ${t.level === "极高危" ? "badge-danger" : "badge-amber"}">${t.level}</span>
            </div>
            <button class="btn-outline" data-trap-toggle="${t.id}">${done ? "✅ 已避坑" : "标记已掌握"}</button>
          </div>
          <div class="trap-title">${t.title}</div>
          <div class="trap-wrong"><strong>❌ 常见误区：</strong>${t.wrong}</div>
          <div class="trap-right"><strong>✅ 老师纠偏：</strong>${t.right}</div>
        </div>
      `;
    }).join("");

    trapsEl.querySelectorAll("[data-trap-toggle]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.trapToggle;
        state.trapsDone[id] = !state.trapsDone[id];
        saveState();
        renderAudio();
      });
    });
  }

  document.getElementById("toggle-skip").addEventListener("click", () => {
    document.getElementById("audio-skip-list").classList.toggle("hidden");
  });

  // ===== TAB 2: Quiz Bank & Mock Exam =====
  let quizOrder = window.QUIZ_BANK.map(q => q.id);
  let qFilter = { type: "all", status: "all", chapter: "全部", query: "" };
  let mockMode = false;
  let mockIds = [];
  let mockAnswers = {};
  let mockSubmitted = false;
  let mockTimerHandle = null;
  let mockSecondsLeft = 1800;

  function renderChapterChips() {
    const chs = ["全部", ...new Set(window.QUIZ_BANK.map(q => q.chapter))];
    const box = document.getElementById("quiz-chapter-filters");
    box.innerHTML = chs.map(ch => {
      const cnt = ch === "全部" ? window.QUIZ_BANK.length : window.QUIZ_BANK.filter(q => q.chapter === ch).length;
      return `<button class="chip ${ch === qFilter.chapter ? "active" : ""}" data-qchap="${ch}">${ch} (${cnt})</button>`;
    }).join("");
    box.querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => {
      qFilter.chapter = b.dataset.qchap;
      renderChapterChips();
      renderQuizList();
    }));
  }

  document.querySelectorAll("[data-qtype]").forEach(b => b.addEventListener("click", () => {
    qFilter.type = b.dataset.qtype;
    document.querySelectorAll("[data-qtype]").forEach(x => x.classList.toggle("active", x === b));
    renderQuizList();
  }));
  document.querySelectorAll("[data-qstatus]").forEach(b => b.addEventListener("click", () => {
    qFilter.status = b.dataset.qstatus;
    document.querySelectorAll("[data-qstatus]").forEach(x => x.classList.toggle("active", x === b));
    renderQuizList();
  }));
  document.getElementById("quiz-search").addEventListener("input", e => {
    qFilter.query = e.target.value.trim().toLowerCase();
    renderQuizList();
  });
  document.getElementById("btn-shuffle").addEventListener("click", () => {
    for (let i = quizOrder.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [quizOrder[i], quizOrder[j]] = [quizOrder[j], quizOrder[i]];
    }
    renderQuizList();
  });

  function startMockExam() {
    const mcqs = window.QUIZ_BANK.filter(q => q.type === "mcq").sort(() => Math.random() - 0.5).slice(0, 25);
    const tfs = window.QUIZ_BANK.filter(q => q.type === "tf").sort(() => Math.random() - 0.5).slice(0, 10);
    mockIds = [...mcqs, ...tfs].map(q => q.id);
    mockAnswers = {};
    mockSubmitted = false;
    mockMode = true;
    mockSecondsLeft = 1800;
    document.getElementById("mock-banner").classList.remove("hidden");
    document.getElementById("mock-result").classList.add("hidden");
    updateMockTimerUI();
    clearInterval(mockTimerHandle);
    mockTimerHandle = setInterval(() => {
      mockSecondsLeft--;
      updateMockTimerUI();
      if (mockSecondsLeft <= 0) submitMockExam();
    }, 1000);
    renderQuizList();
  }

  function updateMockTimerUI() {
    const m = String(Math.floor(Math.max(0, mockSecondsLeft) / 60)).padStart(2, "0");
    const s = String(Math.max(0, mockSecondsLeft) % 60).padStart(2, "0");
    document.getElementById("mock-timer").textContent = `${m}:${s}`;
    document.getElementById("mock-progress").textContent = `已答 ${Object.keys(mockAnswers).length}/${mockIds.length}`;
  }

  function submitMockExam() {
    clearInterval(mockTimerHandle);
    mockSubmitted = true;
    let score = 0;
    const wrongByChap = {};
    mockIds.forEach(id => {
      const q = window.QUIZ_BANK.find(x => x.id === id);
      const ans = mockAnswers[id];
      if (ans) state.answers[id] = ans;
      if (ans === q.answer) score++;
      else wrongByChap[q.chapter] = (wrongByChap[q.chapter] || 0) + 1;
    });
    saveState();
    const resEl = document.getElementById("mock-result");
    const weakStr = Object.entries(wrongByChap).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}(错${v}题)`).join("、") || "全对太强了！";
    resEl.innerHTML = `
      <h3>🏁 模考交卷成绩：${score} / ${mockIds.length} 分（正确率 ${Math.round(score / mockIds.length * 100)}%）</h3>
      <p class="muted" style="margin:4px 0 0;">薄弱章节分布：<strong>${weakStr}</strong>。所有错题已自动同步进你的错题本，向下滚动可逐题查看解析。</p>
    `;
    resEl.classList.remove("hidden");
    renderQuizList();
  }

  function exitMockExam() {
    clearInterval(mockTimerHandle);
    mockMode = false;
    mockSubmitted = false;
    document.getElementById("mock-banner").classList.add("hidden");
    document.getElementById("mock-result").classList.add("hidden");
    renderQuizList();
  }

  document.getElementById("btn-mock-exam").addEventListener("click", startMockExam);
  document.getElementById("btn-submit-mock").addEventListener("click", submitMockExam);
  document.getElementById("btn-exit-mock").addEventListener("click", exitMockExam);

  function renderQuizList() {
    const qMap = Object.fromEntries(window.QUIZ_BANK.map(q => [q.id, q]));
    let items;
    if (mockMode) {
      items = mockIds.map(id => qMap[id]);
    } else {
      items = quizOrder.map(id => qMap[id]).filter(q => {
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

    const listEl = document.getElementById("quiz-list");
    if (!items.length) {
      listEl.innerHTML = `<div class="card"><p class="muted" style="margin:0;">当前筛选条件下暂无题目（太棒了，或者试试切换筛选条件）。</p></div>`;
      return;
    }

    listEl.innerHTML = items.map((q, idx) => {
      const chosen = mockMode ? mockAnswers[q.id] : state.answers[q.id];
      const reveal = mockMode ? mockSubmitted : !!chosen;
      const opts = q.type === "mcq" ? q.options : ["对", "错"];
      const isCorrect = chosen === q.answer;
      const starred = !!state.starred[q.id];

      return `
        <div class="q-card" data-qid="${q.id}">
          <div class="q-meta">
            <div class="row">
              <span class="badge">#${idx + 1}</span>
              <span class="badge">${q.chapter}</span>
              <span class="badge badge-amber">${q.type === "mcq" ? "单选" : "判断"} · ${q.source}</span>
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
              <div style="margin-top:4px;">${q.explanation}</div>
            </div>
          ` : ""}
        </div>
      `;
    }).join("");

    listEl.querySelectorAll("[data-choose]").forEach(btn => {
      btn.addEventListener("click", () => {
        const qid = btn.dataset.choose;
        const val = btn.dataset.val;
        if (mockMode) {
          if (mockSubmitted) return;
          mockAnswers[qid] = val;
          updateMockTimerUI();
        } else {
          state.answers[qid] = val;
          saveState();
        }
        renderQuizList();
      });
    });

    listEl.querySelectorAll("[data-star]").forEach(btn => {
      btn.addEventListener("click", () => {
        const qid = btn.dataset.star;
        state.starred[qid] = !state.starred[qid];
        saveState();
        renderQuizList();
      });
    });
  }

  // ===== TAB 3: Chapters & Blur Mode =====
  let activePart = "all";
  function formatKeywords(str) {
    return str.replace(/\{\{([^}]+)\}\}/g, '<span class="kw" tabindex="0">$1</span>');
  }
  function renderChapters() {
    const list = window.CHAPTERS_DATA.filter(c => activePart === "all" || c.part.startsWith(activePart));
    const el = document.getElementById("chapters-list");
    el.innerHTML = list.map(c => `
      <article class="ch-card">
        <div class="ch-head">
          <div>
            <span class="badge">${c.part} · ${c.hours}</span>
            <h2 style="margin-top:6px;">${c.title}</h2>
          </div>
          <div class="row">${c.hot.map(h => `<span class="badge badge-amber">${h}</span>`).join("")}</div>
        </div>
        <div class="ch-summary">${formatKeywords(c.summary)}</div>
        <div class="table-wrap">
          <table>
            <thead><tr>${c.table.headers.map(h => `<th>${h}</th>`).join("")}</tr></thead>
            <tbody>
              ${c.table.rows.map(r => `<tr>${r.map(cell => `<td>${formatKeywords(cell)}</td>`).join("")}</tr>`).join("")}
            </tbody>
          </table>
        </div>
        <ul class="ch-bullets">
          ${c.bullets.map(b => `<li>${formatKeywords(b)}</li>`).join("")}
        </ul>
      </article>
    `).join("");

    el.querySelectorAll(".kw").forEach(span => {
      span.addEventListener("click", () => span.classList.toggle("revealed"));
    });
  }

  document.querySelectorAll("[data-part]").forEach(b => b.addEventListener("click", () => {
    activePart = b.dataset.part;
    document.querySelectorAll("[data-part]").forEach(x => x.classList.toggle("active", x === b));
    renderChapters();
  }));
  document.getElementById("blur-mode-toggle").addEventListener("change", e => {
    document.body.classList.toggle("blur-mode", e.target.checked);
    document.querySelectorAll(".kw.revealed").forEach(x => x.classList.remove("revealed"));
  });

  // ===== TAB 4: Terms & Short Answers =====
  let allDefsOpen = false;
  let onlyHotTerms = false;

  function renderTerms() {
    const list = window.SUBJECTIVE_DATA.terms.filter(t => !onlyHotTerms || t.hot);
    const el = document.getElementById("subjective-terms-view");
    el.innerHTML = list.map(t => {
      const done = !!state.termsDone[t.id];
      return `
        <div class="term-card ${done ? "mastered" : ""}">
          <div class="trap-top">
            <div class="row">
              <span class="badge">${t.chapter}</span>
              ${t.hot ? `<span class="badge badge-danger">🔥 必考</span>` : ""}
            </div>
            <button class="btn-outline" data-term-done="${t.id}">${done ? "✅ 已背熟" : "标为已背"}</button>
          </div>
          <div class="term-title" data-term-flip="${t.id}">${t.term} <small class="muted" style="white-space:nowrap;">（点击显隐）</small></div>
          <div class="term-def ${allDefsOpen ? "" : "hidden"}" id="def-${t.id}">${t.def}</div>
        </div>
      `;
    }).join("");

    el.querySelectorAll("[data-term-flip]").forEach(btn => {
      btn.addEventListener("click", () => {
        document.getElementById(`def-${btn.dataset.termFlip}`).classList.toggle("hidden");
      });
    });
    el.querySelectorAll("[data-term-done]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.termDone;
        state.termsDone[id] = !state.termsDone[id];
        saveState();
        renderTerms();
      });
    });
  }

  function renderShorts() {
    const el = document.getElementById("subjective-shorts-view");
    el.innerHTML = window.SUBJECTIVE_DATA.shorts.map((s, idx) => `
      <div class="short-card">
        <div class="trap-top">
          <div class="row">
            <span class="badge">简答 #${idx + 1}</span>
            <span class="badge">${s.chapter}</span>
            ${s.hot ? `<span class="badge badge-danger">🔥 高频大题</span>` : ""}
          </div>
          <button class="btn-outline" data-short-flip="${s.id}">展开/收起采分点</button>
        </div>
        <h3 style="margin-top:8px;">${s.q}</h3>
        <ul class="short-points hidden" id="short-${s.id}">
          ${s.points.map(p => `<li>${p}</li>`).join("")}
        </ul>
      </div>
    `).join("");

    el.querySelectorAll("[data-short-flip]").forEach(btn => {
      btn.addEventListener("click", () => {
        document.getElementById(`short-${btn.dataset.shortFlip}`).classList.toggle("hidden");
      });
    });
  }

  document.querySelectorAll("[data-subtab]").forEach(b => b.addEventListener("click", () => {
    const t = b.dataset.subtab;
    document.querySelectorAll("[data-subtab]").forEach(x => x.classList.toggle("active", x === b));
    document.getElementById("subjective-terms-view").classList.toggle("hidden", t !== "terms");
    document.getElementById("subjective-shorts-view").classList.toggle("hidden", t !== "shorts");
    document.getElementById("terms-extra-controls").classList.toggle("hidden", t !== "terms");
  }));
  document.getElementById("only-hot-terms").addEventListener("change", e => {
    onlyHotTerms = e.target.checked;
    renderTerms();
  });
  document.getElementById("btn-toggle-all-defs").addEventListener("click", () => {
    allDefsOpen = !allDefsOpen;
    renderTerms();
  });

  // ===== TAB 5: Cases =====
  function renderCases() {
    document.getElementById("case-templates").innerHTML = window.SUBJECTIVE_DATA.templates.map(t => `
      <div class="tpl-item"><strong>${t.name}</strong>${t.steps}</div>
    `).join("");

    const el = document.getElementById("cases-list");
    el.innerHTML = window.SUBJECTIVE_DATA.cases.map(c => `
      <article class="case-card">
        <div class="trap-top">
          <div class="row">
            <span class="badge">${c.chapter}</span>
            <span class="badge badge-amber">${c.tag}</span>
          </div>
          <button class="btn-primary" data-case-flip="${c.id}">查看老师标准解析</button>
        </div>
        <h3 style="margin-top:8px;">${c.title}</h3>
        <div class="vitals-row">${c.vitals.map(v => `<span class="vital-pill">${v}</span>`).join("")}</div>
        <p style="font-size:.9rem;margin:8px 0;">${c.desc}</p>
        <div class="case-q">
          <strong>思考与追问：</strong>
          <ul style="margin:4px 0 0;padding-left:18px;">${c.questions.map(q => `<li>${q}</li>`).join("")}</ul>
        </div>
        <div class="case-sol hidden" id="sol-${c.id}">
          ${c.solution.map(p => `<p>${p}</p>`).join("")}
        </div>
      </article>
    `).join("");

    el.querySelectorAll("[data-case-flip]").forEach(btn => {
      btn.addEventListener("click", () => {
        const box = document.getElementById(`sol-${btn.dataset.caseFlip}`);
        const isHidden = box.classList.toggle("hidden");
        btn.textContent = isHidden ? "查看老师标准解析" : "收起标准解析";
      });
    });
  }

  // ===== TAB 6: ABG 4-Step Calculator =====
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
    let step1 = ph < 7.35 ? `pH = ${ph} (< 7.35) → <strong>失代偿性酸中毒</strong>`
      : ph > 7.45 ? `pH = ${ph} (> 7.45) → <strong>失代偿性碱中毒</strong>`
      : `pH = ${ph} (7.35–7.45) → 正常范围（可能是无紊乱、完全代偿或相互抵消的混合型！）`;

    let disorders = [];
    let step2 = "";
    if (ph < 7.35) {
      if (paco2 > 46 && ab < 22) { disorders.push("呼吸性酸中毒", "代谢性酸中毒"); step2 = "PaCO₂ 升高且 AB 下降（反向变化）→ 明确为【呼酸合并代酸】！"; }
      else if (paco2 > 46) { disorders.push("呼吸性酸中毒"); step2 = `PaCO₂ ${paco2} > 46 mmHg 与 pH 偏酸同向 → 原发为【呼吸性酸中毒】；${ab > 27 ? "AB/SB 升高提示肾脏慢性代偿。" : "AB 未明显升高提示急性期。"}`; }
      else if (ab < 22) { disorders.push("代谢性酸中毒"); step2 = `AB ${ab} < 22 mmol/L 与 pH 偏酸同向 → 原发为【代谢性酸中毒】；${paco2 < 33 ? "PaCO₂ 下降提示肺呼吸加深加快代偿。" : "PaCO₂ 未降需警惕合并呼酸。"}`; }
    } else if (ph > 7.45) {
      if (paco2 < 33 && ab > 27) { disorders.push("呼吸性碱中毒", "代谢性碱中毒"); step2 = "PaCO₂ 下降且 AB 升高（反向变化）→ 明确为【呼碱合并代碱】！"; }
      else if (paco2 < 33) { disorders.push("呼吸性碱中毒"); step2 = `PaCO₂ ${paco2} < 33 mmHg 与 pH 偏碱同向 → 原发为【呼吸性碱中毒】；${ab < 22 ? "AB 下降提示肾脏代偿。" : ""}`; }
      else if (ab > 27) { disorders.push("代谢性碱中毒"); step2 = `AB ${ab} > 27 mmol/L 与 pH 偏碱同向 → 原发为【代谢性碱中毒】；${paco2 > 46 ? "PaCO₂ 升高提示肺呼吸浅慢代偿。" : ""}`; }
    } else {
      step2 = `PaCO₂ = ${paco2} mmHg，AB = ${ab} mmol/L，需结合临床病史判断代偿或抵消型混合紊乱。`;
    }

    const abSbDiff = ab > sb + 0.5 ? `AB (${ab}) > SB (${sb}) → 提示存在 <strong>CO₂ 潴留</strong>（呼酸或代碱呼吸代偿）`
      : ab < sb - 0.5 ? `AB (${ab}) < SB (${sb}) → 提示 <strong>CO₂ 排出过多</strong>（呼碱或代酸呼吸代偿）`
      : `AB ≈ SB → 呼吸因素未见明显偏离`;

    let step4 = `计算 <strong>AG = Na⁺ - (Cl⁻ + HCO₃⁻) = ${na} - (${cl} + ${ab}) = ${ag} mmol/L</strong>（正常 12±2）。`;
    if (ag > 16) {
      step4 += ` <span class="badge badge-danger">AG > 16</span> → <strong>铁律：必然存在高 AG 型代谢性酸中毒</strong>（乳酸/酮体/肾衰固定酸堆积）！`;
      if (!disorders.includes("代谢性酸中毒")) disorders.push("合并高 AG 型代谢性酸中毒");
    } else {
      step4 += ` AG 在正常范围（≤16），若存在代酸则属【高血氯正常 AG 型代酸】（如腹泻、RTA、高钾）。`;
    }

    let rfText = pao2 < 60
      ? (paco2 > 50 ? `<strong>Ⅱ型呼吸衰竭</strong>（PaO₂ ${pao2} < 60 且 PaCO₂ ${paco2} > 50）→ 须低浓度(<30%)低流量持续吸氧！${paco2 >= 80 ? " ⚠️ PaCO₂≥80 警惕 CO₂ 麻醉/肺性脑病！" : ""}`
        : `<strong>Ⅰ型呼吸衰竭</strong>（PaO₂ ${pao2} < 60，PaCO₂ 未升高）→ 可高浓度吸氧。`)
      : `PaO₂ = ${pao2} mmHg（≥60），未达呼吸衰竭低氧标准。`;

    let kText = k > 5.5 ? `血钾 ${k} > 5.5 → <strong>高钾血症</strong>（防心跳骤停！ECG 查 T 波高尖；抢救：钙剂护心 + 糖和胰岛素）`
      : k < 3.5 ? `血钾 ${k} < 3.5 → <strong>低钾血症</strong>（ECG 查 T 波低平/U 波；防反常性酸性尿；见尿补钾四不宜）`
      : `血钾 ${k} mmol/L（正常 3.5–5.5）。`;

    document.getElementById("abg-output").innerHTML = `
      <div class="abg-verdict">
        <span class="badge" style="display:inline-block;margin-bottom:6px;">综合判读结论</span>
        <h3 style="margin:0;color:var(--primary);">${disorders.length ? disorders.join(" + ") : "请结合临床病史判断"}</h3>
      </div>
      <div class="abg-step"><strong>第 1 步（看 pH）：</strong>${step1}</div>
      <div class="abg-step"><strong>第 2 步（看 PaCO₂ 与 HCO₃⁻ 定原发/混合）：</strong>${step2}</div>
      <div class="abg-step"><strong>第 3 步（比 AB 与 SB）：</strong>${abSbDiff}</div>
      <div class="abg-step"><strong>第 4 步（算 AG）：</strong>${step4}</div>
      <div class="abg-step"><strong>🫁 呼衰评估：</strong>${rfText}</div>
      <div class="abg-step" style="margin-bottom:0;"><strong>⚡ 血钾联动：</strong>${kText}</div>
    `;
  }

  document.querySelectorAll("[data-preset]").forEach(btn => {
    btn.addEventListener("click", () => {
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
    });
  });
  document.getElementById("btn-calc-abg").addEventListener("click", calcABG);

  // ===== Init =====
  renderAudio();
  renderChapterChips();
  renderQuizList();
  renderChapters();
  renderTerms();
  renderShorts();
  renderCases();
  calcABG();
  updateGlobalStats();

  if (state.activeTab && state.activeTab !== "audio") {
    const tBtn = document.querySelector(`.tab[data-tab="${state.activeTab}"]`);
    if (tBtn) tBtn.click();
  }
})();
