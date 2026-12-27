/**
 * RehabBridge（仮称）データ定義 v4
 * カード一覧で「パッと見でわかる」短文タイトル＆視覚指標（アイコン・数値）へ最適化
 */

// 企業の得意分野・領域（検索軸1）
window.COMPANY_DOMAINS = [
  { id: 'D-ARCH',   icon: '🏠', name: '建築・住設' },
  { id: 'D-SENSOR', icon: '📡', name: 'センサー・計測' },
  { id: 'D-SAAS',   icon: '💻', name: 'AI・記録SaaS' },
  { id: 'D-IOT',    icon: '🛡️', name: '見守り・IoT' },
  { id: 'D-FOOD',   icon: '🍽️', name: '食品・栄養' },
  { id: 'D-HR',     icon: '🤝', name: 'HR・復職支援' }
];

// 技術的側面ラベル（検索軸2：短く読みやすいラベル名）
window.TECH_TAGS = [
  { id: 'T-SPACE',      name: '3D空間計測' },
  { id: 'T-DOCGEN',     name: '図面・書類自動生成' },
  { id: 'T-MOTION',     name: '歩行・動作解析' },
  { id: 'T-VOICE',      name: '音声入力・構造化' },
  { id: 'T-VITAL',      name: '音・異常兆候検知' },
  { id: 'T-NONCONTACT', name: '非接触見守り' },
  { id: 'T-PREDICT',    name: '予後予測AI' },
  { id: 'T-MOBILE',     name: 'スマホ完結' },
  { id: 'T-REMOTE',     name: '遠隔・多職種連携' },
  { id: 'T-ASSIST',     name: '物理補助・住設' }
];

// 生活場面（医療現場側）
window.LIFE_SCENES = [
  { id: 'house',    name: '家屋調査', icon: '🏠' },
  { id: 'mobility', name: '移動・歩行', icon: '🚶' },
  { id: 'toilet',   name: '排泄・連携', icon: '📋' },
  { id: 'bathing',  name: '入浴・浴室', icon: '🛁' },
  { id: 'meal',     name: '食事・嚥下', icon: '🍽️' },
  { id: 'work',     name: '復職・就労', icon: '💼' }
];

