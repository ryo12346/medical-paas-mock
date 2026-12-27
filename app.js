/**
 * RehabBridge（仮称）v3 — 医療現場向け / 企業向け 分離型シンプルPaaSモック
 */

(function () {
  'use strict';

  const state = {
    persona: 'hospital', // 'hospital' | 'company'
    companyTab: 'search', // 'search' | 'poc'
    needs: JSON.parse(JSON.stringify(window.INITIAL_NEEDS)),
    offers: JSON.parse(JSON.stringify(window.INITIAL_OFFERS)),

    // 医療側：新規投稿フォーム状態
    draft: {
      scene: 'house',
      title: '',
      voice: '',
      stage: '回復期',
      selectedTechs: new Set()
    },

    // 企業側：自社プロファイル・検索条件（マッチ度計算に使用）
    companyQuery: {
      seedText: 'スマホ撮影による3D空間計測・図面自動生成技術',
      keyword: '',
      selectedDomains: new Set(['D-ARCH']),
      selectedTechs: new Set(['T-SPACE', 'T-DOCGEN', 'T-MOBILE'])
    },

    // 企業側：試算・PoC画面で選択中の課題
    activePocNeedId: 'need-1',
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
    return window.TECH_TAGS.find((t) => t.id === id) || { id, name: id, hint: '' };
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
    document.getElementById(id).classList.remove('hidden');
  }

  function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
  }

  // 文章から技術ラベルを自動推定（医療側の「おまかせ自動タグ付け」＆企業側の入力テキスト解析）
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

  // 企業入力条件 × 医療課題のマッチ度＆転用可能性（独自基準）算出
  function evaluateNeedForCompany(need) {
    const q = state.companyQuery;
    const inferredFromSeed = inferTechTagsFromText(q.seedText);
    const activeTechs = new Set([...q.selectedTechs, ...inferredFromSeed]);
    const activeDomains = q.selectedDomains;

    // 1. 技術ラベル一致
    const hitTechs = (need.techTags || []).filter((t) => activeTechs.has(t));
    let techScore = 0;
    if (activeTechs.size > 0 && need.techTags.length > 0) {
      const needCov = hitTechs.length / need.techTags.length;
      const compCov = hitTechs.length / activeTechs.size;
      techScore = Math.round((needCov * 0.65 + compCov * 0.35) * 100);
    } else {
      techScore = 50; // 未指定時はフラット
    }

    // 2. 得意分野一致ボーナス
    const domainHit = (need.fitDomains || []).some((d) => activeDomains.has(d));
    const domainScore = activeDomains.size === 0 ? 50 : domainHit ? 100 : 25;

    // 3. マッチ度総合（技術65% + 得意分野35%）
    let matchPct = Math.round(techScore * 0.65 + domainScore * 0.35);
    if (activeTechs.size > 0 && hitTechs.length === 0 && !domainHit) {
      matchPct = Math.min(matchPct, 28);
    }

    // 4. 独自基準「転用可能性」スコア（4軸平均）
    const tb = need.transferBase || { regulatory: 80, fieldFit: 80, kpiClarity: 80, crossDomain: 80 };
    const transferScore = Math.round((tb.regulatory + tb.fieldFit + tb.kpiClarity + tb.crossDomain) / 4);
    let transferRank = 'B';
    let transferText = '条件整理で転用可';
    if (transferScore >= 88) {
      transferRank = 'S';
      transferText = '転用しやすい';
    } else if (transferScore >= 78) {
      transferRank = 'A';
      transferText = '有望な転用先';
    }

    // 並び替え用総合点
    const sortScore = matchPct * 0.72 + transferScore * 0.28;

    return {
      matchPct,
      transferScore,
      transferRank,
      transferText,
      hitTechs,
      domainHit,
      sortScore
    };
  }

  // =========================================================================
  // 🏥 医療・リハ現場向け画面（シンプル投稿 ＋ 企業からのヒアリング謝礼）
  // =========================================================================
  function renderHospitalView() {
    const pendingOffers = state.offers.filter((o) => o.status === 'pending');
    const acceptedOffers = state.offers.filter((o) => o.status === 'accepted');
    const confirmedReward = acceptedOffers.reduce((sum, o) => sum + o.fee, 0);
    const pendingReward = pendingOffers.reduce((sum, o) => sum + o.fee, 0);
    const myNeeds = state.needs.filter((n) => n.isMine);

    return `
      <!-- 医療現場向けヒーロー（目的と報酬が一目でわかる） -->
      <section class="hero-strip hero-hospital">
        <div>
          <div class="hero-kicker">🏥 医療・リハビリ現場の方専用ページ</div>
          <h1 class="hero-title">日々の「現場の困りごと」を投稿するだけで、企業からヒアリング謝礼が届きます</h1>
          <p class="hero-desc">
            難しいビジネス用語は不要です。日々の業務で感じる負担や工夫をそのまま投稿すると、関心を持った企業から「気になる！」やオンラインヒアリング依頼が届きます。
          </p>
        </div>
        <div class="reward-summary-box">
          <div class="reward-label">確定済みのヒアリング謝礼</div>
          <div class="reward-amount">¥${confirmedReward.toLocaleString()}</div>
          <div class="reward-sub">未承諾のオファー：${pendingOffers.length}件（＋¥${pendingReward.toLocaleString()}見込）</div>
        </div>
      </section>

      <div class="hospital-grid">
        <!-- 左：かんたん課題投稿カード -->
        <section class="card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:4px;">
            <h2 class="section-heading">現場の課題・困りごとをアップする</h2>
            <button type="button" class="btn-link-soft" id="btnFillSamplePost">例文を入れて試す</button>
          </div>
          <p class="section-sub">30秒で投稿できます。匿名で公開され、病院名や個人名は企業に開示されません。</p>

          <form id="hospitalPostForm">
            <div class="form-group">
              <label>1. どの場面の困りごとですか？</label>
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
              <label for="draftTitle">2. 困っていること（ひとこと見出し） <span class="req">*</span></label>
              <input type="text" id="draftTitle" required value="${esc(state.draft.title)}"
                     placeholder="例：退院前の家屋調査で、図面づくりに毎回3時間かかって残業になる" />
            </div>

            <div class="form-group">
              <label for="draftVoice">3. 現場での具体的な状況や「こうなったら助かる」 <span class="req">*</span></label>
              <textarea id="draftVoice" rows="3" required
                        placeholder="例：メジャーで手計測して写真を整理するのが大変。スマホで撮るだけで寸法や報告書が自動で出たら、患者さんと向き合う時間が増えるのに…">${esc(state.draft.voice)}</textarea>
            </div>

            <div class="form-group">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
                <label style="margin-bottom:0;">4. 関連しそうな技術イメージ（任意・企業とのマッチ精度UP）</label>
                <button type="button" class="btn-link-soft" id="btnAutoTagDraft">✨ 文章からおまかせ選択</button>
              </div>
              <div class="tag-cloud">
                ${window.TECH_TAGS.map((t) => {
                  const active = state.draft.selectedTechs.has(t.id);
                  return `
                    <button type="button" class="tag-toggle ${active ? 'active' : ''}" data-toggle-draft-tech="${t.id}" title="${esc(t.hint)}">
                      ${active ? '✓ ' : ''}${esc(t.name)}
                    </button>`;
                }).join('')}
              </div>
            </div>

            <button type="submit" class="btn btn-primary" style="width:100%;padding:12px;">
              この現場課題をアップする
            </button>
          </form>
        </section>

        <!-- 右：企業からの「気になる！・ヒアリング依頼」受信箱 -->
        <section class="card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
            <h2 class="section-heading">企業からのアクション・ヒアリング依頼</h2>
            <span class="badge badge-orange">新着 ${pendingOffers.length}件</span>
          </div>
          <p class="section-sub">あなたの投稿を見た企業からの「気になる！」や謝礼付きヒアリング依頼が届きます。</p>

          <div class="offer-list">
            ${state.offers
              .map(
                (offer) => `
              <div class="offer-card ${offer.status}">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
                  <div style="display:flex;align-items:center;gap:6px;">
                    ${
                      offer.type === 'hearing'
                        ? '<span class="badge badge-orange">💬 ヒアリング依頼</span>'
                        : '<span class="badge badge-blue">👀 気になる！</span>'
                    }
                    <span style="font-size:11.5px;color:#64748B;">${esc(offer.createdAt)}</span>
                  </div>
                  <span class="offer-fee-pill">謝礼 ¥${offer.fee.toLocaleString()}</span>
                </div>

                <div style="font-size:14px;font-weight:800;color:#0F2342;margin-bottom:3px;">
                  ${esc(offer.companyName)}
                </div>
                <div style="font-size:11.5px;color:#475569;margin-bottom:8px;">
                  対象投稿：「${esc(offer.needTitle.slice(0, 32))}${offer.needTitle.length > 32 ? '…' : ''}」
                </div>
                <p style="font-size:12.5px;color:#334155;background:#F8FAFC;padding:9px 11px;border-radius:8px;margin-bottom:10px;">
                  ${esc(offer.message)}
                </p>

                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span style="font-size:12px;color:#64748B;">形式：${esc(offer.duration)}</span>
                  ${
                    offer.status === 'accepted'
                      ? '<span class="badge badge-green">✓ 承諾済み（謝礼確定）</span>'
                      : `<button class="btn btn-orange btn-sm" data-accept-offer="${esc(offer.id)}">ヒアリングを承諾する</button>`
                  }
                </div>
              </div>`
              )
              .join('')}
          </div>
        </section>
      </div>

      <!-- 下部：自分がアップした課題一覧 -->
      <section class="my-posts-section">
        <h2 class="section-heading" style="margin-bottom:12px;">あなたがアップした現場課題（${myNeeds.length}件）</h2>
        <div class="my-posts-grid">
          ${myNeeds
            .map((n) => {
              const sc = getScene(n.scene);
              return `
                <div class="my-post-card">
                  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
                    <span class="badge badge-blue">${sc.icon} ${esc(sc.name)}</span>
                    <span style="font-size:12px;font-weight:700;color:#EA580C;">👀 企業からの気になる：${n.interestCount}件</span>
                  </div>
                  <div style="font-size:14.5px;font-weight:800;color:#0F2342;margin-bottom:6px;line-height:1.4;">
                    ${esc(n.title)}
                  </div>
                  <div class="tag-cloud">
                    ${(n.techTags || [])
                      .map((tid) => `<span class="tech-tag-pill">${esc(getTech(tid).name)}</span>`)
                      .join('')}
                  </div>
                </div>`;
            })
            .join('')}
        </div>
      </section>
    `;
  }

  // =========================================================================
  // 🏢 企業向け画面（得意分野×技術的側面検索 → マッチ上位表示 → 試算＆PoC）
  // =========================================================================
  function renderCompanyView() {
    const isSearch = state.companyTab === 'search';

    return `
      <!-- 企業向けヒーロー -->
      <section class="hero-strip hero-company">
        <div>
          <div class="hero-kicker">🏢 企業（新規事業・R&D・事業開発）の方専用ページ</div>
          <h1 class="hero-title">自社の得意分野・保有技術から、転用できる医療現場のリアル課題を見つける</h1>
          <p class="hero-desc">
            自社の強みや技術ラベルを入力すると、現場の困りごとが「マッチ度」と「転用可能性（独自基準）」の高い順に並びます。気になる課題へ直接ヒアリング依頼や導入試算へ進めます。
          </p>
        </div>
      </section>

      <!-- シンプルな2タブのみ -->
      <div class="company-nav-tabs">
        <button class="company-tab ${isSearch ? 'active' : ''}" data-company-tab="search">
          🔍 1. 医療現場の課題を探す・マッチ検索
        </button>
        <button class="company-tab ${!isSearch ? 'active' : ''}" data-company-tab="poc">
          📊 2. 導入効果試算 ＆ PoCイメージ
        </button>
      </div>

      ${isSearch ? renderCompanySearchTab() : renderCompanyPocTab()}
    `;
  }

  function renderCompanySearchTab() {
    const q = state.companyQuery;

    // キーワード絞り込み＆マッチ度ランキング
    const ranked = state.needs
      .filter((n) => {
        if (!q.keyword.trim()) return true;
        const kw = q.keyword.trim().toLowerCase();
        const tagNames = (n.techTags || []).map((t) => getTech(t).name).join(' ');
        return `${n.title} ${n.voice} ${n.hospitalProfile} ${tagNames}`.toLowerCase().includes(kw);
      })
      .map((need) => ({ need, evalRes: evaluateNeedForCompany(need) }))
      .sort((a, b) => b.evalRes.sortScore - a.evalRes.sortScore);

    return `
      <!-- 自社プロファイル・検索パネル（得意分野 × 技術的側面） -->
      <section class="search-panel">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
          <div style="font-size:15px;font-weight:800;color:#0F2342;">
            自社の強み・技術を入力してマッチする医療課題を上位表示
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span style="font-size:11.5px;color:#64748B;font-weight:700;">デモ用プリセット：</span>
            <button type="button" class="btn btn-outline btn-sm" data-preset="arch">🏠 空間3D計測企業</button>
            <button type="button" class="btn btn-outline btn-sm" data-preset="saas">🎙 音声記録SaaS企業</button>
            <button type="button" class="btn btn-outline btn-sm" data-preset="sensor">👟 ウェアラブル計測企業</button>
          </div>
        </div>

        <div class="search-row-top">
          <div class="form-group" style="margin-bottom:0;">
            <label for="compSeedText">自社の保有技術・既存商材（入力すると自動で技術照合されます）</label>
            <input type="text" id="compSeedText" value="${esc(q.seedText)}"
                   placeholder="例：スマホで室内を3D自動計測する技術、音声文字起こしAI、軽量歩行センサーなど" />
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label for="compKeyword">フリーワード絞り込み（任意）</label>
            <input type="text" id="compKeyword" value="${esc(q.keyword)}" placeholder="例：家屋調査、残業、浴室、嚥下..." />
          </div>
          <button type="button" class="btn btn-outline" id="btnResetCompSearch">条件クリア</button>
        </div>

        <!-- 検索軸1：企業の得意分野 -->
        <div class="filter-block">
          <div class="filter-block-label">
            <span>① 自社の得意分野・事業領域から選ぶ</span>
            <span style="font-weight:600;color:#64748B;">選択中：${q.selectedDomains.size}件</span>
          </div>
          <div class="tag-cloud">
            ${window.COMPANY_DOMAINS.map((d) => {
              const active = q.selectedDomains.has(d.id);
              return `
                <button type="button" class="tag-toggle ${active ? 'active' : ''}" data-toggle-comp-domain="${d.id}">
                  ${active ? '✓ ' : ''}${esc(d.name)}
                </button>`;
            }).join('')}
          </div>
        </div>

        <!-- 検索軸2：技術的側面ラベル -->
        <div class="filter-block">
          <div class="filter-block-label">
            <span>② 技術的側面（解決できる機能ラベル）から選ぶ</span>
            <span style="font-weight:600;color:#64748B;">選択中：${q.selectedTechs.size}件</span>
          </div>
          <div class="tag-cloud">
            ${window.TECH_TAGS.map((t) => {
              const active = q.selectedTechs.has(t.id);
              return `
                <button type="button" class="tag-toggle ${active ? 'active' : ''}" data-toggle-comp-tech="${t.id}" title="${esc(t.hint)}">
                  ${active ? '✓ ' : ''}${esc(t.name)}
                </button>`;
            }).join('')}
          </div>
        </div>
      </section>

      <!-- マッチした医療現場課題一覧 -->
      <div class="results-header">
        <div>
          <h2 class="section-heading">貴社プロファイルにマッチする医療現場ニーズ（${ranked.length}件）</h2>
          <p style="font-size:12.5px;color:#64748B;">マッチ度 × 転用可能性（独自基準）の高い順に表示しています。スコアをクリックすると内訳を確認できます。</p>
        </div>
      </div>

      <div class="need-results">
        ${ranked
          .map(({ need, evalRes }, idx) => {
            const sc = getScene(need.scene);
            const isTop = idx === 0 && evalRes.matchPct >= 65;
            return `
              <article class="need-card ${isTop ? 'top-match' : ''}">
                <div class="need-card-head">
                  <div style="flex:1;min-width:0;">
                    <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                      ${isTop ? '<span class="badge badge-orange">🏆 最有力マッチ</span>' : `<span class="badge badge-slate">順位 #${idx + 1}</span>`}
                      <span class="badge badge-teal">${sc.icon} ${esc(sc.name)}</span>
                      <span class="badge badge-slate">${esc(need.stage)}</span>
                      ${need.isMine ? '<span class="badge badge-blue">現場からの直接投稿</span>' : ''}
                    </div>
                    <h3 class="need-title">${esc(need.title)}</h3>
                    <div class="need-meta">${esc(need.hospitalProfile)}</div>
                  </div>

                  <!-- 見やすい2連スコアタイル（クリックで内訳モーダル） -->
                  <div class="match-score-box">
                    <div class="score-tile tile-match" data-open-score="${esc(need.id)}" title="クリックして内訳を見る">
                      <span class="score-tile-lbl">マッチ度</span>
                      <span class="score-tile-num">${evalRes.matchPct}%</span>
                    </div>
                    <div class="score-tile tile-transfer" data-open-score="${esc(need.id)}" title="クリックして4軸内訳を見る">
                      <span class="score-tile-lbl">転用可能性</span>
                      <span class="score-tile-num">${evalRes.transferRank} <span style="font-size:12px;">(${evalRes.transferScore})</span></span>
                    </div>
                  </div>
                </div>

                <p class="need-voice">${esc(need.voice)}</p>

                <!-- 技術ラベル（一致したものをハイライト） -->
                <div class="tag-cloud">
                  ${(need.techTags || [])
                    .map((tid) => {
                      const hit = evalRes.hitTechs.includes(tid);
                      return `<span class="tech-tag-pill ${hit ? 'hit' : ''}">${hit ? '✓ 一致：' : ''}${esc(getTech(tid).name)}</span>`;
                    })
                    .join('')}
                </div>

                <!-- 1行の経営・転用ポイント -->
                <div class="need-kpi-line">
                  <strong>💡 病院経営メリット＆転用ポイント：</strong>${esc(need.kpiSummary)} ／ ${esc(need.transferReason)}
                </div>

                <!-- スッキリした3アクション -->
                <div class="need-card-actions">
                  <button type="button" class="btn-link-soft" data-open-score="${esc(need.id)}">
                    転用可能性（独自基準）の内訳を見る
                  </button>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-sm btn-like ${need.interestedByCompany ? 'liked' : ''}" data-toggle-interest="${esc(need.id)}">
                      ${need.interestedByCompany ? '★ 気になる送信済' : '☆ 気になる！'} (${need.interestCount})
                    </button>
                    <button type="button" class="btn btn-sm btn-teal" data-open-hearing="${esc(need.id)}">
                      💬 ヒアリング依頼（¥${need.hearingFee.toLocaleString()}）
                    </button>
                    <button type="button" class="btn btn-sm btn-orange" data-open-poc="${esc(need.id)}">
                      試算・PoCイメージへ →
                    </button>
                  </div>
                </div>
              </article>`;
          })
          .join('')}
      </div>
    `;
  }

  // 企業画面②：導入効果試算＆PoCイメージ
  function renderCompanyPocTab() {
    const need = state.needs.find((n) => n.id === state.activePocNeedId) || state.needs[0];
    const evalRes = evaluateNeedForCompany(need);
    const s = state.simValues;

    const annualHours = Math.round(s.casesPerMonth * s.savedHours * 12);
    const annualCostSave = Math.round(annualHours * s.hourlyWage);
    const annualRevUpside = Math.round(annualHours * 3 * 0.6 * 1850); // 余力の60%をリハ単位転換
    const totalBenefit = annualCostSave + annualRevUpside;
    const annualFee = s.monthlyCost * 12;
    const netBenefit = totalBenefit - annualFee;
    const roi = annualFee > 0 ? Math.round((netBenefit / annualFee) * 100) : 0;

    return `
      <!-- 対象課題の切替バー -->
      <div class="card" style="margin-bottom:20px;padding:16px 22px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
        <div style="flex:1;min-width:240px;">
          <div style="font-size:11.5px;font-weight:800;color:#0F766E;margin-bottom:4px;">試算・PoC検討中の医療現場課題</div>
          <select id="pocNeedSelect" style="width:100%;max-width:620px;padding:8px 12px;border:1.5px solid #CBD5E1;border-radius:9px;font-weight:700;color:#0F2342;">
            ${state.needs
              .map(
                (n) =>
                  `<option value="${esc(n.id)}" ${n.id === need.id ? 'selected' : ''}>${getScene(n.scene).icon} ${esc(n.title)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <span class="badge badge-teal">マッチ度 ${evalRes.matchPct}%</span>
          <span class="badge badge-orange">転用可能性 ${evalRes.transferRank}（${evalRes.transferScore}点）</span>
        </div>
      </div>

      <div class="poc-two-col">
        <!-- 左：病院経営向け 導入効果・ROI試算 -->
        <section class="card">
          <h2 class="section-heading">📊 病院向け 導入効果・ROI試算</h2>
          <p class="section-sub">病院経営層に「なぜ買うべきか」を説明するための定量シミュレーションです。</p>

          <div class="slider-group">
            <div class="slider-row">
              <span>病院での対象件数（月間）</span>
              <span class="slider-val" id="valCases">${s.casesPerMonth} 件/月</span>
            </div>
            <input type="range" id="rngCases" min="5" max="100" step="1" value="${s.casesPerMonth}" />
          </div>

          <div class="slider-group">
            <div class="slider-row">
              <span>1件あたりの現場工数削減</span>
              <span class="slider-val" id="valSaved">${s.savedHours.toFixed(1)} 時間/件</span>
            </div>
            <input type="range" id="rngSaved" min="0.5" max="4.0" step="0.1" value="${s.savedHours}" />
          </div>

          <div class="slider-group">
            <div class="slider-row">
              <span>貴社サービスの想定月額料金</span>
              <span class="slider-val" id="valCost">${(s.monthlyCost / 10000).toFixed(1)} 万円/月</span>
            </div>
            <input type="range" id="rngCost" min="20000" max="250000" step="10000" value="${s.monthlyCost}" />
          </div>

          <div class="roi-dark-box">
            <div style="font-size:12px;color:#93C5FD;font-weight:700;">病院側の年間メリット試算（費用削減＋余力のリハ単位転換）</div>
            <div class="roi-big" id="outTotal">約 ${Math.round(totalBenefit / 10000).toLocaleString()} 万円 <span style="font-size:14px;color:#E2E8F0;">/ 年</span></div>
            <div style="font-size:12.5px;color:#CBD5E1;" id="outNet">
              導入費差引後の年間純メリット：<strong>${Math.round(netBenefit / 10000).toLocaleString()} 万円</strong>（推定ROI <strong>${roi}%</strong>）
            </div>
            <div class="roi-mini-grid">
              <div class="roi-mini">
                <span>現場の創出余力時間</span>
                <strong id="outHours">${annualHours.toLocaleString()} 時間/年</strong>
              </div>
              <div class="roi-mini">
                <span>人件費・残業の削減効果</span>
                <strong id="outSave">${Math.round(annualCostSave / 10000).toLocaleString()} 万円/年</strong>
              </div>
            </div>
          </div>
        </section>

        <!-- 右：PoC（実証実験）の進め方イメージ -->
        <section class="card">
          <h2 class="section-heading">🚀 PoC（実証実験）の進め方イメージ</h2>
          <p class="section-sub">病院との合意形成や院内倫理委員会の対応も含め、4ステップで伴走支援します。</p>

          <div class="poc-timeline">
            ${need.pocSteps
              .map(
                (stepText, i) => `
              <div class="poc-step-item">
                <div class="poc-step-num">${i + 1}</div>
                <div style="font-size:13px;color:#1E293B;line-height:1.5;">
                  <strong>Step ${i + 1}：</strong>${esc(stepText)}
                </div>
              </div>`
              )
              .join('')}
          </div>

          <div class="info-callout" style="margin-bottom:16px;">
            <strong>🏥 病院導入の壁（倫理審査・合意形成）もサポート</strong><br/>
            「医療機器に該当しないPoC範囲の設計」や「病院経営層へのROI稟議資料作成」まで、元医療専門職×事業開発チームが間に入って伴走します。
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-teal" style="flex:1;" data-open-hearing="${esc(need.id)}">
              まずはこの現場へヒアリング依頼を送る
            </button>
            <button type="button" class="btn btn-outline" data-company-tab="search">
              検索一覧へ戻る
            </button>
          </div>
        </section>
      </div>
    `;
  }

  // 転用可能性（独自基準）詳細モーダル
  function openScoreDetailModal(needId) {
    const need = state.needs.find((n) => n.id === needId);
    if (!need) return;
    const evalRes = evaluateNeedForCompany(need);
    const tb = need.transferBase;

    document.getElementById('scoreModalTitle').textContent = `マッチ度 ${evalRes.matchPct}% ／ 転用可能性 ${evalRes.transferRank}（${evalRes.transferScore}点）`;
    document.getElementById('scoreModalSub').textContent = need.title;

    const axes = [
      { label: '① 規制・薬機ハードルの低さ（非医療機器レンジ適合）', val: tb.regulatory },
      { label: '② 現場オペレーション適合度（スマホ完結・導入負荷の低さ）', val: tb.fieldFit },
      { label: '③ 病院経営KPIへの接続力（残業削減・単位数増などROI明確性）', val: tb.kpiClarity },
      { label: '④ 他生活領域・在宅介護への横展開ポテンシャル', val: tb.crossDomain }
    ];

    document.getElementById('scoreModalBody').innerHTML = `
      <p style="font-size:13px;color:#334155;margin-bottom:16px;">
        単なるキーワード一致ではなく、<strong>「異業種技術を本当に病院リハ現場へ導入・事業化できるか」</strong>を4つの独自基準で評価しています。
      </p>
      ${axes
        .map(
          (a) => `
        <div class="axis-row">
          <div class="axis-row-head">
            <span>${esc(a.label)}</span>
            <strong style="color:#0F766E;">${a.val} / 100</strong>
          </div>
          <div class="axis-track"><div class="axis-fill" style="width:${a.val}%"></div></div>
        </div>`
        )
        .join('')}
      <div class="need-kpi-line" style="margin-top:16px;margin-bottom:0;">
        <strong>🧭 転用所見：</strong>${esc(need.transferReason)}
      </div>
    `;

    openModal('scoreModal');
  }

  // =========================================================================
  // 全体レンダリング＆イベント接続
  // =========================================================================
  function updateHeader() {
    document.body.className = state.persona === 'hospital' ? 'mode-hospital' : 'mode-company';
    document.querySelectorAll('.persona-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-persona') === state.persona);
    });
    const pendingCount = state.offers.filter((o) => o.status === 'pending').length;
    const badge = document.getElementById('headerOfferBadge');
    badge.textContent = pendingCount;
    badge.classList.toggle('hidden', pendingCount === 0);
  }

  function render() {
    updateHeader();
    const container = document.getElementById('mainContainer');
    container.innerHTML = state.persona === 'hospital' ? renderHospitalView() : renderCompanyView();
    bindViewEvents();
  }

  function bindViewEvents() {
    const root = document.getElementById('mainContainer');

    // ---------- 医療側イベント ----------
    root.querySelectorAll('[data-pick-scene]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.draft.scene = btn.getAttribute('data-pick-scene');
        syncDraftInputs();
        render();
      });
    });

    root.querySelectorAll('[data-toggle-draft-tech]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncDraftInputs();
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
        state.draft.title = '退院時のケアマネ引き継ぎ書類づくりが毎日1時間以上の残業になっている';
        state.draft.voice = '排泄や移乗介助の細かなコツを文章にまとめるのが大変です。スマホに音声で話すだけで報告書や連携サマリーに自動整理してくれたら助かります。';
        state.draft.selectedTechs = new Set(inferTechTagsFromText(state.draft.title + ' ' + state.draft.voice));
        render();
        showToast('現場課題の例文と技術タグを入力しました');
      });
    }

    const btnAutoTag = document.getElementById('btnAutoTagDraft');
    if (btnAutoTag) {
      btnAutoTag.addEventListener('click', () => {
        syncDraftInputs();
        const inferred = inferTechTagsFromText(state.draft.title + ' ' + state.draft.voice);
        state.draft.selectedTechs = new Set(inferred.length ? inferred : ['T-MOBILE', 'T-DOCGEN']);
        render();
        showToast(`文章から ${state.draft.selectedTechs.size} 個の技術タグを自動選択しました`);
      });
    }

    const postForm = document.getElementById('hospitalPostForm');
    if (postForm) {
      postForm.addEventListener('submit', (e) => {
        e.preventDefault();
        syncDraftInputs();
        let tags = Array.from(state.draft.selectedTechs);
        if (tags.length === 0) {
          tags = inferTechTagsFromText(state.draft.title + ' ' + state.draft.voice);
          if (tags.length === 0) tags = ['T-MOBILE', 'T-DOCGEN'];
        }

        const domainGuess = [];
        if (tags.includes('T-SPACE') || tags.includes('T-ASSIST')) domainGuess.push('D-ARCH');
        if (tags.includes('T-VOICE') || tags.includes('T-DOCGEN')) domainGuess.push('D-SAAS');
        if (tags.includes('T-MOTION') || tags.includes('T-VITAL')) domainGuess.push('D-SENSOR');
        if (tags.includes('T-NONCONTACT')) domainGuess.push('D-IOT');
        if (domainGuess.length === 0) domainGuess.push('D-SAAS');

        state.needs.unshift({
          id: 'need-' + Date.now(),
          isMine: true,
          scene: state.draft.scene,
          title: state.draft.title.trim(),
          hospitalProfile: 'あなたの投稿（回復期リハ病院 ／ 作業療法士）',
          stage: state.draft.stage,
          voice: state.draft.voice.trim(),
          techTags: tags,
          fitDomains: domainGuess,
          kpiSummary: '現場の業務負荷削減（残業・人件費抑制）および患者介入時間の確保',
          transferBase: { regulatory: 92, fieldFit: 90, kpiClarity: 88, crossDomain: 86 },
          transferReason: '業務支援・可視化領域のため非医療機器レンジで早期PoCに着手しやすく、他施設への横展開性も高い。',
          interestCount: 0,
          interestedByCompany: false,
          hearingFee: 15000,
          simDefaults: { casesPerMonth: 30, savedHours: 1.2, hourlyWage: 3200, monthlyCost: 80000 },
          pocSteps: [
            '投稿者（現場OT）への詳細オンラインヒアリング（60分）',
            '非医療機器レンジの確認および病院内での小規模トライアル設計',
            '現場スタッフ5〜10名での1ヶ月テスト導入と削減時間計測',
            '定量効果レポートをもとに病院経営層へ正式導入提案'
          ]
        });

        state.draft = { scene: 'house', title: '', voice: '', stage: '回復期', selectedTechs: new Set() };
        render();
        showToast('現場課題をアップしました！企業側の検索画面にも即座に反映されています');
      });
    }

    root.querySelectorAll('[data-accept-offer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const oid = btn.getAttribute('data-accept-offer');
        const offer = state.offers.find((o) => o.id === oid);
        if (!offer) return;
        offer.status = 'accepted';
        render();
        showToast(`ヒアリングを承諾しました！（謝礼 ¥${offer.fee.toLocaleString()} が確定）`);
      });
    });

    // ---------- 企業側イベント ----------
    root.querySelectorAll('[data-company-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.companyTab = btn.getAttribute('data-company-tab');
        render();
      });
    });

    // デモ用企業プリセット
    root.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = btn.getAttribute('data-preset');
        if (p === 'arch') {
          state.companyQuery.seedText = 'スマホ撮影による3D空間計測・図面自動生成技術';
          state.companyQuery.selectedDomains = new Set(['D-ARCH']);
          state.companyQuery.selectedTechs = new Set(['T-SPACE', 'T-DOCGEN', 'T-MOBILE']);
        } else if (p === 'saas') {
          state.companyQuery.seedText = '介護・医療向け 音声入力AIサマリー・多職種共有SaaS';
          state.companyQuery.selectedDomains = new Set(['D-SAAS']);
          state.companyQuery.selectedTechs = new Set(['T-VOICE', 'T-DOCGEN', 'T-REMOTE', 'T-MOBILE']);
        } else if (p === 'sensor') {
          state.companyQuery.seedText = '超軽量ウェアラブル歩行解析センサー・姿勢定量化AI';
          state.companyQuery.selectedDomains = new Set(['D-SENSOR']);
          state.companyQuery.selectedTechs = new Set(['T-MOTION', 'T-PREDICT', 'T-MOBILE']);
        }
        state.companyQuery.keyword = '';
        render();
        showToast('企業プロファイルを切り替え、マッチ度の高い順に並び替えました');
      });
    });

    const seedInput = document.getElementById('compSeedText');
    if (seedInput) {
      seedInput.addEventListener('compositionstart', () => { isComposing = true; });
      seedInput.addEventListener('compositionend', (e) => {
        isComposing = false;
        state.companyQuery.seedText = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const next = document.getElementById('compSeedText');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
      seedInput.addEventListener('input', (e) => {
        state.companyQuery.seedText = e.target.value;
        if (isComposing) return;
        const pos = e.target.selectionStart;
        render();
        const next = document.getElementById('compSeedText');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
    }

    const kwInput = document.getElementById('compKeyword');
    if (kwInput) {
      kwInput.addEventListener('compositionstart', () => { isComposing = true; });
      kwInput.addEventListener('compositionend', (e) => {
        isComposing = false;
        state.companyQuery.keyword = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const next = document.getElementById('compKeyword');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
      kwInput.addEventListener('input', (e) => {
        state.companyQuery.keyword = e.target.value;
        if (isComposing) return;
        const pos = e.target.selectionStart;
        render();
        const next = document.getElementById('compKeyword');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
    }

    const btnResetComp = document.getElementById('btnResetCompSearch');
    if (btnResetComp) {
      btnResetComp.addEventListener('click', () => {
        state.companyQuery.seedText = '';
        state.companyQuery.keyword = '';
        state.companyQuery.selectedDomains.clear();
        state.companyQuery.selectedTechs.clear();
        render();
      });
    }

    root.querySelectorAll('[data-toggle-comp-domain]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-toggle-comp-domain');
        if (state.companyQuery.selectedDomains.has(id)) state.companyQuery.selectedDomains.delete(id);
        else state.companyQuery.selectedDomains.add(id);
        render();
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

    // スコア詳細モーダル
    root.querySelectorAll('[data-open-score]').forEach((el) => {
      el.addEventListener('click', () => openScoreDetailModal(el.getAttribute('data-open-score')));
    });

    // 「☆ 気になる！」送信（医療側受信箱にも通知を追加）
    root.querySelectorAll('[data-toggle-interest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nid = btn.getAttribute('data-toggle-interest');
        const need = state.needs.find((n) => n.id === nid);
        if (!need) return;
        if (!need.interestedByCompany) {
          need.interestedByCompany = true;
          need.interestCount += 1;
          state.offers.unshift({
            id: 'offer-' + Date.now(),
            needId: need.id,
            needTitle: need.title,
            companyName: '株式会社サンプルテック 新規事業開発部',
            type: 'interest',
            fee: need.hearingFee,
            duration: 'オンライン 45分',
            message: `「気になる！」が届きました（保有技術：${state.companyQuery.seedText || '医療転用検討中'}）。ぜひ一度お話を伺いたいです。`,
            status: 'pending',
            createdAt: 'たった今'
          });
          showToast('「気になる！」を送りました（医療現場側の受信箱に届きました）');
        } else {
          need.interestedByCompany = false;
          need.interestCount = Math.max(0, need.interestCount - 1);
        }
        render();
      });
    });

    // ヒアリング依頼モーダルを開く
    root.querySelectorAll('[data-open-hearing]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nid = btn.getAttribute('data-open-hearing');
        const need = state.needs.find((n) => n.id === nid);
        if (!need) return;
        document.getElementById('hearingNeedId').value = need.id;
        document.getElementById('hearingModalNeedTitle').textContent = `対象課題：${need.title}`;
        document.getElementById('hearingFee').value = String(need.hearingFee);
        document.getElementById('hearingMessage').value = `弊社では「${state.companyQuery.seedText || '保有技術'}」の医療現場への転用を検討しています。実際の業務フローや課題感について、ぜひ現場のリアルなお声を伺えないでしょうか。`;
        openModal('hearingModal');
      });
    });

    // 試算・PoCイメージへ進む
    root.querySelectorAll('[data-open-poc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nid = btn.getAttribute('data-open-poc');
        const need = state.needs.find((n) => n.id === nid);
        if (need) {
          state.activePocNeedId = need.id;
          state.simValues = Object.assign({}, need.simDefaults);
        }
        state.companyTab = 'poc';
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    // PoC画面の対象課題切替＆スライダー
    const pocSelect = document.getElementById('pocNeedSelect');
    if (pocSelect) {
      pocSelect.addEventListener('change', (e) => {
        const need = state.needs.find((n) => n.id === e.target.value);
        if (need) {
          state.activePocNeedId = need.id;
          state.simValues = Object.assign({}, need.simDefaults);
          render();
        }
      });
    }

    [
      ['rngCases', 'casesPerMonth', Number],
      ['rngSaved', 'savedHours', parseFloat],
      ['rngCost', 'monthlyCost', Number]
    ].forEach(([id, key, parser]) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', (e) => {
          state.simValues[key] = parser(e.target.value);
          updatePocSimDOM();
        });
      }
    });
  }

  function syncDraftInputs() {
    const t = document.getElementById('draftTitle');
    const v = document.getElementById('draftVoice');
    if (t) state.draft.title = t.value;
    if (v) state.draft.voice = v.value;
  }

  function updatePocSimDOM() {
    const s = state.simValues;
    const annualHours = Math.round(s.casesPerMonth * s.savedHours * 12);
    const annualCostSave = Math.round(annualHours * s.hourlyWage);
    const annualRevUpside = Math.round(annualHours * 3 * 0.6 * 1850);
    const totalBenefit = annualCostSave + annualRevUpside;
    const annualFee = s.monthlyCost * 12;
    const netBenefit = totalBenefit - annualFee;
    const roi = annualFee > 0 ? Math.round((netBenefit / annualFee) * 100) : 0;

    document.getElementById('valCases').textContent = `${s.casesPerMonth} 件/月`;
    document.getElementById('valSaved').textContent = `${s.savedHours.toFixed(1)} 時間/件`;
    document.getElementById('valCost').textContent = `${(s.monthlyCost / 10000).toFixed(1)} 万円/月`;
    document.getElementById('outTotal').innerHTML = `約 ${Math.round(totalBenefit / 10000).toLocaleString()} 万円 <span style="font-size:14px;color:#E2E8F0;">/ 年</span>`;
    document.getElementById('outNet').innerHTML = `導入費差引後の年間純メリット：<strong>${Math.round(netBenefit / 10000).toLocaleString()} 万円</strong>（推定ROI <strong>${roi}%</strong>）`;
    document.getElementById('outHours').textContent = `${annualHours.toLocaleString()} 時間/年`;
    document.getElementById('outSave').textContent = `${Math.round(annualCostSave / 10000).toLocaleString()} 万円/年`;
  }

  // =========================================================================
  // 初期化
  // =========================================================================
  function init() {
    document.querySelectorAll('.persona-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.persona = btn.getAttribute('data-persona');
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    document.addEventListener('click', (e) => {
      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) closeModal(closeBtn.getAttribute('data-close-modal'));
      if (e.target.classList.contains('modal-backdrop')) e.target.classList.add('hidden');
    });

    // ヒアリング依頼送信 → 医療側受信箱へリアルタイム反映
    document.getElementById('hearingForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const needId = document.getElementById('hearingNeedId').value;
      const need = state.needs.find((n) => n.id === needId);
      const companyName = document.getElementById('hearingCompanyName').value.trim();
      const duration = document.getElementById('hearingDuration').value;
      const fee = Number(document.getElementById('hearingFee').value);
      const message = document.getElementById('hearingMessage').value.trim();

      state.offers.unshift({
        id: 'offer-' + Date.now(),
        needId,
        needTitle: need ? need.title : '現場課題',
        companyName,
        type: 'hearing',
        fee,
        duration,
        message,
        status: 'pending',
        createdAt: 'たった今'
      });

      if (need && !need.interestedByCompany) {
        need.interestedByCompany = true;
        need.interestCount += 1;
      }

      closeModal('hearingModal');
      render();
      showToast('ヒアリング依頼を送信しました！「🏥 医療・リハ現場の方」へ切り替えると受信箱に届いています');
    });

    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
