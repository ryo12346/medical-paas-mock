/**
 * Clinical Context OS (v6_app)
 * 画面1：現場課題マップ（OS全体盤面 ＋ 課題カード ＋ 3層構造サイドドロワー）
 * 画面2：自社テーマを検証する（左リスト ＋ 3段階ステータスバー ＋ 構造化レポート）
 */

(function () {
  'use strict';

  const state = {
    activeTab: 'map',           // 'map' | 'verify'
    filterDomain: 'all',        // 'all' | 'b2b' | 'b2c'
    filterCategory: 'all',      // 'all' | 'selfcare' | 'mobility' | 'family' | 'work' | 'hospital_ops'
    activeIssueId: null,
    activeThemeId: 'vt-01',

    issues: JSON.parse(JSON.stringify(window.OS_ISSUES)),
    themes: JSON.parse(JSON.stringify(window.VERIFICATION_THEMES))
  };

  const ICON_ARROW = `
    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
      <line x1="5" y1="12" x2="19" y2="12"></line>
      <polyline points="12 5 19 12 12 19"></polyline>
    </svg>`;

  const ICON_PLUS = `
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
      <line x1="12" y1="5" x2="12" y2="19"></line>
      <line x1="5" y1="12" x2="19" y2="12"></line>
    </svg>`;

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getDomainObj(id) {
    return window.OS_DOMAINS.find((d) => d.id === id) || window.OS_DOMAINS[0];
  }

  function getCategoryObj(id) {
    return window.OS_CATEGORIES.find((c) => c.id === id) || window.OS_CATEGORIES[0];
  }

  function showToast(msg) {
    const c = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    c.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  // =========================================================================
  // 画面1：現場課題マップ（OS全体マップ ＋ 課題カード一覧）
  // =========================================================================
  function renderMapTab() {
    const filtered = state.issues.filter((iss) => {
      if (state.filterDomain !== 'all' && iss.domain !== state.filterDomain) return false;
      if (state.filterCategory !== 'all' && iss.category !== state.filterCategory) return false;
      return true;
    });

    const hasActiveFilter = state.filterDomain !== 'all' || state.filterCategory !== 'all';

    // OS全体マップ（2軸 × 5カテゴリー）HTML生成
    const colHeadersHtml = window.OS_CATEGORIES.map((cat) => {
      const cnt = state.issues.filter((i) => i.category === cat.id).length;
      const active = state.filterDomain === 'all' && state.filterCategory === cat.id;
      return `
        <button type="button" class="os-col-head ${active ? 'active' : ''}" data-map-col="${esc(cat.id)}">
          <span class="os-col-name">${esc(cat.name)}</span>
          <span class="os-col-count">蓄積 ${cnt}件</span>
        </button>`;
    }).join('');

    const rowsHtml = window.OS_DOMAINS.map((dom) => {
      const rowActive = state.filterDomain === dom.id && state.filterCategory === 'all';
      const rowHead = `
        <button type="button" class="os-row-head ${rowActive ? 'active' : ''}" data-map-row="${esc(dom.id)}">
          <span class="os-row-kicker">${dom.id === 'b2b' ? 'BtoB' : 'BtoC・保険外'}</span>
          <span class="os-row-title">${esc(dom.fullLabel)}</span>
        </button>`;

      const cells = window.OS_CATEGORIES.map((cat) => {
        const cellItems = state.issues.filter((i) => i.domain === dom.id && i.category === cat.id);
        const cnt = cellItems.length;
        const active = state.filterDomain === dom.id && state.filterCategory === cat.id;
        const sampleText = cnt > 0 ? cellItems[0].roles.slice(0, 2).join('・') : '未蓄積領域';

        return `
          <button type="button"
                  class="os-cell domain-${esc(dom.id)} ${cnt > 0 ? 'has-data' : 'is-empty'} ${active ? 'active' : ''}"
                  data-map-cell="${esc(dom.id)}|${esc(cat.id)}">
            <div class="os-cell-top">
              <span class="os-cell-badge">${cnt}件</span>
              ${cnt > 0 ? `<span style="font-size:10.5px;color:#6B7280;">構造化済</span>` : ''}
            </div>
            <div class="os-cell-label">${esc(sampleText)}</div>
          </button>`;
      }).join('');

      return rowHead + cells;
    }).join('');

    return `
      <div class="view-header">
        <div>
          <h1 class="view-title">現場課題マップ</h1>
          <p class="view-desc">OTの生活・活動分類体系（OS）上に蓄積された医療・生活現場の構造化データを閲覧できます。</p>
        </div>
        <span class="tag tag-neutral">構造化知見 ${state.issues.length}件</span>
      </div>

      <!-- ① OS全体マップ（ブロック盤面） -->
      <section class="os-map-section" aria-label="OS全体マップ">
        <div class="os-map-header">
          <div>
            <h2 class="os-map-title">OS全体マップ（対象領域 × 5分類カテゴリー）</h2>
            <p class="os-map-sub">各ブロックをクリックすると、下の課題一覧がその座標で絞り込まれます。</p>
          </div>
          ${
            hasActiveFilter
              ? '<button type="button" class="btn btn-secondary btn-sm" id="btnResetMapFilter">絞り込みを解除（全件表示）</button>'
              : ''
          }
        </div>

        <div class="os-matrix-scroll">
          <div class="os-matrix">
            <div class="os-corner">対象領域 ／ OS分類</div>
            ${colHeadersHtml}
            ${rowsHtml}
          </div>
        </div>
      </section>

      <!-- ② フィルター＆課題カード一覧 -->
      <div class="filter-bar">
        <div class="filter-group" role="group" aria-label="対象領域フィルター">
          <button type="button" class="filter-pill ${state.filterDomain === 'all' ? 'active' : ''}" data-filter-domain="all">すべて</button>
          <button type="button" class="filter-pill ${state.filterDomain === 'b2b' ? 'active' : ''}" data-filter-domain="b2b">業務課題 BtoB</button>
          <button type="button" class="filter-pill ${state.filterDomain === 'b2c' ? 'active' : ''}" data-filter-domain="b2c">生活課題 BtoC・保険外</button>
        </div>

        <div class="filter-group">
          <label for="catSelect" style="font-size:12px;color:#6B7280;font-weight:600;">OS分類：</label>
          <select id="catSelect" class="filter-select">
            <option value="all" ${state.filterCategory === 'all' ? 'selected' : ''}>すべてのカテゴリー</option>
            ${window.OS_CATEGORIES.map(
              (c) => `<option value="${esc(c.id)}" ${state.filterCategory === c.id ? 'selected' : ''}>${esc(c.name)}</option>`
            ).join('')}
          </select>
          <span style="font-size:12.5px;color:#6B7280;margin-left:6px;">表示 <strong style="color:#1B2A4A;">${filtered.length}件</strong></span>
        </div>
      </div>

      <section class="issues-grid">
        ${
          filtered.length
            ? filtered
                .map((iss) => {
                  const dom = getDomainObj(iss.domain);
                  const cat = getCategoryObj(iss.category);
                  return `
                    <article class="issue-card" data-open-drawer="${esc(iss.id)}">
                      <div class="issue-card-tags">
                        <span class="tag ${iss.domain === 'b2b' ? 'tag-navy' : 'tag-teal'}">${esc(dom.label)}</span>
                        <span class="tag tag-neutral">${esc(cat.name)}</span>
                      </div>

                      <h3 class="issue-title">${esc(iss.title)}</h3>

                      <div class="issue-roles">
                        <span>関わる職種：</span>
                        ${iss.roles.map((r) => `<span class="tag tag-neutral">${esc(r)}</span>`).join('')}
                      </div>

                      <p class="issue-summary">${esc(iss.bottleneckSummary)}</p>

                      <div class="issue-card-footer">
                        <span>更新 ${esc(iss.updatedAt)}</span>
                        <span class="text-link">3層構造データを見る ${ICON_ARROW}</span>
                      </div>
                    </article>`;
                })
                .join('')
            : '<div class="empty-box">このOS座標には現在公開中の構造化課題がありません。別のブロックを選ぶか、新規テーマ検証から調査を依頼できます。</div>'
        }
      </section>
    `;
  }

  // ③ 構造化データ詳細サイドドロワー
  function openIssueDrawer(issueId) {
    const iss = state.issues.find((i) => i.id === issueId);
    if (!iss) return;
    state.activeIssueId = iss.id;
    const dom = getDomainObj(iss.domain);
    const cat = getCategoryObj(iss.category);

    document.getElementById('drawerCoord').innerHTML = `
      <span style="font-size:11px;font-weight:700;color:#6B7280;">OS分類座標：</span>
      <span class="tag ${iss.domain === 'b2b' ? 'tag-navy' : 'tag-teal'}">${esc(dom.label)}</span>
      <span class="coord-sep">×</span>
      <span class="tag tag-neutral">${esc(cat.name)}</span>
    `;
    document.getElementById('drawerTitle').textContent = iss.title;
    document.getElementById('drawerRoles').innerHTML = `
      <span style="font-size:11.5px;color:#6B7280;font-weight:600;">関わる職種：</span>
      ${iss.roles.map((r) => `<span class="tag tag-neutral">${esc(r)}</span>`).join('')}
    `;

    document.getElementById('drawerBody').innerHTML = `
      <section class="layer-card">
        <span class="layer-kicker">LAYER 01</span>
        <h3 class="layer-title">標準仕様と個別の文脈のズレ</h3>
        <p class="layer-sub">診断名・寸法・マニュアルでは測れない本人の価値観、プライド、疲労の波、リテラシー差</p>
        <ul class="layer-list">
          ${iss.layers.contextGap.map((t) => `<li>${esc(t)}</li>`).join('')}
        </ul>
      </section>

      <section class="layer-card">
        <span class="layer-kicker">LAYER 02</span>
        <h3 class="layer-title">周囲の制約（エコシステム）</h3>
        <p class="layer-sub">介助する家族の体力、他職種の業務動線、院内ルール、職場環境</p>
        <ul class="layer-list">
          ${iss.layers.ecosystemConstraints.map((t) => `<li>${esc(t)}</li>`).join('')}
        </ul>
      </section>

      <section class="layer-card layer-compromise">
        <span class="layer-kicker">LAYER 03</span>
        <h3 class="layer-title">専門職の折り合いロジック</h3>
        <p class="layer-sub">理想解が通らない現場で、何を優先し何を捨てて現実解を作ったか</p>
        <ul class="layer-list">
          ${iss.layers.compromiseLogic.map((t) => `<li>${esc(t)}</li>`).join('')}
        </ul>
      </section>
    `;

    document.getElementById('drawerFooter').innerHTML = `
      <button type="button" class="btn btn-teal" id="btnOpenDeepDive">
        この領域の深掘りヒアリング／WSを依頼する
      </button>
    `;

    document.getElementById('btnOpenDeepDive').addEventListener('click', () => {
      document.getElementById('deepDiveIssueId').value = iss.id;
      document.getElementById('deepDiveKicker').textContent = `${dom.label} × ${cat.name}`;
      document.getElementById('deepDiveSub').textContent = `対象課題：${iss.title}`;
      document.getElementById('deepDiveMemo').value = '';
      openModal('deepDiveModal');
    });

    const backdrop = document.getElementById('issueDrawerBackdrop');
    backdrop.classList.remove('hidden');
    backdrop.setAttribute('aria-hidden', 'false');
  }

  function closeIssueDrawer() {
    state.activeIssueId = null;
    const backdrop = document.getElementById('issueDrawerBackdrop');
    backdrop.classList.add('hidden');
    backdrop.setAttribute('aria-hidden', 'true');
  }

  // =========================================================================
  // 画面2：自社テーマを検証する（フロー→ストック接続：第三者翻訳リクエスト）
  // =========================================================================
  function renderVerifyTab() {
    const activeTheme = state.themes.find((t) => t.id === state.activeThemeId) || state.themes[0];
    const dom = getDomainObj(activeTheme.domain);
    const cat = getCategoryObj(activeTheme.category);

    const steps = [
      { num: 1, label: '1. 受付・論点翻訳' },
      { num: 2, label: '2. 現場専門職ヒアリング' },
      { num: 3, label: '3. 構造化レポート完了' }
    ];

    function stepStatusLabel(stepNum) {
      if (stepNum < activeTheme.statusStep || (activeTheme.statusStep === 3 && stepNum === 3)) {
        return '完了';
      }
      if (stepNum === activeTheme.statusStep) return '進行中';
      return '予定';
    }

    function stepClass(stepNum) {
      if (stepNum < activeTheme.statusStep || (activeTheme.statusStep === 3 && stepNum === 3)) {
        return 'is-done';
      }
      if (stepNum === activeTheme.statusStep) return 'is-current';
      return '';
    }

    function navStatusText(step) {
      if (step === 3) return '構造化レポート完了';
      if (step === 2) return '専門職ヒアリング中';
      return '受付・論点翻訳中';
    }

    return `
      <div class="view-header">
        <div>
          <h1 class="view-title">自社テーマを検証する</h1>
          <p class="view-desc">技術シーズや開発中の仕様・運用案を事務局・専門職が論点翻訳し、構造化フィードバックとして還元します。</p>
        </div>
        <button type="button" class="btn btn-primary" id="btnOpenNewTheme">
          ${ICON_PLUS} 新規テーマを相談する
        </button>
      </div>

      <div class="verify-layout">
        <!-- 左カラム：進行中の検証テーマ一覧 -->
        <aside class="theme-sidebar" aria-label="進行中の検証テーマ一覧">
          <div class="theme-list-label">進行中の検証テーマ（${state.themes.length}件）</div>
          ${state.themes
            .map((th) => {
              const tDom = getDomainObj(th.domain);
              const isAct = th.id === activeTheme.id;
              return `
                <button type="button" class="theme-nav-card ${isAct ? 'active' : ''}" data-select-theme="${esc(th.id)}">
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <span class="tag ${th.domain === 'b2b' ? 'tag-navy' : 'tag-teal'}">${esc(th.originType)}</span>
                    <span class="tag tag-neutral">${esc(tDom.label)}</span>
                  </div>
                  <div class="theme-nav-title">${esc(th.title)}</div>
                  <div class="theme-nav-meta">
                    <span>${esc(navStatusText(th.statusStep))}</span>
                    <span>${esc(th.createdAt)}</span>
                  </div>
                </button>`;
            })
            .join('')}
        </aside>

        <!-- 右カラム：テーマ詳細＆構造化レポート -->
        <section class="theme-detail-panel">
          <div class="theme-detail-head">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span class="tag ${activeTheme.domain === 'b2b' ? 'tag-navy' : 'tag-teal'}">${esc(activeTheme.originType)}</span>
              <span class="tag tag-neutral">${esc(activeTheme.themeType)}</span>
              <span class="tag tag-neutral">${esc(dom.label)} × ${esc(cat.shortName)}</span>
            </div>
            <h2 class="theme-detail-title">${esc(activeTheme.title)}</h2>
            <p class="theme-detail-summary">${esc(activeTheme.summary)}</p>
          </div>

          <!-- 3段階 進行ステータスバー -->
          <div>
            <div class="report-heading">第三者翻訳・検証プロセス</div>
            <div class="status-stepper">
              ${steps
                .map(
                  (st) => `
                <div class="step-node ${stepClass(st.num)}">
                  <span class="step-node-state">${stepStatusLabel(st.num)}</span>
                  <div class="step-node-label">${esc(st.label)}</div>
                </div>`
                )
                .join('')}
            </div>
          </div>

          <!-- 事務局による論点翻訳メモ -->
          <div class="translation-box">
            ${esc(activeTheme.translationNote)}
          </div>

          <!-- 構造化フィードバックカード一覧 -->
          <div>
            <div class="report-heading">
              構造化フィードバック（${activeTheme.feedbacks.length}件）
            </div>
            ${
              activeTheme.feedbacks.length
                ? `
              <div class="vfb-list">
                ${activeTheme.feedbacks
                  .map(
                    (fb) => `
                  <article class="vfb-card">
                    <div class="vfb-card-head">
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        <span class="tag tag-navy">${esc(fb.role)}</span>
                        <span class="tag tag-neutral">${esc(fb.area)}</span>
                      </div>
                      <span style="font-size:11.5px;color:#6B7280;">構造化レポート</span>
                    </div>
                    <div class="vfb-grid">
                      <div class="vfb-col">
                        <div class="vfb-col-label">現場動線・制約とのズレ</div>
                        <p class="vfb-col-text">${esc(fb.mismatch)}</p>
                      </div>
                      <div class="vfb-col">
                        <div class="vfb-col-label">定着しない条件</div>
                        <p class="vfb-col-text">${esc(fb.failureCondition)}</p>
                      </div>
                      <div class="vfb-col">
                        <div class="vfb-col-label">仕様変更・代替案のヒント</div>
                        <p class="vfb-col-text">${esc(fb.specHint)}</p>
                      </div>
                    </div>
                  </article>`
                  )
                  .join('')}
              </div>`
                : '<div class="empty-box">現在、事務局にて現場専門職向けの論点翻訳を行っています。ヒアリング完了後、構造化フィードバックがここへ反映されます。</div>'
            }
          </div>
        </section>
      </div>
    `;
  }

  // =========================================================================
  // 全体レンダリング＆イベント接続
  // =========================================================================
  function updateHeader() {
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      const active = btn.getAttribute('data-tab') === state.activeTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  function render() {
    updateHeader();
    const main = document.getElementById('appMain');
    main.innerHTML = state.activeTab === 'map' ? renderMapTab() : renderVerifyTab();
    bindEvents();
  }

  function bindEvents() {
    const main = document.getElementById('appMain');

    // OSマップ：セルクリックで「対象領域 × カテゴリー」絞り込み（再クリックで解除）
    main.querySelectorAll('[data-map-cell]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [dom, cat] = btn.getAttribute('data-map-cell').split('|');
        if (state.filterDomain === dom && state.filterCategory === cat) {
          state.filterDomain = 'all';
          state.filterCategory = 'all';
        } else {
          state.filterDomain = dom;
          state.filterCategory = cat;
        }
        render();
      });
    });

    // OSマップ：列ヘッダークリック（カテゴリー絞り込み）
    main.querySelectorAll('[data-map-col]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.getAttribute('data-map-col');
        if (state.filterDomain === 'all' && state.filterCategory === cat) {
          state.filterCategory = 'all';
        } else {
          state.filterDomain = 'all';
          state.filterCategory = cat;
        }
        render();
      });
    });

    // OSマップ：行ヘッダークリック（対象領域絞り込み）
    main.querySelectorAll('[data-map-row]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dom = btn.getAttribute('data-map-row');
        if (state.filterDomain === dom && state.filterCategory === 'all') {
          state.filterDomain = 'all';
        } else {
          state.filterDomain = dom;
          state.filterCategory = 'all';
        }
        render();
      });
    });

    const btnReset = document.getElementById('btnResetMapFilter');
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        state.filterDomain = 'all';
        state.filterCategory = 'all';
        render();
      });
    }

    // フィルターバー：対象領域
    main.querySelectorAll('[data-filter-domain]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filterDomain = btn.getAttribute('data-filter-domain');
        render();
      });
    });

    // フィルターバー：OS分類セレクト
    const catSel = document.getElementById('catSelect');
    if (catSel) {
      catSel.addEventListener('change', (e) => {
        state.filterCategory = e.target.value;
        render();
      });
    }

    // 課題カードクリック → サイドドロワー
    main.querySelectorAll('[data-open-drawer]').forEach((card) => {
      card.addEventListener('click', () => {
        openIssueDrawer(card.getAttribute('data-open-drawer'));
      });
    });

    // 画面2：テーマ選択
    main.querySelectorAll('[data-select-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeThemeId = btn.getAttribute('data-select-theme');
        render();
      });
    });

    // 画面2：+ 新規テーマを相談する
    const btnNewTheme = document.getElementById('btnOpenNewTheme');
    if (btnNewTheme) {
      btnNewTheme.addEventListener('click', () => {
        openModal('newThemeModal');
      });
    }
  }

  function init() {
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.getAttribute('data-tab');
        closeIssueDrawer();
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    document.getElementById('btnCloseDrawer').addEventListener('click', closeIssueDrawer);
    document.getElementById('issueDrawerBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'issueDrawerBackdrop') closeIssueDrawer();
    });

    document.addEventListener('click', (e) => {
      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) closeModal(closeBtn.getAttribute('data-close-modal'));
      if (e.target.classList.contains('modal-backdrop')) {
        e.target.classList.add('hidden');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeIssueDrawer();
        closeModal('deepDiveModal');
        closeModal('newThemeModal');
      }
    });

    // 深掘りヒアリング／WS 依頼フォーム送信
    document.getElementById('deepDiveForm').addEventListener('submit', (e) => {
      e.preventDefault();
      closeModal('deepDiveModal');
      showToast('深掘りヒアリング／WSの依頼を受け付けました。事務局にて論点整理を行います。');
    });

    // 新規テーマ相談フォーム送信
    document.getElementById('newThemeForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const themeType = document.getElementById('ntType').value;
      const domain = document.getElementById('ntDomain').value;
      const category = document.getElementById('ntCategory').value;
      const title = document.getElementById('ntTitle').value.trim();
      const summary = document.getElementById('ntContent').value.trim();
      if (!title || !summary) return;

      const newId = 'vt-' + Date.now();
      state.themes.unshift({
        id: newId,
        originType: themeType === '生活現場の解像度確認' ? 'ニーズ起点' : 'シーズ起点',
        themeType,
        domain,
        category,
        title,
        createdAt: '2026.12.31',
        statusStep: 1,
        summary,
        translationNote:
          '【事務局による論点翻訳（受付済）】登録いただいた仕様・仮説をもとに、現場専門職への質問項目およびOS分類上の確認論点を構造化しています。',
        feedbacks: []
      });

      state.activeThemeId = newId;
      document.getElementById('newThemeForm').reset();
      closeModal('newThemeModal');
      render();
      showToast('新規検証テーマを登録しました（ステータス：1. 受付・論点翻訳）。');
    });

    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