// 医療現場の課題・ニーズ（shortTitle / shortKpi / impactStat で視覚的に訴求）
window.INITIAL_NEEDS = [
  {
    id: 'need-1',
    isMine: true,
    scene: 'house',
    title: '家屋調査の手計測と図面作成に1件3時間',
    hospitalShort: '首都圏・回復期（180床）／ OT',
    stage: '回復期',
    impactStat: '工数 -2.0h/件',
    kpiTag: '残業削減・単位数増',
    voice: '患者さんの自宅へ訪問し、段差や廊下幅をメジャーで手計測して写真を撮り、病院に戻ってから手描き図面と住宅改修報告書を作成しています。1件あたり約3時間かかり、残業や本来の訓練時間圧迫の原因になっています。',
    techTags: ['T-SPACE', 'T-DOCGEN', 'T-MOBILE', 'T-REMOTE'],
    fitDomains: ['D-ARCH', 'D-SAAS'],
    transferBase: { regulatory: 96, fieldFit: 94, kpiClarity: 95, crossDomain: 92 },
    transferReason: '建築の空間計測を「環境採寸」に転用するため薬機ハードル極低。スマホ完結で即PoC可。',
    interestCount: 4,
    interestedByCompany: false,
    hearingFee: 15000,
    simDefaults: { casesPerMonth: 24, savedHours: 2.0, hourlyWage: 3200, monthlyCost: 80000 },
    pocSteps: [
      { title: '現場ヒアリング', desc: 'OTへ計測項目・図面様式を確認' },
      { title: '倫理審査準備', desc: '顔・表札マスキング仕様で申請' },
      { title: '20症例テスト', desc: '手計測 vs スマホ計測を比較' },
      { title: '病院へ本導入', desc: '削減工数ROIで経営層決裁' }
    ]
  },
  {
    id: 'need-2',
    isMine: true,
    scene: 'bathing',
    title: '自宅の狭い浴室を再現できず退院後に転倒',
    hospitalShort: '首都圏・回復期 ／ OT',
    stage: '回復期',
    impactStat: '転倒リスク低減',
    kpiTag: '在宅復帰率UP',
    voice: '病院の訓練用浴室は広すぎて自宅と条件が違います。退院前に自宅浴室の寸法や滑りやすさを正確に把握し、カメラを置けない浴室でも安全に評価・見守りできる仕組みが欲しいです。',
    techTags: ['T-SPACE', 'T-NONCONTACT', 'T-ASSIST', 'T-MOBILE'],
    fitDomains: ['D-ARCH', 'D-IOT'],
    transferBase: { regulatory: 90, fieldFit: 82, kpiClarity: 80, crossDomain: 88 },
    transferReason: '空間計測や非接触センサーは非医療機器で導入でき、在宅介護・リフォームへ横展開大。',
    interestCount: 2,
    interestedByCompany: false,
    hearingFee: 15000,
    simDefaults: { casesPerMonth: 18, savedHours: 1.5, hourlyWage: 3200, monthlyCost: 70000 },
    pocSteps: [
      { title: '現場ヒアリング', desc: '浴室評価・福祉用具の課題聴取' },
      { title: 'プライバシー確認', desc: 'カメラレス見守り仕様の合意' },
      { title: '10世帯テスト', desc: '自宅浴室スキャン＆設置検証' },
      { title: '住設連携展開', desc: '改修・レンタル事業者と連携' }
    ]
  },
  {
    id: 'need-3',
    isMine: false,
    scene: 'mobility',
    title: '歩行評価が属人化し実績指数(FIM)が伸び悩む',
    hospitalShort: '政令市・回復期病棟 ／ PT科長',
    stage: '回復期',
    impactStat: 'FIM利得 安定化',
    kpiTag: '入院料1 基準維持',
    voice: '若手とベテランで歩行分析や転倒リスクの見立てに差があり、効果的な訓練計画と病院経営の生命線である「実績指数（FIM利得）」を安定させるのに苦労しています。',
    techTags: ['T-MOTION', 'T-PREDICT', 'T-MOBILE', 'T-DOCGEN'],
    fitDomains: ['D-SENSOR', 'D-SAAS'],
    transferBase: { regulatory: 82, fieldFit: 86, kpiClarity: 94, crossDomain: 84 },
    transferReason: 'スポーツ用ウェアラブルを「参考可視化」として導入。施設基準維持という強力KPIに直結。',
    interestCount: 5,
    interestedByCompany: false,
    hearingFee: 20000,
    simDefaults: { casesPerMonth: 45, savedHours: 0.8, hourlyWage: 3200, monthlyCost: 120000 },
    pocSteps: [
      { title: '評価軸ヒアリング', desc: 'FIM・歩行指標の要件確認' },
      { title: '非医療機器整理', desc: '参考可視化レンジで倫理審査' },
      { title: '30症例計測', desc: '歩行データとFIM推移を検証' },
      { title: '病棟単位で導入', desc: '施設基準維持のROIで契約' }
    ]
  },
  {
    id: 'need-4',
    isMine: false,
    scene: 'toilet',
    title: '退院サマリー・ケアマネ連携の書類作成で残業',
    hospitalShort: '地方都市・地域包括 ／ リハ室',
    stage: '生活期',
    impactStat: '残業 -18h/月',
    kpiTag: '残業減・連携加算',
    voice: '排泄や移乗介助の細かなコツを文章にまとめる時間がなく、退院後にケアマネや家族へうまく引き継げません。口頭で話した内容がそのまま連携サマリーになれば現場が劇的に楽になります。',
    techTags: ['T-VOICE', 'T-DOCGEN', 'T-REMOTE', 'T-MOBILE'],
    fitDomains: ['D-SAAS'],
    transferBase: { regulatory: 98, fieldFit: 96, kpiClarity: 92, crossDomain: 96 },
    transferReason: '介護向け音声記録SaaSを病院リハ様式へ適用するだけ。全病棟への横展開力が抜群。',
    interestCount: 6,
    interestedByCompany: false,
    hearingFee: 15000,
    simDefaults: { casesPerMonth: 60, savedHours: 1.0, hourlyWage: 3100, monthlyCost: 95000 },
    pocSteps: [
      { title: '様式ヒアリング', desc: '申し送り項目・書式を確認' },
      { title: 'セキュリティ確認', desc: '匿名化・クラウド利用合意' },
      { title: '1病棟トライアル', desc: '15名で3ヶ月間の残業計測' },
      { title: '全病棟へ本導入', desc: '残業減＋加算増で決裁' }
    ]
  },
  {
    id: 'need-5',
    isMine: false,
    scene: 'meal',
    title: '食事観察が追いつかず誤嚥性肺炎で入院延長',
    hospitalShort: '地方中核・急性期 ／ ST',
    stage: '急性期',
    impactStat: '在院日数 短縮',
    kpiTag: '医療安全・回転率',
    voice: 'すべての患者さんの食事に専門職が張り付くことは難しく、むせや嚥下異常の兆候を見落として誤嚥性肺炎を発症し、在院日数が延びてしまうケースを減らしたいです。',
    techTags: ['T-VITAL', 'T-PREDICT', 'T-NONCONTACT'],
    fitDomains: ['D-SENSOR', 'D-FOOD', 'D-IOT'],
    transferBase: { regulatory: 62, fieldFit: 72, kpiClarity: 86, crossDomain: 78 },
    transferReason: '産業用異音検知AIの転用余地が大。臨床領域のため倫理審査付き研究PoCから着手。',
    interestCount: 3,
    interestedByCompany: false,
    hearingFee: 20000,
    simDefaults: { casesPerMonth: 35, savedHours: 0.7, hourlyWage: 3300, monthlyCost: 110000 },
    pocSteps: [
      { title: 'STヒアリング', desc: '食事観察・誤嚥兆候を整理' },
      { title: '臨床研究申請', desc: '倫理委員会でプロトコル承認' },
      { title: '20症例データ収集', desc: '嚥下音のAI判定精度を検証' },
      { title: '栄養・安全連携', desc: '嚥下食提案含めパッケージ化' }
    ]
  },
  {
    id: 'need-6',
    isMine: false,
    scene: 'work',
    title: '若年性脳梗塞の退院後、復職リハがなく離職',
    hospitalShort: '地域リハセンター ／ 復職OT',
    stage: '職業復帰期',
    impactStat: '復職定着率UP',
    kpiTag: '企業両立支援・Will',
    voice: '医療保険の上限（180日）終了後、高次脳機能障害のある就労世代が職場復帰に向けた評価やトレーニングを継続する場がなく、企業側も受け入れ方が分からず離職に至っています。',
    techTags: ['T-REMOTE', 'T-PREDICT', 'T-DOCGEN', 'T-VOICE'],
    fitDomains: ['D-HR', 'D-SAAS'],
    transferBase: { regulatory: 92, fieldFit: 85, kpiClarity: 68, crossDomain: 82 },
    transferReason: 'HR・産業保健基盤にOTの就労適性評価を接続。企業の両立支援・人的資本予算で事業化。',
    interestCount: 2,
    interestedByCompany: false,
    hearingFee: 15000,
    simDefaults: { casesPerMonth: 12, savedHours: 1.5, hourlyWage: 3400, monthlyCost: 60000 },
    pocSteps: [
      { title: 'OT・当事者聴取', desc: '業務切り出し・疲労評価整理' },
      { title: 'HR連携設計', desc: '企業産業保健フローと接続' },
      { title: '3社パイロット', desc: '遠隔OT伴走で復職テスト' },
      { title: '両立支援メニュー化', desc: '健康経営サービスとして展開' }
    ]
  }
];

