/**
 * Clinical Context (v6_app)
 * 3つのコア機能（現場課題を探す / 自社テーマを相談する / 専門職を探す）の画面描画と状態管理
 */

(function () {
  'use strict';

  const state = {
    activeTab: 'issues',          // 'issues' | 'consultations' | 'specialists'
    issueDomainFilter: 'all',     // 'all' | 'workflow' | 'living'
    issueSearch: '',
    activeDrawerIssueId: null,
    specialistFilter: 'all',      // 'all' | '週1の短期プロジェクト参画可'
    sentRequestsCount: 0,

    issues: JSON.parse(JSON.stringify(window.ISSUES_DATA)),
    consultations: JSON.parse(JSON.stringify(window.CONSULTATIONS_DATA)),
    specialists: JSON.parse(JSON.stringify(window.SPECIALISTS_DATA)),

    // 新規相談フォームの状態
    consultDraft: {
      type: '仕様・運用レビュー',
      title: '',
      summary: '',
      targetRoles: new Set(['作業療法士', '病棟看護師'])
    }
  };

  let isComposing = false;

  const ICON_SEARCH = `
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
      <circle cx="11" cy="11" r="7"></circle>
      <line x1="16.65" y1="16.65" x2="21" y2="21"></line>
    </svg>`;

  const ICON_ARROW = `
    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
      <line x1="5" y1="12" x2="19" y2="12"></line>
      <polyline points="12 5 19 12 12 19"></polyline>
    </svg>`;

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getSpecialist(id) {
    return state.specialists.find((s) => s.id === id) || state.specialists[0];
  }

  function getIssue(id) {
    return state.issues.find((i) => i.id === id);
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
    }, 3000);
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
  // 画面1：現場課題を探す（構造化データ閲覧・詳細サイドドロワー）
  // =========================================================================
  function renderIssuesTab() {
    const kw = state.issueSearch.trim().toLowerCase();
    const list = state.issues.filter((iss) => {
      if (state.issueDomainFilter !== 'all' && iss.domain !== state.issueDomainFilter) return false;
      if (!kw) return true;
      const hay = [
        iss.title,
        iss.domainLabel,
        iss.sceneTag,
        iss.roles.join(' '),
        iss.bottleneckSummary,
        iss.constraints.join(' '),
        iss.qualitativeAdjustment.join(' ')
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(kw);
    });

    return `
      <div class="view-header">
        <div>
          <h1 class="view-title">現場課題を探す</h1>
          <p class="view-desc">医療・介護現場の制約条件と、定型スペックでは拾えない個別調整の質的データを構造化して閲覧できます。</p>
        </div>
        <span class="tag tag-neutral">公開データ ${list.length}件</span>
      </div>

      <div class="toolbar">
        <div class="filter-pills" role="group" aria-label="対象領域フィルター">
          ${window.ISSUE_DOMAINS.map(
            (d) => `
            <button type="button" class="filter-pill ${state.issueDomainFilter === d.id ? 'active' : ''}" data-issue-domain="${esc(d.id)}">
              ${esc(d.label)}
            </button>`
          ).join('')}
        </div>

        <div class="search-box">
          ${ICON_SEARCH}
          <input type="text" id="issueSearchInput" value="${esc(state.issueSearch)}" placeholder="キーワード・職種で検索" />
        </div>
      </div>

      <section class="issues-grid">
        ${
          list.length
            ? list
                .map((iss) => {
                  const author = getSpecialist(iss.authorId);
                  const domainClass = iss.domain === 'workflow' ? 'tag-navy' : 'tag-teal';
                  return `
                    <article class="issue-card" data-open-drawer="${esc(iss.id)}">
                      <div class="issue-card-top">
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                          <span class="tag ${domainClass}">${esc(iss.domainLabel)}</span>
                          <span class="tag tag-neutral">${esc(iss.sceneTag)}</span>
                        </div>
                        <span class="issue-date">${esc(iss.updatedAt)}</span>
                      </div>

                      <h2 class="issue-title">${esc(iss.title)}</h2>

                      <div class="issue-roles">
                        <span style="font-size:11.5px;color:#6B7280;font-weight:600;">関わる職種：</span>
                        ${iss.roles.map((r) => `<span class="tag tag-neutral">${esc(r)}</span>`).join('')}
                      </div>

                      <p class="issue-summary">${esc(iss.bottleneckSummary)}</p>

                      <div class="issue-card-footer">
                        <span>構造化担当：${esc(author.name)}（${esc(author.role)}）</span>
                        <span class="text-link">構造化データを見る ${ICON_ARROW}</span>
                      </div>
                    </article>
                  `;
                })
                .join('')
            : '<div class="empty-box">該当する現場課題データが見つかりませんでした。</div>'
        }
      </section>
    `;
  }

  // 課題詳細サイドドロワーを開く
  function openIssueDrawer(issueId) {
    const iss = getIssue(issueId);
    if (!iss) return;
    state.activeDrawerIssueId = iss.id;
    const author = getSpecialist(iss.authorId);
    const domainClass = iss.domain === 'workflow' ? 'tag-navy' : 'tag-teal';

    document.getElementById('drawerMeta').innerHTML = `
      <span class="tag ${domainClass}">${esc(iss.domainLabel)}</span>
      <span class="tag tag-neutral">${esc(iss.sceneTag)}</span>
      ${iss.roles.map((r) => `<span class="tag tag-neutral">${esc(r)}</span>`).join('')}
    `;
    document.getElementById('drawerTitle').textContent = iss.title;

    document.getElementById('drawerBody').innerHTML = `
      <section>
        <span class="drawer-section-label">01 / BASIC CONTEXT</span>
        <h3 class="drawer-section-heading">基本状況（対象・業務または生活の場面）</h3>
        <dl class="context-dl">
          <dt>対象</dt>
          <dd>${esc(iss.basicContext.target)}</dd>
          <dt>場面・流れ</dt>
          <dd>${esc(iss.basicContext.situation)}</dd>
        </dl>
      </section>

      <section>
        <span class="drawer-section-label">02 / CONSTRAINTS</span>
        <h3 class="drawer-section-heading">現場の制約条件（環境・ルール・周囲の負荷）</h3>
        <ul class="structured-list">
          ${iss.constraints.map((c) => `<li>${esc(c)}</li>`).join('')}
        </ul>
      </section>

      <section>
        <span class="drawer-section-label">03 / QUALITATIVE CONTEXT</span>
        <h3 class="drawer-section-heading">個別調整の質的データ（本人の文脈・周囲との折り合い・専門職の工夫）</h3>
        <div class="qualitative-box">
          <ul class="structured-list">
            ${iss.qualitativeAdjustment.map((q) => `<li>${esc(q)}</li>`).join('')}
          </ul>
        </div>
      </section>

      <section>
        <span class="drawer-section-label">CONTRIBUTOR</span>
        <div class="drawer-author-row">
          <div>
            <strong style="color:#1B2A4A;">${esc(author.name)}</strong>
            <span style="color:#0F766E;font-weight:600;margin-left:6px;">${esc(author.role)}</span>
            <div style="font-size:12px;color:#6B7280;margin-top:2px;">${esc(author.affiliation)}</div>
          </div>
          <button type="button" class="text-link" id="btnViewAuthorProfile">プロフィールを見る ${ICON_ARROW}</button>
        </div>
      </section>
    `;

    document.getElementById('drawerFooter').innerHTML = `
      <span style="font-size:12px;color:#6B7280;">投稿者：${esc(author.name)}（${esc(author.role)}）</span>
      <button type="button" class="btn btn-teal" id="btnAskIssueAuthor">
        この課題の投稿者（専門職）に詳細を聞く
      </button>
    `;

    document.getElementById('btnViewAuthorProfile').addEventListener('click', () => {
      closeIssueDrawer();
      state.activeTab = 'specialists';
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    document.getElementById('btnAskIssueAuthor').addEventListener('click', () => {
      openRequestModal(author.id, `課題「${iss.title}」についての詳細確認`);
    });

    const backdrop = document.getElementById('issueDrawerBackdrop');
    backdrop.classList.remove('hidden');
    backdrop.setAttribute('aria-hidden', 'false');
  }

  function closeIssueDrawer() {
    state.activeDrawerIssueId = null;
    const backdrop = document.getElementById('issueDrawerBackdrop');
    backdrop.classList.add('hidden');
    backdrop.setAttribute('aria-hidden', 'true');
  }

  // =========================================================================
  // 画面2：自社テーマを相談する（新規相談フォーム ＋ 構造化フィードバック一覧）
  // =========================================================================
  function renderConsultationsTab() {
    const d = state.consultDraft;

    return `
      <div class="view-header">
        <div>
          <h1 class="view-title">自社テーマを相談する</h1>
          <p class="view-desc">技術シーズ・試作品・導入予定の運用フローを登録し、現場専門職から構造化フィードバックを集められます。</p>
        </div>
      </div>

      <!-- 上部：新規相談を作成フォーム -->
      <section class="consult-composer">
        <div class="composer-head">
          <h2 class="composer-title">新規相談を作成</h2>
          <span style="font-size:12px;color:#6B7280;">対象職種を指定して公開すると、該当領域の専門職から構造化コメントが届きます</span>
        </div>

        <form id="consultForm">
          <div class="composer-grid">
            <div class="form-group" style="margin-bottom:0;">
              <label>相談タイプ</label>
              <div class="type-switch">
                <button type="button" class="type-btn ${d.type === '用途探索' ? 'active' : ''}" data-consult-type="用途探索">
                  用途探索
                </button>
                <button type="button" class="type-btn ${d.type === '仕様・運用レビュー' ? 'active' : ''}" data-consult-type="仕様・運用レビュー">
                  仕様・運用レビュー
                </button>
              </div>
            </div>

            <div class="form-group" style="margin-bottom:0;">
              <label for="consultTitle">テーマタイトル <span class="req">*</span></label>
              <input type="text" id="consultTitle" required value="${esc(d.title)}" placeholder="例：在宅向け服薬・体調記録端末の高齢者家族への運用レビュー" />
            </div>
          </div>

          <div class="form-group">
            <label>対象職種の指定（複数選択可）</label>
            <div class="role-chip-group">
              ${window.CONSULT_ROLES.map((r) => {
                const active = d.targetRoles.has(r);
                return `<button type="button" class="role-chip ${active ? 'active' : ''}" data-toggle-crole="${esc(r)}">${esc(r)}</button>`;
              }).join('')}
            </div>
          </div>

          <div class="form-group">
            <label for="consultSummary">相談内容（技術概要・想定運用フロー・確認したい仮説） <span class="req">*</span></label>
            <textarea id="consultSummary" rows="3" required placeholder="対象患者・利用者の想定、導入時の運用手順、現場で懸念しているポイントなどを入力してください。">${esc(d.summary)}</textarea>
          </div>

          <div style="display:flex;justify-content:flex-end;">
            <button type="submit" class="btn btn-primary">相談テーマを登録する</button>
          </div>
        </form>
      </section>

      <!-- 下部：登録済みテーマに対する現場専門職からの構造化フィードバック一覧 -->
      <div style="display:flex;align-items:baseline;justify-content:space-between;margin-bottom:14px;">
        <h2 style="font-size:16px;font-weight:700;color:#1B2A4A;">登録済みテーマと現場フィードバック（${state.consultations.length}件）</h2>
      </div>

      <section class="consult-list">
        ${state.consultations
          .map(
            (con) => `
          <article class="consult-card">
            <div class="consult-card-head">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span class="tag ${con.type === '用途探索' ? 'tag-teal' : 'tag-navy'}">${esc(con.type)}</span>
                  ${con.targetRoles.map((r) => `<span class="tag tag-neutral">${esc(r)}</span>`).join('')}
                </div>
                <span class="issue-date">登録日 ${esc(con.createdAt)}</span>
              </div>
              <h3 class="consult-card-title">${esc(con.title)}</h3>
              <p class="consult-card-summary">${esc(con.summary)}</p>
            </div>

            <div class="feedback-block">
              <div class="feedback-block-label">
                現場専門職からの構造化フィードバック（${con.feedbacks.length}件）
              </div>
              ${
                con.feedbacks.length
                  ? `
                <div class="feedback-grid">
                  ${con.feedbacks
                    .map((fb) => {
                      const sp = getSpecialist(fb.specialistId);
                      return `
                        <div class="feedback-item">
                          <div class="feedback-item-top">
                            <div style="display:flex;gap:6px;flex-wrap:wrap;">
                              <span class="tag tag-teal">${esc(fb.role)}</span>
                              <span class="tag tag-neutral">${esc(fb.area)}</span>
                            </div>
                            <span style="font-size:11px;color:#6B7280;">観点：${esc(fb.perspective)}</span>
                          </div>
                          <h4 class="feedback-headline">${esc(fb.headline)}</h4>
                          <p class="feedback-body">${esc(fb.body)}</p>
                          <div class="feedback-footer">
                            <span>${esc(sp.name)}（${esc(sp.years)}）</span>
                            <button type="button" class="text-link" style="font-size:12px;"
                                    data-req-specialist="${esc(sp.id)}"
                                    data-req-context="「${esc(con.title)}」のフィードバック詳細確認">
                              この専門職へ質問する ${ICON_ARROW}
                            </button>
                          </div>
                        </div>`;
                    })
                    .join('')}
                </div>`
                  : '<p style="font-size:13px;color:#6B7280;">対象職種の専門職へ配信されました。構造化フィードバックの到着をお待ちください。</p>'
              }
            </div>
          </article>`
          )
          .join('')}
      </section>
    `;
  }

  // =========================================================================
  // 画面3：専門職を探す（言語化実績ベースのマッチング）
  // =========================================================================
  function renderSpecialistsTab() {
    const list = state.specialists.filter((sp) => {
      if (state.specialistFilter === 'all') return true;
      return sp.engagements.includes(state.specialistFilter);
    });

    return `
      <div class="view-header">
        <div>
          <h1 class="view-title">専門職を探す</h1>
          <p class="view-desc">現場課題の言語化・構造化実績をもとに、対象領域に精通した医療専門職へ直接相談・参画をリクエストできます。</p>
        </div>
        <span class="tag tag-neutral">登録専門職 ${list.length}名</span>
      </div>

      <div class="toolbar">
        <div class="filter-pills" role="group" aria-label="関わり方フィルター">
          <button type="button" class="filter-pill ${state.specialistFilter === 'all' ? 'active' : ''}" data-sp-filter="all">
            すべて表示
          </button>
          <button type="button" class="filter-pill ${state.specialistFilter === '週1の短期プロジェクト参画可' ? 'active' : ''}" data-sp-filter="週1の短期プロジェクト参画可">
            週1の短期プロジェクト参画可
          </button>
        </div>
      </div>

      <section class="specialists-grid">
        ${list
          .map((sp) => {
            const authoredIssues = sp.issueIds.map((id) => getIssue(id)).filter(Boolean);
            return `
              <article class="specialist-card">
                <div class="sp-header">
                  <div>
                    <div class="sp-name-row">
                      <h2 class="sp-name">${esc(sp.name)}</h2>
                      <span class="sp-role">${esc(sp.role)}</span>
                      <span class="tag tag-neutral">${esc(sp.years)}</span>
                    </div>
                    <p class="sp-aff">${esc(sp.affiliation)}</p>
                  </div>
                </div>

                <div style="display:flex;flex-wrap:wrap;gap:6px;">
                  ${sp.areas.map((a) => `<span class="tag tag-navy">${esc(a)}</span>`).join('')}
                </div>

                <p class="sp-bio">${esc(sp.bio)}</p>

                <!-- 過去の言語化実績（課題ドロワーへ直リンク） -->
                <div class="sp-records">
                  <div class="sp-records-label">過去の言語化実績（構造化レポート ${authoredIssues.length}件 ／ レビュー ${sp.feedbackCount}件）</div>
                  <div class="sp-record-links">
                    ${authoredIssues
                      .map(
                        (iss) => `
                      <button type="button" class="text-link" data-jump-issue="${esc(iss.id)}">
                        ${esc(iss.title)} ${ICON_ARROW}
                      </button>`
                      )
                      .join('')}
                  </div>
                </div>

                <!-- 対応可能な関わり方タグ -->
                <div class="sp-engagements">
                  ${sp.engagements.map((eng) => `<span class="tag tag-teal">${esc(eng)}</span>`).join('')}
                </div>

                <div class="sp-footer">
                  <span style="font-size:12px;color:#6B7280;">領域：${esc(sp.areas.join(' / '))}</span>
                  <button type="button" class="btn btn-primary btn-sm"
                          data-req-specialist="${esc(sp.id)}"
                          data-req-context="${esc(sp.role)}（${esc(sp.areas.join('・'))}）への相談・参画リクエスト">
                    相談・参画をリクエスト
                  </button>
                </div>
              </article>
            `;
          })
          .join('')}
      </section>
    `;
  }

  // =========================================================================
  // リクエスト送信モーダル
  // =========================================================================
  function openRequestModal(specialistId, contextTitle) {
    const sp = getSpecialist(specialistId);
    if (!sp) return;

    document.getElementById('reqTargetSpecialistId').value = sp.id;
    document.getElementById('reqContextTitle').value = contextTitle;
    document.getElementById('requestModalKicker').textContent = `${sp.role} ／ ${sp.affiliation}`;
    document.getElementById('requestModalTitle').textContent = `${sp.name} さんへ相談・参画をリクエスト`;
    document.getElementById('requestModalSub').textContent = contextTitle;

    const selectEl = document.getElementById('reqEngagementType');
    const canProject = sp.engagements.includes('週1の短期プロジェクト参画可');
    selectEl.innerHTML = `
      <option value="スポットヒアリング（オンライン60分）">スポットヒアリング（オンライン60分）</option>
      <option value="仕様・運用レビュー（オンライン60分）">仕様・運用レビュー（オンライン60分）</option>
      ${canProject ? '<option value="週1の短期プロジェクト参画（1〜2ヶ月）">週1の短期プロジェクト参画（1〜2ヶ月）</option>' : ''}
    `;

    document.getElementById('reqMessage').value = '';
    openModal('requestModal');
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
    document.getElementById('sentCountBadge').textContent = `送信済 ${state.sentRequestsCount}`;
  }

  function render() {
    updateHeader();
    const main = document.getElementById('appMain');
    if (state.activeTab === 'issues') {
      main.innerHTML = renderIssuesTab();
    } else if (state.activeTab === 'consultations') {
      main.innerHTML = renderConsultationsTab();
    } else {
      main.innerHTML = renderSpecialistsTab();
    }
    bindEvents();
  }

  function bindEvents() {
    const main = document.getElementById('appMain');

    // 画面1：対象領域フィルター
    main.querySelectorAll('[data-issue-domain]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.issueDomainFilter = btn.getAttribute('data-issue-domain');
        render();
      });
    });

    // 画面1：キーワード検索（日本語IME対応）
    const searchEl = document.getElementById('issueSearchInput');
    if (searchEl) {
      searchEl.addEventListener('compositionstart', () => {
        isComposing = true;
      });
      searchEl.addEventListener('compositionend', (e) => {
        isComposing = false;
        state.issueSearch = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const next = document.getElementById('issueSearchInput');
        if (next) {
          next.focus();
          next.setSelectionRange(pos, pos);
        }
      });
      searchEl.addEventListener('input', (e) => {
        state.issueSearch = e.target.value;
        if (isComposing) return;
        const pos = e.target.selectionStart;
        render();
        const next = document.getElementById('issueSearchInput');
        if (next) {
          next.focus();
          next.setSelectionRange(pos, pos);
        }
      });
    }

    // 画面1：課題カードクリック → サイドドロワー
    main.querySelectorAll('[data-open-drawer]').forEach((el) => {
      el.addEventListener('click', () => {
        openIssueDrawer(el.getAttribute('data-open-drawer'));
      });
    });

    // 画面2：相談タイプ切替
    main.querySelectorAll('[data-consult-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncConsultDraft();
        state.consultDraft.type = btn.getAttribute('data-consult-type');
        render();
      });
    });

    // 画面2：対象職種トグル
    main.querySelectorAll('[data-toggle-crole]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncConsultDraft();
        const r = btn.getAttribute('data-toggle-crole');
        if (state.consultDraft.targetRoles.has(r)) {
          if (state.consultDraft.targetRoles.size > 1) state.consultDraft.targetRoles.delete(r);
        } else {
          state.consultDraft.targetRoles.add(r);
        }
        render();
      });
    });

    // 画面2：新規相談登録
    const consultForm = document.getElementById('consultForm');
    if (consultForm) {
      consultForm.addEventListener('submit', (e) => {
        e.preventDefault();
        syncConsultDraft();
        const title = state.consultDraft.title.trim();
        const summary = state.consultDraft.summary.trim();
        if (!title || !summary) return;

        state.consultations.unshift({
          id: 'con-' + Date.now(),
          type: state.consultDraft.type,
          title,
          targetRoles: Array.from(state.consultDraft.targetRoles),
          createdAt: '2026.12.31',
          summary,
          feedbacks: []
        });

        state.consultDraft = {
          type: '仕様・運用レビュー',
          title: '',
          summary: '',
          targetRoles: new Set(['作業療法士', '病棟看護師'])
        };
        render();
        showToast('新規相談テーマを登録し、対象職種へ配信しました。');
      });
    }

    // 画面3：関わり方フィルター
    main.querySelectorAll('[data-sp-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.specialistFilter = btn.getAttribute('data-sp-filter');
        render();
      });
    });

    // 画面3：言語化実績リンク → 課題一覧へ移動＆ドロワー表示
    main.querySelectorAll('[data-jump-issue]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const issueId = btn.getAttribute('data-jump-issue');
        state.activeTab = 'issues';
        state.issueDomainFilter = 'all';
        render();
        openIssueDrawer(issueId);
      });
    });

    // 共通：専門職へのリクエストボタン
    main.querySelectorAll('[data-req-specialist]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openRequestModal(
          btn.getAttribute('data-req-specialist'),
          btn.getAttribute('data-req-context') || '専門職への相談リクエスト'
        );
      });
    });
  }

  function syncConsultDraft() {
    const t = document.getElementById('consultTitle');
    const s = document.getElementById('consultSummary');
    if (t) state.consultDraft.title = t.value;
    if (s) state.consultDraft.summary = s.value;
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
        closeModal('requestModal');
      }
    });

    document.getElementById('requestForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const sp = getSpecialist(document.getElementById('reqTargetSpecialistId').value);
      state.sentRequestsCount += 1;
      closeModal('requestModal');
      updateHeader();
      showToast(`${sp.name} さん（${sp.role}）へリクエストを送信しました。`);
    });

    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
