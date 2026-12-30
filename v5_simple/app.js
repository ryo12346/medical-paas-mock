/**
 * 医療×企業 共創基盤（仮）アプリケーションロジック
 * 企業ヒアリング用：課題一覧（検索＋場面フィルター）→ 課題詳細・現場制約・PoC伴走たたき台 → 医療現場受信箱連動
 */

(function () {
  'use strict';

  const state = {
    persona: 'company',     // 初期表示は「企業の方」
    companyView: 'list',    // 'list' | 'detail'
    searchQuery: '',
    selectedScene: 'all',
    activeNeedId: 'need-1',
    needs: JSON.parse(JSON.stringify(window.INITIAL_NEEDS)),
    offers: JSON.parse(JSON.stringify(window.INITIAL_OFFERS)),
    draft: {
      scene: 'house',
      title: '',
      voice: ''
    }
  };

  let isComposing = false;

  // 極細ライン（stroke-width: 1.5）の最小限SVGアイコン
  const ICON_SEARCH = `
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
      <circle cx="11" cy="11" r="7"></circle>
      <line x1="16.65" y1="16.65" x2="21" y2="21"></line>
    </svg>`;

  const ICON_BACK = `
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
      <line x1="19" y1="12" x2="5" y2="12"></line>
      <polyline points="12 19 5 12 12 5"></polyline>
    </svg>`;

  const ICON_ARROW = `
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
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

  function getSceneName(sceneId) {
    const sc = window.LIFE_SCENES.find((s) => s.id === sceneId);
    return sc ? sc.name : 'その他';
  }

  function isNonMedical(category) {
    return category === '非医療機器で検証可';
  }

  function showToast(message) {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    container.appendChild(el);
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
  // 企業の方：課題一覧画面
  // =========================================================================
  function renderCompanyList() {
    const kw = state.searchQuery.trim().toLowerCase();
    const filtered = state.needs.filter((need) => {
      if (state.selectedScene !== 'all' && need.scene !== state.selectedScene) return false;
      if (!kw) return true;
      const hay = [
        need.title,
        need.hospitalProfile,
        need.fieldBurden,
        need.hospitalBenefit,
        need.voice,
        need.regulatoryCategory,
        getSceneName(need.scene)
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(kw);
    });

    return `
      <section class="page-intro">
        <p class="page-kicker">企業の方向け ／ 現場課題一覧</p>
        <h1 class="page-title">リハビリ・医療現場の業務課題とPoC検証テーマ</h1>
        <p class="page-lead">
          病院の現場スタッフから寄せられた具体的な業務課題・制約条件と、後続の実証実験（PoC）の進め方を整理しています。
        </p>
      </section>

      <!-- 検索ボックス1本 ＋ 場面フィルターのみ -->
      <section class="filter-panel" aria-label="課題の検索と絞り込み">
        <div class="search-input-wrap">
          ${ICON_SEARCH}
          <input
            type="text"
            id="companySearchInput"
            value="${esc(state.searchQuery)}"
            placeholder="キーワードで検索（例：家屋調査、残業、歩行、FIM、嚥下、非医療機器など）"
          />
        </div>

        <div class="scene-filter-row" role="group" aria-label="場面フィルター">
          <button
            type="button"
            class="scene-filter-btn ${state.selectedScene === 'all' ? 'active' : ''}"
            data-filter-scene="all"
          >
            すべて
          </button>
          ${window.LIFE_SCENES.map(
            (sc) => `
            <button
              type="button"
              class="scene-filter-btn ${state.selectedScene === sc.id ? 'active' : ''}"
              data-filter-scene="${esc(sc.id)}"
            >
              ${esc(sc.name)}
            </button>`
          ).join('')}
        </div>
      </section>

      <div class="list-meta-bar">
        <span>該当課題：<strong>${filtered.length}件</strong>（全${state.needs.length}件）</span>
        <span>各カードから現場の制約条件とPoC伴走設計を確認できます</span>
      </div>

      <!-- 5要素に厳選した課題カード一覧 -->
      <section class="needs-list">
        ${
          filtered.length
            ? filtered
                .map((need) => {
                  const regClass = isNonMedical(need.regulatoryCategory) ? 'label-reg-ok' : 'label-reg-irb';
                  return `
                    <article class="need-card" data-open-need="${esc(need.id)}">
                      <div class="need-card-labels">
                        <span class="label-pill label-scene">${esc(getSceneName(need.scene))}</span>
                        <span class="label-pill ${regClass}">${esc(need.regulatoryCategory)}</span>
                      </div>

                      <h2 class="need-card-title">${esc(need.title)}</h2>
                      <p class="need-card-org">${esc(need.hospitalProfile)}</p>

                      <div class="need-card-points">
                        <div class="point-line">
                          <span class="point-term">現場の負荷</span>
                          <span class="point-desc">${esc(need.fieldBurden)}</span>
                        </div>
                        <div class="point-line">
                          <span class="point-term">導入メリット</span>
                          <span class="point-desc">${esc(need.hospitalBenefit)}</span>
                        </div>
                      </div>

                      <div class="need-card-footer">
                        <button type="button" class="text-link" data-open-need="${esc(need.id)}">
                          詳細・PoC設計を見る ${ICON_ARROW}
                        </button>
                      </div>
                    </article>
                  `;
                })
                .join('')
            : '<div class="empty-state">条件に一致する課題が見つかりませんでした。検索条件を変更してお試しください。</div>'
        }
      </section>
    `;
  }

  // =========================================================================
  // 企業の方：課題詳細画面（ヒアリングのコア画面）
  // =========================================================================
  function renderCompanyDetail() {
    const need = state.needs.find((n) => n.id === state.activeNeedId) || state.needs[0];
    const regClass = isNonMedical(need.regulatoryCategory) ? 'label-reg-ok' : 'label-reg-irb';
    const poc = need.pocPlan;

    return `
      <div class="detail-nav-top">
        <button type="button" class="text-link" id="btnBackToList">
          ${ICON_BACK} 課題一覧へ戻る
        </button>
      </div>

      <!-- 1. 課題の概要と現場の業務状況 -->
      <section class="detail-section">
        <div class="detail-header-block">
          <div class="need-card-labels">
            <span class="label-pill label-scene">${esc(getSceneName(need.scene))}</span>
            <span class="label-pill ${regClass}">${esc(need.regulatoryCategory)}</span>
          </div>
          <h1 class="detail-main-title">${esc(need.title)}</h1>
          <p class="detail-org">${esc(need.hospitalProfile)}</p>
        </div>

        <div class="editorial-block">
          <h2 class="editorial-heading">現場の業務状況・生の声</h2>
          <p class="voice-quote">${esc(need.voice)}</p>
        </div>

        <div class="editorial-block">
          <h2 class="editorial-heading">現場で導入・検証する際の制約条件</h2>
          <ul class="constraint-list">
            ${(need.constraints || []).map((c) => `<li>${esc(c)}</li>`).join('')}
          </ul>
        </div>

        <div class="editorial-block">
          <h2 class="editorial-heading">病院経営側の導入根拠</h2>
          <p class="rationale-text">${esc(need.managementRationale)}</p>
        </div>
      </section>

      <!-- 2. 後続のPoC（実証実験）伴走支援メニュー（たたき台） -->
      <section class="detail-section">
        <p class="section-kicker">END-TO-END SUPPORT DRAFT</p>
        <h2 class="section-title">後続のPoC（実証実験）伴走支援メニュー（たたき台）</h2>

        <dl class="poc-meta-grid">
          <div class="poc-meta-item">
            <dt>最小検証の目安（対象・規模）</dt>
            <dd>${esc(poc.minScope)}</dd>
          </div>
          <div class="poc-meta-item">
            <dt>想定検証期間</dt>
            <dd>${esc(poc.duration)}</dd>
          </div>
          <div class="poc-meta-item">
            <dt>規制・審査区分</dt>
            <dd>${esc(need.regulatoryCategory)}</dd>
          </div>
        </dl>

        <div class="poc-steps-row">
          ${window.POC_SUPPORT_STEPS.map((st, idx) => {
            const caseSpecific = poc.stepDetails && poc.stepDetails[idx] ? poc.stepDetails[idx] : '';
            return `
              <div class="poc-step-box">
                <span class="poc-step-num">${esc(st.step)}</span>
                <h3 class="poc-step-title">${esc(st.title)}</h3>
                <p class="poc-step-support">${esc(st.defaultSupport)}</p>
                ${caseSpecific ? `<p class="poc-step-case-note">本案件の例：${esc(caseSpecific)}</p>` : ''}
              </div>
            `;
          }).join('')}
        </div>

        <p class="poc-reg-note">
          <strong>規制・手続き面の整理メモ：</strong>${esc(poc.regulatoryNote)}
        </p>
      </section>

      <!-- 3. アクションエリア（ボタンA / ボタンB の2選択肢を明確に分離） -->
      <section class="action-section">
        <p class="section-kicker">NEXT ACTION</p>
        <h2 class="section-title">ご検討段階に応じたご相談メニュー</h2>

        <div class="action-grid">
          <div class="action-card">
            <span class="action-card-kicker">STEP 1 ／ 要件・業務動線の確認</span>
            <h3 class="action-card-title">現場スタッフへヒアリングを申し込む</h3>
            <p class="action-card-desc">
              課題を投稿した専門職へ直接オンラインで業務フロー・制約条件を確認できます（オンライン60分・謝礼目安 ${need.hearingFee.toLocaleString()}円）。
            </p>
            <button type="button" class="btn btn-secondary" data-open-inquiry="hearing" data-need-id="${esc(need.id)}">
              現場スタッフへヒアリングを申し込む
            </button>
          </div>

          <div class="action-card">
            <span class="action-card-kicker">STEP 2〜4 ／ 実証設計・病院調整</span>
            <h3 class="action-card-title">後続のPoC伴走・建付けを相談する</h3>
            <p class="action-card-desc">
              協力病院の選定、院内倫理審査・臨床研究プロトコル整理、契約・安全配慮の調整および実証設計まで一気通貫でご相談いただけます。
            </p>
            <button type="button" class="btn btn-primary" data-open-inquiry="poc" data-need-id="${esc(need.id)}">
              後続のPoC伴走・建付けを相談する
            </button>
          </div>
        </div>
      </section>
    `;
  }

  // =========================================================================
  // 医療現場の方：課題登録・オファー受信画面（補助画面）
  // =========================================================================
  function renderHospitalView() {
    const myNeeds = state.needs.filter((n) => n.isMine);
    const pendingCount = state.offers.filter((o) => o.status === 'pending').length;

    return `
      <section class="page-intro">
        <p class="page-kicker">医療現場の方向け ／ 課題登録・オファー受信</p>
        <h1 class="page-title">日々の業務課題の共有と、企業からの相談受信</h1>
        <p class="page-lead">
          日々のリハビリ・病棟業務で感じている負担や課題を匿名で登録できます。関心を持った企業からのヒアリング依頼・PoC相談が届きます。
        </p>
      </section>

      <div class="hospital-layout">
        <!-- 左：シンプルな課題登録フォーム（場面選択＋タイトル＋状況のみ） -->
        <section class="panel-card">
          <h2 class="panel-title">現場の課題を匿名で登録する</h2>
          <p class="panel-sub">病院名や氏名は公開されません。まずは現場の実感をそのままご記入ください。</p>

          <form id="hospitalPostForm">
            <div class="form-group">
              <label>該当する場面</label>
              <div class="scene-radio-grid">
                ${window.LIFE_SCENES.map(
                  (sc) => `
                  <button
                    type="button"
                    class="scene-radio-btn ${state.draft.scene === sc.id ? 'active' : ''}"
                    data-pick-scene="${esc(sc.id)}"
                  >
                    ${esc(sc.name)}
                  </button>`
                ).join('')}
              </div>
            </div>

            <div class="form-group">
              <label for="draftTitle">課題のタイトル <span class="req">*</span></label>
              <input
                type="text"
                id="draftTitle"
                required
                value="${esc(state.draft.title)}"
                placeholder="例：退院前家屋調査での手計測と図面作成に時間がかかる"
              />
            </div>

            <div class="form-group">
              <label for="draftVoice">現場の状況・困っていること <span class="req">*</span></label>
              <textarea
                id="draftVoice"
                rows="4"
                required
                placeholder="例：メジャーでの手計測と帰院後の図面・報告書作成に1件3時間ほどかかり、残業や訓練時間圧迫の原因になっている。"
              >${esc(state.draft.voice)}</textarea>
            </div>

            <p class="ops-note">
              詳細な要件整理・企業向けの構造化は運営側で行います。
            </p>

            <button type="submit" class="btn btn-primary" style="width:100%;">
              この内容を匿名で登録する
            </button>
          </form>
        </section>

        <!-- 右：企業からの「ヒアリング依頼」「PoC伴走の相談」受信箱 -->
        <section class="panel-card">
          <div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;">
            <h2 class="panel-title">企業からの依頼・相談（受信箱）</h2>
            <span style="font-size:12px;color:#767C79;">未承諾 ${pendingCount}件</span>
          </div>
          <p class="panel-sub">企業側画面から送信されたヒアリング依頼・PoC伴走の相談がリアルタイムに届きます。</p>

          <div class="offer-list">
            ${
              state.offers.length
                ? state.offers
                    .map((offer) => {
                      const isPoc = offer.type === 'poc';
                      return `
                        <article class="offer-item ${offer.status}">
                          <div class="offer-top">
                            <span class="label-pill ${isPoc ? 'label-reg-ok' : 'label-scene'}">
                              ${isPoc ? 'PoC伴走の相談' : 'ヒアリング依頼'}
                            </span>
                            <span class="offer-meta-text">${esc(offer.createdAt)}</span>
                          </div>

                          <h3 class="offer-company">${esc(offer.companyName)}</h3>
                          <p class="offer-need-ref">対象課題：${esc(offer.needTitle)}</p>
                          <p class="offer-msg">${esc(offer.message)}</p>

                          <div class="offer-bottom">
                            <span class="offer-meta-text">
                              ${esc(offer.duration)} ／ 謝礼目安 ${offer.fee.toLocaleString()}円
                            </span>
                            ${
                              offer.status === 'accepted'
                                ? '<span class="status-accepted">承諾済み</span>'
                                : `<button type="button" class="btn btn-primary btn-sm" data-accept-offer="${esc(offer.id)}">承諾する</button>`
                            }
                          </div>
                        </article>
                      `;
                    })
                    .join('')
                : '<p style="font-size:13px;color:#767C79;">現在届いている依頼・相談はありません。</p>'
            }
          </div>
        </section>
      </div>

      <!-- 自分が登録した課題の一覧（確認用） -->
      <section class="my-posts-wrap">
        <h2 style="font-size:15px;font-weight:700;color:#1F2421;">登録済みの現場課題（${myNeeds.length}件）</h2>
        <div class="my-posts-list">
          ${myNeeds
            .map(
              (n) => `
            <div class="my-post-row">
              <div style="margin-bottom:8px;">
                <span class="label-pill label-scene">${esc(getSceneName(n.scene))}</span>
              </div>
              <p style="font-size:14px;font-weight:600;color:#1F2421;line-height:1.5;">${esc(n.title)}</p>
            </div>`
            )
            .join('')}
        </div>
      </section>
    `;
  }

  // =========================================================================
  // 申し込み・相談モーダル制御
  // =========================================================================
  function openInquiryModal(type, needId) {
    const need = state.needs.find((n) => n.id === needId);
    if (!need) return;

    const isPoc = type === 'poc';
    document.getElementById('inquiryNeedId').value = need.id;
    document.getElementById('inquiryType').value = type;
    document.getElementById('inquiryModalKicker').textContent = isPoc
      ? 'STEP 2〜4 ／ PoC伴走・建付け相談'
      : 'STEP 1 ／ 現場ヒアリング申し込み';
    document.getElementById('inquiryModalTitle').textContent = isPoc
      ? '後続のPoC伴走・建付けを相談する'
      : '現場スタッフへヒアリングを申し込む';
    document.getElementById('inquiryModalNeedTitle').textContent = `対象課題：${need.title}`;

    const formatEl = document.getElementById('inquiryFormat');
    const feeEl = document.getElementById('inquiryFee');
    const msgEl = document.getElementById('inquiryMessage');
    const submitBtn = document.getElementById('inquirySubmitBtn');

    if (isPoc) {
      formatEl.value = 'PoC建付け・要件相談（60分）';
      feeEl.value = '20000';
      msgEl.value =
        '本課題に対して自社技術・製品の適用を検討しています。協力病院の選定条件、倫理審査・契約手続きの進め方および最小PoC設計について相談したいです。';
      submitBtn.textContent = 'PoC伴走の相談を送信する';
    } else {
      formatEl.value = 'オンライン 60分';
      feeEl.value = String(need.hearingFee);
      msgEl.value =
        '現場の具体的な業務フローや、導入時の制約条件（セキュリティ・現場オペレーション等）について、担当の専門職の方へ直接お話を伺いたいです。';
      submitBtn.textContent = 'ヒアリング依頼を送信する';
    }

    openModal('inquiryModal');
  }

  // =========================================================================
  // 全体レンダリング＆イベント接続
  // =========================================================================
  function updateHeader() {
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      const active = btn.getAttribute('data-persona') === state.persona;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    const pendingCount = state.offers.filter((o) => o.status === 'pending').length;
    const badge = document.getElementById('headerOfferCount');
    badge.textContent = pendingCount;
    badge.classList.toggle('hidden', pendingCount === 0);
  }

  function render() {
    updateHeader();
    const container = document.getElementById('mainContainer');
    if (state.persona === 'company') {
      container.innerHTML = state.companyView === 'detail' ? renderCompanyDetail() : renderCompanyList();
    } else {
      container.innerHTML = renderHospitalView();
    }
    bindViewEvents();
  }

  function bindViewEvents() {
    const root = document.getElementById('mainContainer');

    // 企業側：検索ボックス（日本語IME対応）
    const searchInput = document.getElementById('companySearchInput');
    if (searchInput) {
      searchInput.addEventListener('compositionstart', () => {
        isComposing = true;
      });
      searchInput.addEventListener('compositionend', (e) => {
        isComposing = false;
        state.searchQuery = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const next = document.getElementById('companySearchInput');
        if (next) {
          next.focus();
          next.setSelectionRange(pos, pos);
        }
      });
      searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        if (isComposing) return;
        const pos = e.target.selectionStart;
        render();
        const next = document.getElementById('companySearchInput');
        if (next) {
          next.focus();
          next.setSelectionRange(pos, pos);
        }
      });
    }

    // 企業側：場面フィルター
    root.querySelectorAll('[data-filter-scene]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedScene = btn.getAttribute('data-filter-scene');
        render();
      });
    });

    // 企業側：課題カードクリック → 詳細画面へ
    root.querySelectorAll('[data-open-need]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        state.activeNeedId = el.getAttribute('data-open-need');
        state.companyView = 'detail';
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    // 企業側：一覧へ戻る
    const btnBack = document.getElementById('btnBackToList');
    if (btnBack) {
      btnBack.addEventListener('click', () => {
        state.companyView = 'list';
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    // 企業側：ボタンA（ヒアリング申し込み） / ボタンB（PoC伴走相談）
    root.querySelectorAll('[data-open-inquiry]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openInquiryModal(btn.getAttribute('data-open-inquiry'), btn.getAttribute('data-need-id'));
      });
    });

    // 医療現場側：場面選択
    root.querySelectorAll('[data-pick-scene]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncHospitalDraft();
        state.draft.scene = btn.getAttribute('data-pick-scene');
        render();
      });
    });

    // 医療現場側：課題登録フォーム送信
    const postForm = document.getElementById('hospitalPostForm');
    if (postForm) {
      postForm.addEventListener('submit', (e) => {
        e.preventDefault();
        syncHospitalDraft();
        const title = state.draft.title.trim();
        const voice = state.draft.voice.trim();
        if (!title || !voice) return;

        state.needs.unshift({
          id: 'need-' + Date.now(),
          isMine: true,
          scene: state.draft.scene,
          regulatoryCategory: '非医療機器で検証可',
          title,
          hospitalProfile: '匿名登録病院 ／ リハビリ専門職',
          fieldBurden: '現場スタッフから新規登録された課題（運営側にて詳細要件を整理予定）',
          hospitalBenefit: '業務負荷の軽減および臨床・経営KPI改善（ヒアリングにて具体化）',
          voice,
          constraints: [
            '詳細な導入・セキュリティ制約条件は、初回ヒアリング時に運営側で整理します',
            '個人情報を特定しない範囲での小規模検証から開始することを想定'
          ],
          managementRationale: '現場ヒアリングを通じて、残業削減・加算算定・医療安全等の病院経営根拠へ運営側で翻訳・整理します。',
          hearingFee: 15000,
          pocPlan: {
            minScope: '現場スタッフ 3〜5名での小規模トライアル（目安）',
            duration: '約1.5〜2ヶ月',
            regulatoryNote: '内容に応じて非医療機器レンジでの検証可否および倫理審査要否を運営側で事前確認します。',
            stepDetails: [
              '投稿いただいた現場スタッフへのヒアリングと業務動線の可視化',
              '協力病院・対象部署の調整、契約・個人情報配慮事項の整理',
              '最小規模での試験導入と現場運用フォロー',
              '定性・定量効果の取りまとめと導入判断材料の整理'
            ]
          }
        });

        state.draft = { scene: 'house', title: '', voice: '' };
        render();
        showToast('現場課題を匿名で登録しました。企業側の一覧にも反映されています。');
      });
    }

    // 医療現場側：オファー承諾
    root.querySelectorAll('[data-accept-offer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const offerId = btn.getAttribute('data-accept-offer');
        const offer = state.offers.find((o) => o.id === offerId);
        if (!offer) return;
        offer.status = 'accepted';
        render();
        showToast('依頼を承諾しました。日程調整ステップへ進みます。');
      });
    });
  }

  function syncHospitalDraft() {
    const t = document.getElementById('draftTitle');
    const v = document.getElementById('draftVoice');
    if (t) state.draft.title = t.value;
    if (v) state.draft.voice = v.value;
  }

  // =========================================================================
  // 初期化
  // =========================================================================
  function init() {
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.persona = btn.getAttribute('data-persona');
        if (state.persona === 'company') {
          state.companyView = 'list';
        }
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    document.addEventListener('click', (e) => {
      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) closeModal(closeBtn.getAttribute('data-close-modal'));
      if (e.target.classList.contains('modal-backdrop')) {
        e.target.classList.add('hidden');
      }
    });

    // ヒアリング依頼 / PoC伴走相談の送信 → 医療現場側受信箱へ即時反映
    document.getElementById('inquiryForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const needId = document.getElementById('inquiryNeedId').value;
      const type = document.getElementById('inquiryType').value;
      const need = state.needs.find((n) => n.id === needId);

      state.offers.unshift({
        id: 'offer-' + Date.now(),
        needId,
        needTitle: need ? need.title : '現場課題',
        companyName: document.getElementById('inquiryCompany').value.trim(),
        type,
        fee: Number(document.getElementById('inquiryFee').value),
        duration: document.getElementById('inquiryFormat').value,
        message: document.getElementById('inquiryMessage').value.trim(),
        status: 'pending',
        createdAt: 'たった今'
      });

      closeModal('inquiryModal');
      render();
      showToast(
        type === 'poc'
          ? 'PoC伴走の相談を送信しました。「医療現場の方」の受信箱に反映されています。'
          : 'ヒアリング依頼を送信しました。「医療現場の方」の受信箱に反映されています。'
      );
    });

    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