// 医療現場側に届いている企業オファー
window.INITIAL_OFFERS = [
  {
    id: 'offer-1',
    needId: 'need-1',
    needTitle: '家屋調査の手計測と図面作成に1件3時間',
    companyName: '大手電機メーカー 空間センシング新規事業部',
    type: 'hearing',
    fee: 15000,
    duration: 'オンライン 60分',
    message: '建築向けスマホ3D計測技術を保有しています。実際の家屋調査での採寸項目や図面フォーマットをぜひ伺いたいです。',
    status: 'pending',
    createdAt: '2時間前'
  },
  {
    id: 'offer-2',
    needId: 'need-1',
    needTitle: '家屋調査の手計測と図面作成に1件3時間',
    companyName: '住宅設備メーカー DX企画室',
    type: 'interest',
    fee: 15000,
    duration: 'オンライン 45分',
    message: 'この課題に「気になる！」を送りました。退院後の手すり設置・改修提案の課題に関心があります。',
    status: 'pending',
    createdAt: '昨日'
  },
  {
    id: 'offer-3',
    needId: 'need-2',
    needTitle: '自宅の狭い浴室を再現できず退院後に転倒',
    companyName: '通信系IoT企業 ヘルスケア推進部',
    type: 'hearing',
    fee: 15000,
    duration: 'オンライン 60分',
    message: 'カメラレス非接触センサーの浴室見守り転用について、OT視点のご意見を伺いたいです。',
    status: 'accepted',
    createdAt: '3日前'
  }
];
