/**
 * RehabBridge（仮称）v4 — 脱・文字文字しい！ビジュアル重視のシンプルPaaSモック
 */

(function () {
  'use strict';

  const state = {
    persona: 'hospital',      // 'hospital' | 'company'
    companyView: 'list',      // 'list' | 'detail'
    entryMode: 'seed',        // 'product'（既存製品） | 'seed'（技術シーズ） | 'explore'（得意分野・課題から探す）
    needs: JSON.parse(JSON.stringify(window.INITIAL_NEEDS)),
    offers: JSON.parse(JSON.stringify(window.INITIAL_OFFERS)),

    draft: {
      scene: 'house',
      title: '',
      voice: '',
      selectedTechs: new Set()
    },

    companyQuery: {
      text: 'スマホ動画からの3D空間自動計測・間取り図生成技術',
      industry: '建築・不動産',      // 既存製品モード用：現在の提供業界
      maturity: '他業界で実用化済',  // 技術シーズモード用：技術成熟度
      selectedDomains: new Set(['D-ARCH']),
      selectedTechs: new Set(['T-SPACE', 'T-DOCGEN', 'T-MOBILE'])
    },

    activeNeedId: 'need-1',
    simValues: Object.assign({}, window.INITIAL_NEEDS[0].simDefaults)
  };

  let isComposing = false;

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getScene(id) {
    return window.LIFE_SCENES.find((s) => s.id === id) || window.LIFE_SCENES[0];
  }

  function getTech(id) {
    return window.TECH_TAGS.find((t) => t.id === id) || { id, name: id };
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
    }, 2800);
  }

  function openModal(id) {
    document.getElementById(id).classList.remove('hidden');
  }

  function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
  }

  function inferTechTagsFromText(text) {
    const t = String(text || '').toLowerCase();
    const rules = [
      ['T-SPACE', /計測|採寸|段差|幅|3d|空間|間取り|家屋|浴室|住環境|リフォーム/],
      ['T-DOCGEN', /図面|報告|書類|サマリー|計画書|作成|自動生成|レポート/],
      ['T-MOTION', /歩行|バランス|姿勢|動作|関節|センサー|imu|転倒|fim|ウェアラブル/],
      ['T-VOICE', /音声|録音|しゃべ|口頭|文字起こし|記録|会話/],
      ['T-VITAL', /嚥下|むせ|音|バイタル|心拍|呼吸|疲労|兆候|異音|誤嚥/],
      ['T-NONCONTACT', /非接触|プライバシー|カメラ|見守り|夜間|ミリ波|離床|浴室/],
      ['T-PREDICT', /予測|ai|データ|分析|評価|スコア|高次脳|適性/],
      ['T-MOBILE', /スマホ|タブレット|アプリ|携帯|訪問|軽量/],
      ['T-REMOTE', /遠隔|連携|ケアマネ|共有|多職種|在宅|地域|復職|家族/],
      ['T-ASSIST', /手すり|自助具|片手|ウェア|着脱|調理|物理|ユニバーサル|住設/]
    ];
    const found = [];
    rules.forEach(([id, rx]) => {
      if (rx.test(t)) found.push(id);
    });
    return found;
  }

  // マッチ度＆転用可能性スコア算出
  function evaluateNeed(need) {
    const q = state.companyQuery;
    const inferred = inferTechTagsFromText(q.text);
    const activeTechs = new Set([...q.selectedTechs, ...inferred]);
    const activeDomains = q.selectedDomains;

    const hitTechs = (need.techTags || []).filter((t) => activeTechs.has(t));
    let techScore = 50;
    if (activeTechs.size > 0 && need.techTags.length > 0) {
      const needCov = hitTechs.length / need.techTags.length;
      const compCov = hitTechs.length / activeTechs.size;
      techScore = Math.round((needCov * 0.65 + compCov * 0.35) * 100);
    }

    const domainHit = (need.fitDomains || []).some((d) => activeDomains.has(d));
    const domainScore = activeDomains.size === 0 ? 50 : domainHit ? 100 : 25;

    let matchPct = Math.round(techScore * 0.65 + domainScore * 0.35);
    if (activeTechs.size > 0 && hitTechs.length === 0 && !domainHit) {
      matchPct = Math.min(matchPct, 28);
    }

    const tb = need.transferBase || { regulatory: 80, fieldFit: 80, kpiClarity: 80, crossDomain: 80 };
    // 既存製品・他業界実用化済なら現場導入のしやすさにプラス補正、研究プロトタイプならやや慎重補正
    let modeBonus = 0;
    if (state.entryMode === 'product') modeBonus = 3;
    else if (state.entryMode === 'seed' && q.maturity === '研究・プロトタイプ') modeBonus = -5;

    // 課題探索モードでフリーワードが本文・タイトルに直接一致したらマッチ度を加点
    if (state.entryMode === 'explore' && q.text.trim()) {
      const kw = q.text.trim().toLowerCase();
      if (`${need.title} ${need.voice} ${need.kpiTag}`.toLowerCase().includes(kw)) {
        matchPct = Math.min(98, Math.max(matchPct + 25, 82));
      }
    }

    const transferScore = Math.max(
      40,
      Math.min(99, Math.round((tb.regulatory + tb.fieldFit + tb.kpiClarity + tb.crossDomain) / 4) + modeBonus)
    );
    const transferRank = transferScore >= 88 ? 'S' : transferScore >= 78 ? 'A' : 'B';

    return {
      matchPct,
      transferScore,
      transferRank,
      hitTechs,
      domainHit,
      sortScore: matchPct * 0.72 + transferScore * 0.28
    };
  }

  // 円形リングゲージSVG生成
  function buildRingSVG(pct) {
    const r = 21;
    const c = 2 * Math.PI * r;
    const offset = c * (1 - pct / 100);
    const color = pct >= 75 ? '#EA580C' : pct >= 55 ? '#0D9488' : '#94A3B8';
    return `
      <div class="ring-wrap">
        <svg width="52" height="52" viewBox="0 0 52 52">
          <circle cx="26" cy="26" r="${r}" fill="none" stroke="#E2E8F0" stroke-width="5"></circle>
          <circle cx="26" cy="26" r="${r}" fill="none" stroke="${color}" stroke-width="5"
                  stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
                  stroke-linecap="round" transform="rotate(-90 26 26)"></circle>
        </svg>
        <div class="ring-text">
          <span class="ring-num">${pct}%</span>
          <span class="ring-lbl">マッチ</span>
        </div>
      </div>`;
  }

  // =========================================================================
  // 🏥 医療・リハ現場向け画面（シンプル＆軽やか）
  // =========================================================================
  function renderHospitalView() {
    const pendingOffers = state.offers.filter((o) => o.status === 'pending');
    const acceptedOffers = state.offers.filter((o) => o.status === 'accepted');
    const confirmedReward = acceptedOffers.reduce((sum, o) => sum + o.fee, 0);
    const myNeeds = state.needs.filter((n) => n.isMine);

    return `
      <section class="hosp-top-bar">
        <div>
          <div style="font-size:11.5px;font-weight:800;opacity:0.9;">🏥 医療・リハビリ現場の方</div>
          <h1 style="font-size:20px;font-weight:800;margin-top:2px;">現場の困りごとを投稿 → 企業のヒアリングで謝礼を獲得</h1>
        </div>
        <div class="hosp-reward-pill">
          <div style="font-size:11px;opacity:0.9;font-weight:700;">確定済み謝礼</div>
          <div style="font-size:25px;font-weight:800;color:#FEF08A;line-height:1.15;">¥${confirmedReward.toLocaleString()}</div>
          <div style="font-size:11px;opacity:0.9;">未承諾オファー ${pendingOffers.length}件</div>
        </div>
      </section>

      <div class="hospital-grid">
        <!-- 左：かんたん投稿 -->
        <section class="card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
            <h2 style="font-size:16.5px;font-weight:800;color:#0F2342;">現場の課題をアップする</h2>
            <button type="button" class="btn-link-soft" id="btnFillSamplePost">例文を入れて試す</button>
          </div>

          <form id="hospitalPostForm">
            <div class="form-group">
              <label>場面を選ぶ</label>
              <div class="scene-grid">
                ${window.LIFE_SCENES.map(
                  (sc) => `
                  <button type="button" class="scene-btn ${state.draft.scene === sc.id ? 'active' : ''}" data-pick-scene="${sc.id}">
                    <span>${sc.icon}</span><span>${esc(sc.name)}</span>
                  </button>`
                ).join('')}
              </div>
            </div>

            <div class="form-group">
              <label for="draftTitle">困っていること（ひとこと） <span class="req">*</span></label>
              <input type="text" id="draftTitle" required value="${esc(state.draft.title)}"
                     placeholder="例：家屋調査の図面作成に毎回3時間かかる" />
            </div>

            <div class="form-group">
              <label for="draftVoice">詳しい状況・こうなったら助かる <span class="req">*</span></label>
              <textarea id="draftVoice" rows="3" required
                        placeholder="例：スマホで撮るだけで寸法や図面が自動で出ると助かります">${esc(state.draft.voice)}</textarea>
            </div>

            <div class="form-group">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <label style="margin-bottom:0;">技術タグ（任意）</label>
                <button type="button" class="btn-link-soft" id="btnAutoTagDraft">✨ 自動で選ぶ</button>
              </div>
              <div class="v-tags-row">
                ${window.TECH_TAGS.slice(0, 8)
                  .map((t) => {
                    const active = state.draft.selectedTechs.has(t.id);
                    return `
                      <button type="button" class="tag-toggle ${active ? 'active' : ''}" data-toggle-draft-tech="${t.id}">
                        ${active ? '✓ ' : ''}${esc(t.name)}
                      </button>`;
                  })
                  .join('')}
              </div>
            </div>

            <button type="submit" class="btn btn-primary" style="width:100%;padding:11px;">
              匿名でアップする
            </button>
          </form>
        </section>

        <!-- 右：企業からのオファー受信箱 -->
        <section class="card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
            <h2 style="font-size:16.5px;font-weight:800;color:#0F2342;">企業からのオファー</h2>
            <span class="badge badge-orange">未承諾 ${pendingOffers.length}件</span>
          </div>

          <div class="offer-list">
            ${state.offers
              .map(
                (offer) => `
              <div class="offer-card ${offer.status}">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                  <span class="badge ${offer.type === 'hearing' ? 'badge-orange' : 'badge-blue'}">
                    ${offer.type === 'hearing' ? '💬 ヒアリング依頼' : '👀 気になる！'}
                  </span>
                  <span class="offer-fee">¥${offer.fee.toLocaleString()}</span>
                </div>
                <div style="font-size:13.5px;font-weight:800;color:#0F2342;">${esc(offer.companyName)}</div>
                <div style="font-size:11.5px;color:#64748B;margin:2px 0 8px;">対象：${esc(offer.needTitle)}</div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:8px;border-top:1px solid #F1F5F9;">
                  <span style="font-size:11.5px;color:#64748B;">${esc(offer.duration)}・${esc(offer.createdAt)}</span>
                  ${
                    offer.status === 'accepted'
                      ? '<span class="badge badge-green">✓ 承諾済</span>'
                      : `<button class="btn btn-orange btn-sm" data-accept-offer="${esc(offer.id)}">承諾して謝礼確定</button>`
                  }
                </div>
              </div>`
              )
              .join('')}
          </div>
        </section>
      </div>

      <section style="margin-top:24px;">
        <h2 style="font-size:15.5px;font-weight:800;color:#0F2342;">自分の投稿（${myNeeds.length}件）</h2>
        <div class="my-posts-grid">
          ${myNeeds
            .map((n) => {
              const sc = getScene(n.scene);
              return `
                <div class="my-post-card">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                    <span class="badge badge-blue">${sc.icon} ${esc(sc.name)}</span>
                    <span style="font-size:12px;font-weight:800;color:#EA580C;">👀 ${n.interestCount}社が注目</span>
                  </div>
                  <div style="font-size:14.5px;font-weight:800;color:#0F2342;margin-bottom:8px;">${esc(n.title)}</div>
                  <div class="v-tags-row">
                    ${(n.techTags || []).slice(0, 3).map((tid) => `<span class="tech-pill">${esc(getTech(tid).name)}</span>`).join('')}
                  </div>
                </div>`;
            })
            .join('')}
        </div>
      </section>
    `;
  }

  // =========================================================================
  // 🏢 企業向け画面：一覧（ビジュアルカード2列） / 詳細・試算・PoC
  // =========================================================================
  function renderCompanyView() {
    return state.companyView === 'detail' ? renderCompanyDetailView() : renderCompanyListView();
  }

  function renderCompanyListView() {
    const q = state.companyQuery;
    const mode = state.entryMode; // 'product' | 'seed' | 'explore'

    const ranked = state.needs
      .map((need) => ({ need, ev: evaluateNeed(need) }))
      .sort((a, b) => b.ev.sortScore - a.ev.sortScore);

    // モード別の入力エリア
    let inputRowHtml = '';
    let presetHtml = '';
    if (mode === 'product') {
      inputRowHtml = `
        <div class="entry-input-row">
          <div class="comp-search-bar">
            <span>📦</span>
            <input type="text" id="compSearchInput" value="${esc(q.text)}"
                   placeholder="既存製品・サービス名や特徴（例：介護向け音声記録SaaS、非接触見守りセンサー）" />
          </div>
          <select class="entry-select" id="compIndustrySelect" aria-label="現在の提供業界">
            ${['介護・福祉', '建築・不動産', 'IT・BtoB SaaS', '住宅設備', '製造・セキュリティ', 'スポーツ・健康']
              .map((ind) => `<option value="${ind}" ${q.industry === ind ? 'selected' : ''}>現業界：${ind}</option>`)
              .join('')}
          </select>
          <button type="button" class="btn btn-teal btn-sm" id="btnAutoExtract">✨ 技術分解してマッチ</button>
        </div>`;
      presetHtml = `
        <span class="extracted-label-hint">🏷 製品から抽出された技術ラベル（手動で調整可）</span>
        <div class="preset-pills">
          <span style="font-size:11px;color:#94A3B8;font-weight:700;">入力例:</span>
          <button type="button" class="preset-pill" data-preset="prod-saas">🎙 介護向け音声SaaS</button>
          <button type="button" class="preset-pill" data-preset="prod-iot">🛡️ 非接触見守りセンサー</button>
        </div>`;
    } else if (mode === 'seed') {
      inputRowHtml = `
        <div class="entry-input-row">
          <div class="comp-search-bar">
            <span>⚙️</span>
            <input type="text" id="compSearchInput" value="${esc(q.text)}"
                   placeholder="保有技術・要素技術を入力（例：スマホ3D空間計測、超軽量IMU歩行解析、異音検知AI）" />
          </div>
          <select class="entry-select" id="compMaturitySelect" aria-label="技術の成熟度">
            ${['他業界で実用化済', 'モジュール提供可', '研究・プロトタイプ']
              .map((m) => `<option value="${m}" ${q.maturity === m ? 'selected' : ''}>段階：${m}</option>`)
              .join('')}
          </select>
          <button type="button" class="btn btn-teal btn-sm" id="btnAutoExtract">✨ 技術分解してマッチ</button>
        </div>`;
      presetHtml = `
        <span class="extracted-label-hint">🏷 保有技術の該当ラベル（クリックでON/OFF）</span>
        <div class="preset-pills">
          <span style="font-size:11px;color:#94A3B8;font-weight:700;">入力例:</span>
          <button type="button" class="preset-pill" data-preset="seed-3d">📐 スマホ3D空間計測</button>
          <button type="button" class="preset-pill" data-preset="seed-imu">👟 超軽量歩行センサー</button>
          <button type="button" class="preset-pill" data-preset="seed-sound">🔊 工場異音検知AI</button>
        </div>`;
    } else {
      inputRowHtml = `
        <div class="comp-search-bar">
          <span>🔍</span>
          <input type="text" id="compSearchInput" value="${esc(q.text)}"
                 placeholder="気になるキーワードで探す（例：家屋調査、残業、浴室、誤嚥、復職...）" />
          ${q.text || q.selectedDomains.size || q.selectedTechs.size ? '<button type="button" class="btn-link-soft" id="btnClearSearch">クリア</button>' : ''}
        </div>`;
      presetHtml = `
        <span class="extracted-label-hint">🏢 自社の得意分野を選ぶだけでマッチする課題を上位表示</span>
        <div class="preset-pills">
          ${q.selectedDomains.size || q.selectedTechs.size ? '<button type="button" class="btn-link-soft" id="btnClearSearch">条件クリア</button>' : ''}
        </div>`;
    }

    return `
      <!-- 3つの入り口が直感的にわかる入力シェル -->
      <section class="comp-search-shell">
        <div class="entry-type-tabs" role="tablist">
          <button type="button" class="entry-type-btn ${mode === 'product' ? 'active' : ''}" data-entry-mode="product">
            <span class="entry-type-icon">📦</span>
            <span>
              <span class="entry-type-title">既存製品・商材から探す</span>
              <span class="entry-type-sub">売り先・医療転用先を探索</span>
            </span>
          </button>
          <button type="button" class="entry-type-btn ${mode === 'seed' ? 'active' : ''}" data-entry-mode="seed">
            <span class="entry-type-icon">⚙️</span>
            <span>
              <span class="entry-type-title">技術シーズから探す</span>
              <span class="entry-type-sub">保有技術・R&Dの適用先を探索</span>
            </span>
          </button>
          <button type="button" class="entry-type-btn ${mode === 'explore' ? 'active' : ''}" data-entry-mode="explore">
            <span class="entry-type-icon">🧭</span>
            <span>
              <span class="entry-type-title">得意分野・課題から探す</span>
              <span class="entry-type-sub">新規事業の種を広く探索</span>
            </span>
          </button>
        </div>

        ${inputRowHtml}

        <div class="preset-strip">
          ${presetHtml}
        </div>

        <div class="filter-chips-row">
          ${
            mode === 'explore'
              ? window.COMPANY_DOMAINS.map((d) => {
                  const active = q.selectedDomains.has(d.id);
                  return `<button type="button" class="tag-toggle ${active ? 'active' : ''}" data-toggle-comp-domain="${d.id}">${d.icon} ${esc(d.name)}</button>`;
                }).join('')
              : window.TECH_TAGS.map((t) => {
                  const active = q.selectedTechs.has(t.id);
                  return `<button type="button" class="tag-toggle ${active ? 'active' : ''}" data-toggle-comp-tech="${t.id}">${active ? '✓ ' : ''}${esc(t.name)}</button>`;
                }).join('')
          }
        </div>
      </section>

      <!-- 見出し行（シンプルに1行） -->
      <div class="grid-toolbar">
        <div style="font-size:15px;font-weight:800;color:#0F2342;">
          マッチ度の高い医療現場ニーズ <span style="color:#0D9488;">${ranked.length}件</span>
        </div>
        <span style="font-size:12px;color:#64748B;">マッチ度 × 転用可能性（独自基準）順</span>
      </div>

      <!-- 2カラム・ビジュアルカード一覧（文字量を極限まで削減！） -->
      <section class="visual-cards-grid">
        ${ranked
          .map(({ need, ev }, idx) => {
            const sc = getScene(need.scene);
            const isTop = idx === 0 && ev.matchPct >= 65;
            // 一致したタグを優先して最大3つだけ表示
            const sortedTags = [...(need.techTags || [])].sort(
              (a, b) => (ev.hitTechs.includes(b) ? 1 : 0) - (ev.hitTechs.includes(a) ? 1 : 0)
            ).slice(0, 3);

            return `
              <article class="v-card ${isTop ? 'top-hit' : ''}" data-open-detail="${esc(need.id)}">
                <div class="v-card-top">
                  <div class="v-card-meta-left">
                    <div class="v-scene-icon">${sc.icon}</div>
                    <div style="min-width:0;">
                      <div style="display:flex;align-items:center;gap:6px;">
                        <span class="badge badge-teal">${esc(sc.name)}</span>
                        ${isTop ? '<span class="badge badge-orange">最有力</span>' : ''}
                      </div>
                      <div class="v-hospital-sub">${esc(need.hospitalShort)}</div>
                    </div>
                  </div>

                  <!-- 円形リングゲージ ＋ 転用ランク -->
                  <div class="ring-group">
                    ${buildRingSVG(ev.matchPct)}
                    <div class="rank-badge" title="独自基準：転用可能性スコア ${ev.transferScore}点">
                      <small>転用</small>
                      <strong>${ev.transferRank}</strong>
                    </div>
                  </div>
                </div>

                <h3 class="v-card-title">${esc(need.title)}</h3>

                <!-- 視覚的な3つのミニ指標 -->
                <div class="v-metrics-row">
                  <div class="v-metric">
                    <span class="v-metric-lbl">現場インパクト</span>
                    <span class="v-metric-val">${esc(need.impactStat)}</span>
                  </div>
                  <div class="v-metric">
                    <span class="v-metric-lbl">病院メリット</span>
                    <span class="v-metric-val">${esc(need.kpiTag)}</span>
                  </div>
                  <div class="v-metric">
                    <span class="v-metric-lbl">ヒアリング謝礼</span>
                    <span class="v-metric-val">¥${(need.hearingFee / 1000).toFixed(1)}k</span>
                  </div>
                </div>

                <!-- 技術タグ（最大3つ） -->
                <div class="v-tags-row">
                  ${sortedTags
                    .map((tid) => {
                      const hit = ev.hitTechs.includes(tid);
                      return `<span class="tech-pill ${hit ? 'hit' : ''}">${hit ? '✓ ' : ''}${esc(getTech(tid).name)}</span>`;
                    })
                    .join('')}
                </div>

                <!-- 下部アクション（2つだけに厳選） -->
                <div class="v-card-footer">
                  <button type="button" class="btn btn-sm btn-like ${need.interestedByCompany ? 'liked' : ''}" data-toggle-interest="${esc(need.id)}">
                    ${need.interestedByCompany ? '★ 気になる済' : '☆ 気になる'} (${need.interestCount})
                  </button>
                  <button type="button" class="btn btn-sm btn-teal" data-open-detail="${esc(need.id)}">
                    詳細・試算・PoC →
                  </button>
                </div>
              </article>`;
          })
          .join('')}
      </section>
    `;
  }

  // 企業向け詳細画面：現場の声 ＋ 転用可能性4軸 ＋ ROIビジュアル試算 ＋ 4ステップPoC図
  function renderCompanyDetailView() {
    const need = state.needs.find((n) => n.id === state.activeNeedId) || state.needs[0];
    const sc = getScene(need.scene);
    const ev = evaluateNeed(need);
    const tb = need.transferBase;
    const s = state.simValues;

    const annualHours = Math.round(s.casesPerMonth * s.savedHours * 12);
    const annualCostSave = Math.round(annualHours * s.hourlyWage);
    const annualRevUpside = Math.round(annualHours * 3 * 0.6 * 1850);
    const totalBenefit = annualCostSave + annualRevUpside;
    const annualFee = s.monthlyCost * 12;
    const netBenefit = totalBenefit - annualFee;
    const roi = annualFee > 0 ? Math.round((netBenefit / annualFee) * 100) : 0;
    const costShare = totalBenefit > 0 ? Math.round((annualCostSave / totalBenefit) * 100) : 50;

    return `
      <div class="detail-back-bar">
        <button type="button" class="btn btn-outline btn-sm" id="btnBackToList">← 課題一覧へ戻る</button>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-sm btn-like ${need.interestedByCompany ? 'liked' : ''}" data-toggle-interest="${esc(need.id)}">
            ${need.interestedByCompany ? '★ 気になる済' : '☆ 気になる'} (${need.interestCount})
          </button>
          <button type="button" class="btn btn-sm btn-orange" data-open-hearing="${esc(need.id)}">
            💬 ヒアリング依頼を送る（¥${need.hearingFee.toLocaleString()}）
          </button>
        </div>
      </div>

      <!-- 選択課題のサマリー＆現場の声 -->
      <section class="detail-hero-card">
        <div class="v-card-top" style="margin-bottom:14px;">
          <div class="v-card-meta-left">
            <div class="v-scene-icon" style="width:52px;height:52px;font-size:26px;">${sc.icon}</div>
            <div>
              <div style="display:flex;gap:6px;margin-bottom:4px;">
                <span class="badge badge-teal">${esc(sc.name)}</span>
                <span class="badge badge-slate">${esc(need.hospitalShort)}</span>
              </div>
              <h1 style="font-size:20px;font-weight:800;color:#0F2342;">${esc(need.title)}</h1>
            </div>
          </div>
          <div class="ring-group">
            ${buildRingSVG(ev.matchPct)}
            <div class="rank-badge">
              <small>転用</small>
              <strong>${ev.transferRank}</strong>
            </div>
          </div>
        </div>

        <p style="font-size:13.5px;color:#334155;background:#F8FAFC;padding:13px 16px;border-radius:11px;margin-bottom:12px;">
          「${esc(need.voice)}」
        </p>

        <div class="v-tags-row">
          ${(need.techTags || [])
            .map((tid) => {
              const hit = ev.hitTechs.includes(tid);
              return `<span class="tech-pill ${hit ? 'hit' : ''}">${hit ? '✓ 一致：' : ''}${esc(getTech(tid).name)}</span>`;
            })
            .join('')}
        </div>
      </section>

      <!-- 中段2カラム：左＝ROI試算バーグラフ / 右＝転用可能性4軸 -->
      <div class="detail-two-col">
        <section class="card">
          <h2 style="font-size:16px;font-weight:800;color:#0F2342;margin-bottom:14px;">📊 病院向け 導入効果・ROI試算</h2>

          <div class="slider-group">
            <div class="slider-row"><span>月間対象件数</span><span class="slider-val" id="valCases">${s.casesPerMonth} 件</span></div>
            <input type="range" id="rngCases" min="5" max="100" step="1" value="${s.casesPerMonth}" />
          </div>
          <div class="slider-group">
            <div class="slider-row"><span>1件あたり削減時間</span><span class="slider-val" id="valSaved">${s.savedHours.toFixed(1)} 時間</span></div>
            <input type="range" id="rngSaved" min="0.5" max="4.0" step="0.1" value="${s.savedHours}" />
          </div>
          <div class="slider-group">
            <div class="slider-row"><span>サービス想定月額</span><span class="slider-val" id="valCost">${(s.monthlyCost / 10000).toFixed(1)} 万円</span></div>
            <input type="range" id="rngCost" min="20000" max="250000" step="10000" value="${s.monthlyCost}" />
          </div>

          <div class="roi-visual-box">
            <div style="display:flex;justify-content:space-between;align-items:baseline;">
              <span style="font-size:11.5px;color:#93C5FD;font-weight:700;">病院の年間メリット合計</span>
              <span style="font-size:12px;color:#FEF08A;font-weight:800;" id="outRoiBadge">推定ROI ${roi}%</span>
            </div>
            <div class="roi-big-num" id="outTotal">約 ${Math.round(totalBenefit / 10000).toLocaleString()} 万円 <span style="font-size:13px;color:#CBD5E1;">/ 年</span></div>
            <div class="stacked-bar">
              <div class="stacked-seg-cost" id="barCost" style="width:${costShare}%"></div>
              <div class="stacked-seg-rev" id="barRev" style="width:${100 - costShare}%"></div>
            </div>
            <div class="stacked-legend">
              <span id="outCostLeg">■ 人件費削減：${Math.round(annualCostSave / 10000).toLocaleString()}万円</span>
              <span id="outRevLeg">■ 余力のリハ増収：${Math.round(annualRevUpside / 10000).toLocaleString()}万円</span>
            </div>
          </div>
        </section>

        <section class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <h2 style="font-size:16px;font-weight:800;color:#0F2342;">🧭 転用可能性（独自4軸評価）</h2>
            <span class="badge badge-orange">総合 ${ev.transferRank}（${ev.transferScore}点）</span>
          </div>

          ${[
            ['規制・薬機ハードルの低さ', tb.regulatory],
            ['現場オペレーション適合度', tb.fieldFit],
            ['病院経営KPIの明確さ', tb.kpiClarity],
            ['他領域・在宅への横展開性', tb.crossDomain]
          ]
            .map(
              ([lbl, val]) => `
            <div class="axis-row">
              <div class="axis-row-head"><span>${lbl}</span><strong style="color:#0F766E;">${val}点</strong></div>
              <div class="axis-track"><div class="axis-fill" style="width:${val}%"></div></div>
            </div>`
            )
            .join('')}

          <div style="margin-top:16px;font-size:12.5px;color:#334155;background:#FFF7ED;border:1px solid #FDBA74;padding:11px 13px;border-radius:10px;">
            <strong>ポイント：</strong>${esc(need.transferReason)}
          </div>
        </section>
      </div>

      <!-- 下段：横4ステップのPoCイメージ図 -->
      <section class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <h2 style="font-size:16px;font-weight:800;color:#0F2342;">🚀 PoC（実証実験）の進め方イメージ</h2>
          <button type="button" class="btn btn-teal btn-sm" data-open-hearing="${esc(need.id)}">
            Step 1：現場ヒアリングを申し込む →
          </button>
        </div>
        <div class="poc-steps-grid">
          ${need.pocSteps
            .map(
              (st, i) => `
            <div class="poc-step-card">
              <span class="poc-step-badge">STEP ${i + 1}</span>
              <div class="poc-step-title">${esc(st.title)}</div>
              <div class="poc-step-desc">${esc(st.desc)}</div>
            </div>`
            )
            .join('')}
        </div>
      </section>
    `;
  }

  // =========================================================================
  // 描画＆イベント
  // =========================================================================
  function updateHeader() {
    document.body.className = state.persona === 'hospital' ? 'mode-hospital' : 'mode-company';
    document.querySelectorAll('.persona-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-persona') === state.persona);
    });
    const pending = state.offers.filter((o) => o.status === 'pending').length;
    const badge = document.getElementById('headerOfferBadge');
    badge.textContent = pending;
    badge.classList.toggle('hidden', pending === 0);
  }

  function render() {
    updateHeader();
    document.getElementById('mainContainer').innerHTML =
      state.persona === 'hospital' ? renderHospitalView() : renderCompanyView();
    bindViewEvents();
  }

  function bindViewEvents() {
    const root = document.getElementById('mainContainer');

    // ---------- 医療側 ----------
    root.querySelectorAll('[data-pick-scene]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncDraft();
        state.draft.scene = btn.getAttribute('data-pick-scene');
        render();
      });
    });

    root.querySelectorAll('[data-toggle-draft-tech]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncDraft();
        const tid = btn.getAttribute('data-toggle-draft-tech');
        if (state.draft.selectedTechs.has(tid)) state.draft.selectedTechs.delete(tid);
        else state.draft.selectedTechs.add(tid);
        render();
      });
    });

    const btnSample = document.getElementById('btnFillSamplePost');
    if (btnSample) {
      btnSample.addEventListener('click', () => {
        state.draft.scene = 'toilet';
        state.draft.title = 'ケアマネ引き継ぎ書類の作成で毎日残業';
        state.draft.voice = '排泄や移乗介助の細かなコツを文章にまとめるのが大変。スマホに音声で話すだけで報告書に整理してくれたら助かります。';
        state.draft.selectedTechs = new Set(inferTechTagsFromText(state.draft.title + ' ' + state.draft.voice));
        render();
        showToast('例文と技術タグを入力しました');
      });
    }

    const btnAutoTag = document.getElementById('btnAutoTagDraft');
    if (btnAutoTag) {
      btnAutoTag.addEventListener('click', () => {
        syncDraft();
        const found = inferTechTagsFromText(state.draft.title + ' ' + state.draft.voice);
        state.draft.selectedTechs = new Set(found.length ? found : ['T-MOBILE', 'T-DOCGEN']);
        render();
        showToast(`${state.draft.selectedTechs.size}個の技術タグを選びました`);
      });
    }

    const postForm = document.getElementById('hospitalPostForm');
    if (postForm) {
      postForm.addEventListener('submit', (e) => {
        e.preventDefault();
        syncDraft();
        let tags = Array.from(state.draft.selectedTechs);
        if (!tags.length) {
          tags = inferTechTagsFromText(state.draft.title + ' ' + state.draft.voice);
          if (!tags.length) tags = ['T-MOBILE', 'T-DOCGEN'];
        }
        const doms = [];
        if (tags.includes('T-SPACE') || tags.includes('T-ASSIST')) doms.push('D-ARCH');
        if (tags.includes('T-VOICE') || tags.includes('T-DOCGEN')) doms.push('D-SAAS');
        if (tags.includes('T-MOTION') || tags.includes('T-VITAL')) doms.push('D-SENSOR');
        if (tags.includes('T-NONCONTACT')) doms.push('D-IOT');
        if (!doms.length) doms.push('D-SAAS');

        state.needs.unshift({
          id: 'need-' + Date.now(),
          isMine: true,
          scene: state.draft.scene,
          title: state.draft.title.trim(),
          hospitalShort: 'あなたの投稿 ／ 回復期OT',
          stage: '回復期',
          impactStat: '工数削減見込',
          kpiTag: '残業削減・業務効率化',
          voice: state.draft.voice.trim(),
          techTags: tags,
          fitDomains: doms,
          transferBase: { regulatory: 92, fieldFit: 90, kpiClarity: 88, crossDomain: 86 },
          transferReason: '業務支援・可視化領域のため非医療機器レンジで早期PoCに着手しやすい。',
          interestCount: 0,
          interestedByCompany: false,
          hearingFee: 15000,
          simDefaults: { casesPerMonth: 30, savedHours: 1.2, hourlyWage: 3200, monthlyCost: 80000 },
          pocSteps: [
            { title: '現場ヒアリング', desc: '投稿OTへ詳細業務を確認' },
            { title: 'トライアル設計', desc: '非医療機器レンジで合意' },
            { title: '1ヶ月テスト', desc: '現場5〜10名で削減計測' },
            { title: '病院へ本導入', desc: '定量効果で経営層へ提案' }
          ]
        });

        state.draft = { scene: 'house', title: '', voice: '', selectedTechs: new Set() };
        render();
        showToast('課題をアップしました！企業側画面にも即反映されています');
      });
    }

    root.querySelectorAll('[data-accept-offer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const offer = state.offers.find((o) => o.id === btn.getAttribute('data-accept-offer'));
        if (!offer) return;
        offer.status = 'accepted';
        render();
        showToast(`承諾しました！（謝礼 ¥${offer.fee.toLocaleString()} 確定）`);
      });
    });

    // ---------- 企業側 ----------
    const searchEl = document.getElementById('compSearchInput');
    if (searchEl) {
      searchEl.addEventListener('compositionstart', () => { isComposing = true; });
      searchEl.addEventListener('compositionend', (e) => {
        isComposing = false;
        state.companyQuery.text = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const next = document.getElementById('compSearchInput');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
      searchEl.addEventListener('input', (e) => {
        state.companyQuery.text = e.target.value;
        if (isComposing) return;
        const pos = e.target.selectionStart;
        render();
        const next = document.getElementById('compSearchInput');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
    }

    const btnClear = document.getElementById('btnClearSearch');
    if (btnClear) {
      btnClear.addEventListener('click', () => {
        state.companyQuery.text = '';
        state.companyQuery.selectedDomains.clear();
        state.companyQuery.selectedTechs.clear();
        render();
      });
    }

    // 3モード切替（既存製品 / 技術シーズ / 得意分野・課題から探す）
    root.querySelectorAll('[data-entry-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-entry-mode');
        state.entryMode = nextMode;
        if (nextMode === 'product') {
          state.companyQuery.text = '介護施設向け 音声入力AIサマリー・多職種共有SaaS';
          state.companyQuery.industry = '介護・福祉';
          state.companyQuery.selectedDomains = new Set(['D-SAAS']);
          state.companyQuery.selectedTechs = new Set(['T-VOICE', 'T-DOCGEN', 'T-REMOTE', 'T-MOBILE']);
        } else if (nextMode === 'seed') {
          state.companyQuery.text = 'スマホ動画からの3D空間自動計測・間取り図生成技術';
          state.companyQuery.maturity = '他業界で実用化済';
          state.companyQuery.selectedDomains = new Set(['D-ARCH']);
          state.companyQuery.selectedTechs = new Set(['T-SPACE', 'T-DOCGEN', 'T-MOBILE']);
        } else {
          state.companyQuery.text = '';
          state.companyQuery.selectedTechs.clear();
          state.companyQuery.selectedDomains = new Set(['D-ARCH']);
        }
        render();
      });
    });

    const indSel = document.getElementById('compIndustrySelect');
    if (indSel) {
      indSel.addEventListener('change', (e) => {
        state.companyQuery.industry = e.target.value;
        render();
      });
    }

    const matSel = document.getElementById('compMaturitySelect');
    if (matSel) {
      matSel.addEventListener('change', (e) => {
        state.companyQuery.maturity = e.target.value;
        render();
      });
    }

    const btnExtract = document.getElementById('btnAutoExtract');
    if (btnExtract) {
      btnExtract.addEventListener('click', () => {
        const found = inferTechTagsFromText(state.companyQuery.text);
        if (found.length) {
          state.companyQuery.selectedTechs = new Set(found);
          const doms = new Set();
          if (found.includes('T-SPACE') || found.includes('T-ASSIST')) doms.add('D-ARCH');
          if (found.includes('T-VOICE') || found.includes('T-DOCGEN')) doms.add('D-SAAS');
          if (found.includes('T-MOTION') || found.includes('T-VITAL')) doms.add('D-SENSOR');
          if (found.includes('T-NONCONTACT')) doms.add('D-IOT');
          if (doms.size) state.companyQuery.selectedDomains = doms;
          render();
          showToast(`入力から ${found.length} 個の技術ラベルを抽出し、マッチ順に更新しました！`);
        } else {
          showToast('下の技術ラベルから近いものをクリックして選んでください');
        }
      });
    }

    root.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = btn.getAttribute('data-preset');
        if (p === 'prod-saas') {
          state.companyQuery.text = '介護施設向け 音声入力AIサマリー・多職種共有SaaS';
          state.companyQuery.industry = '介護・福祉';
          state.companyQuery.selectedDomains = new Set(['D-SAAS']);
          state.companyQuery.selectedTechs = new Set(['T-VOICE', 'T-DOCGEN', 'T-REMOTE', 'T-MOBILE']);
        } else if (p === 'prod-iot') {
          state.companyQuery.text = 'カメラレス非接触ミリ波バイタル＆転倒見守りセンサー';
          state.companyQuery.industry = '製造・セキュリティ';
          state.companyQuery.selectedDomains = new Set(['D-IOT']);
          state.companyQuery.selectedTechs = new Set(['T-NONCONTACT', 'T-VITAL', 'T-REMOTE']);
        } else if (p === 'seed-3d') {
          state.companyQuery.text = 'スマホ動画からの3D空間自動計測・間取り図生成技術';
          state.companyQuery.maturity = '他業界で実用化済';
          state.companyQuery.selectedDomains = new Set(['D-ARCH']);
          state.companyQuery.selectedTechs = new Set(['T-SPACE', 'T-DOCGEN', 'T-MOBILE']);
        } else if (p === 'seed-imu') {
          state.companyQuery.text = '靴装着型15g超軽量ウェアラブル歩行・姿勢解析センサー';
          state.companyQuery.maturity = 'モジュール提供可';
          state.companyQuery.selectedDomains = new Set(['D-SENSOR']);
          state.companyQuery.selectedTechs = new Set(['T-MOTION', 'T-PREDICT', 'T-MOBILE']);
        } else if (p === 'seed-sound') {
          state.companyQuery.text = '工場設備の異音検知AIアルゴリズム（微細音響分離）';
          state.companyQuery.maturity = '研究・プロトタイプ';
          state.companyQuery.selectedDomains = new Set(['D-SENSOR']);
          state.companyQuery.selectedTechs = new Set(['T-VITAL', 'T-PREDICT']);
        }
        render();
        showToast('入力例をセットし、該当する技術ラベルとマッチ順位を更新しました');
      });
    });

    root.querySelectorAll('[data-toggle-comp-tech]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-toggle-comp-tech');
        if (state.companyQuery.selectedTechs.has(id)) state.companyQuery.selectedTechs.delete(id);
        else state.companyQuery.selectedTechs.add(id);
        render();
      });
    });

    root.querySelectorAll('[data-toggle-comp-domain]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-toggle-comp-domain');
        if (state.companyQuery.selectedDomains.has(id)) state.companyQuery.selectedDomains.delete(id);
        else state.companyQuery.selectedDomains.add(id);
        render();
      });
    });

    root.querySelectorAll('[data-toggle-interest]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const need = state.needs.find((n) => n.id === btn.getAttribute('data-toggle-interest'));
        if (!need) return;
        if (!need.interestedByCompany) {
          need.interestedByCompany = true;
          need.interestCount += 1;
          state.offers.unshift({
            id: 'offer-' + Date.now(),
            needId: need.id,
            needTitle: need.title,
            companyName: '株式会社サンプルテック 新規事業部',
            type: 'interest',
            fee: need.hearingFee,
            duration: 'オンライン 45分',
            message: '「気になる！」が届きました。ぜひ詳細をお伺いしたいです。',
            status: 'pending',
            createdAt: 'たった今'
          });
          showToast('「気になる！」を送りました（医療側の受信箱に反映）');
        } else {
          need.interestedByCompany = false;
          need.interestCount = Math.max(0, need.interestCount - 1);
        }
        render();
      });
    });

    root.querySelectorAll('[data-open-detail]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-toggle-interest]')) return;
        const nid = el.getAttribute('data-open-detail');
        const need = state.needs.find((n) => n.id === nid);
        if (need) {
          state.activeNeedId = need.id;
          state.simValues = Object.assign({}, need.simDefaults);
          state.companyView = 'detail';
          render();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    });

    const btnBack = document.getElementById('btnBackToList');
    if (btnBack) {
      btnBack.addEventListener('click', () => {
        state.companyView = 'list';
        render();
      });
    }

    root.querySelectorAll('[data-open-hearing]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const need = state.needs.find((n) => n.id === btn.getAttribute('data-open-hearing'));
        if (!need) return;
        document.getElementById('hearingNeedId').value = need.id;
        document.getElementById('hearingModalNeedTitle').textContent = need.title;
        document.getElementById('hearingFee').value = String(need.hearingFee);
        document.getElementById('hearingMessage').value = `「${state.companyQuery.text || '保有技術'}」の転用可能性を探っており、現場のリアルな業務フローをぜひお伺いしたいです。`;
        openModal('hearingModal');
      });
    });

    [
      ['rngCases', 'casesPerMonth', Number],
      ['rngSaved', 'savedHours', parseFloat],
      ['rngCost', 'monthlyCost', Number]
    ].forEach(([id, key, parser]) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', (e) => {
          state.simValues[key] = parser(e.target.value);
          updateRoiDOM();
        });
      }
    });
  }

  function syncDraft() {
    const t = document.getElementById('draftTitle');
    const v = document.getElementById('draftVoice');
    if (t) state.draft.title = t.value;
    if (v) state.draft.voice = v.value;
  }

  function updateRoiDOM() {
    const s = state.simValues;
    const annualHours = Math.round(s.casesPerMonth * s.savedHours * 12);
    const annualCostSave = Math.round(annualHours * s.hourlyWage);
    const annualRevUpside = Math.round(annualHours * 3 * 0.6 * 1850);
    const totalBenefit = annualCostSave + annualRevUpside;
    const annualFee = s.monthlyCost * 12;
    const roi = annualFee > 0 ? Math.round(((totalBenefit - annualFee) / annualFee) * 100) : 0;
    const costShare = totalBenefit > 0 ? Math.round((annualCostSave / totalBenefit) * 100) : 50;

    document.getElementById('valCases').textContent = `${s.casesPerMonth} 件`;
    document.getElementById('valSaved').textContent = `${s.savedHours.toFixed(1)} 時間`;
    document.getElementById('valCost').textContent = `${(s.monthlyCost / 10000).toFixed(1)} 万円`;
    document.getElementById('outRoiBadge').textContent = `推定ROI ${roi}%`;
    document.getElementById('outTotal').innerHTML = `約 ${Math.round(totalBenefit / 10000).toLocaleString()} 万円 <span style="font-size:13px;color:#CBD5E1;">/ 年</span>`;
    document.getElementById('barCost').style.width = `${costShare}%`;
    document.getElementById('barRev').style.width = `${100 - costShare}%`;
    document.getElementById('outCostLeg').textContent = `■ 人件費削減：${Math.round(annualCostSave / 10000).toLocaleString()}万円`;
    document.getElementById('outRevLeg').textContent = `■ 余力のリハ増収：${Math.round(annualRevUpside / 10000).toLocaleString()}万円`;
  }

  function init() {
    document.querySelectorAll('.persona-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.persona = btn.getAttribute('data-persona');
        state.companyView = 'list';
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    document.addEventListener('click', (e) => {
      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) closeModal(closeBtn.getAttribute('data-close-modal'));
      if (e.target.classList.contains('modal-backdrop')) e.target.classList.add('hidden');
    });

    document.getElementById('hearingForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const needId = document.getElementById('hearingNeedId').value;
      const need = state.needs.find((n) => n.id === needId);
      state.offers.unshift({
        id: 'offer-' + Date.now(),
        needId,
        needTitle: need ? need.title : '現場課題',
        companyName: document.getElementById('hearingCompanyName').value.trim(),
        type: 'hearing',
        fee: Number(document.getElementById('hearingFee').value),
        duration: document.getElementById('hearingDuration').value,
        message: document.getElementById('hearingMessage').value.trim(),
        status: 'pending',
        createdAt: 'たった今'
      });
      if (need && !need.interestedByCompany) {
        need.interestedByCompany = true;
        need.interestCount += 1;
      }
      closeModal('hearingModal');
      render();
      showToast('ヒアリング依頼を送信しました！（医療側の受信箱に届きました）');
    });

    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
