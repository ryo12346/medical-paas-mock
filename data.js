/**
 * RehabBridge（仮称）データ定義 v3
 * 医療・リハ現場向け（シンプル投稿＋ヒアリング謝礼）と
 * 企業向け（得意分野×技術ラベル検索＋マッチ上位表示＋試算＆PoCイメージ）を完全連動
 */

// 企業の得意分野・領域（検索軸1）
window.COMPANY_DOMAINS = [
  { id: 'D-ARCH',    name: '建築・住設・空間計測' },
  { id: 'D-SENSOR',  name: 'ウェアラブル・センサー・計測機器' },
  { id: 'D-SAAS',    name: 'AI・音声・業務効率化SaaS' },
  { id: 'D-IOT',     name: '見守り・IoT・通信' },
  { id: 'D-FOOD',    name: '食品・栄養・ヘルスケア' },
  { id: 'D-HR',      name: 'HR・復職支援・産業保健' }
];

// 技術的側面ラベル（検索軸2：医療課題の技術分解と企業技術の共通言語）
window.TECH_TAGS = [
  { id: 'T-SPACE',      name: '空間・3D寸法計測',       hint: '段差・廊下幅・室内の自動採寸' },
  { id: 'T-DOCGEN',     name: '図面・報告書自動生成',   hint: '図面・サマリー・計画書の自動作成' },
  { id: 'T-MOTION',     name: '動作・歩行・姿勢解析',   hint: '歩行バランス・関節動作の定量化' },
  { id: 'T-VOICE',      name: '音声入力・記録構造化',   hint: '口頭メモのテキスト化・項目整理' },
  { id: 'T-VITAL',      name: '音・生体・異常兆候検知', hint: '嚥下音・呼吸・疲労リスク検知' },
  { id: 'T-NONCONTACT', name: '非接触・カメラレス見守り', hint: '浴室・夜間のプライバシー配慮検知' },
  { id: 'T-PREDICT',    name: 'データ解析・予後予測AI', hint: '回復予測・最適プラン提案' },
  { id: 'T-MOBILE',     name: 'スマホ・軽量端末完結',   hint: '大型機器不要・訪問先でも利用可' },
  { id: 'T-REMOTE',     name: '遠隔連携・多職種共有',   hint: 'ケアマネ・家族・企業との共有' },
  { id: 'T-ASSIST',     name: '物理補助・ユニバーサル設計', hint: '手すり・自助具・片手操作支援' }
];

// 生活場面（医療現場側が直感的に選ぶカテゴリ）
window.LIFE_SCENES = [
  { id: 'house',    name: '家屋調査・住環境', icon: '🏠' },
  { id: 'mobility', name: '移動・歩行・外出', icon: '🚶' },
  { id: 'toilet',   name: '排泄・退院連携',   icon: '📋' },
  { id: 'bathing',  name: '入浴・浴室環境',   icon: '🛁' },
  { id: 'meal',     name: '食事・嚥下・栄養', icon: '🍽️' },
  { id: 'work',     name: '復職・社会参加',   icon: '💼' }
];

// 医療現場から投稿された課題・ニーズ一覧
window.INITIAL_NEEDS = [
  {
    id: 'need-1',
    isMine: true, // 医療現場ビューのログインユーザー自身の投稿
    scene: 'house',
    title: '退院前の訪問家屋調査で、メジャー手計測と図面・報告書作成に1件3時間かかる',
    hospitalProfile: '首都圏・回復期リハ病院（180床）／ 作業療法士（OT）',
    stage: '回復期',
    voice: '患者さんの自宅へ訪問し、段差や廊下幅をメジャーで手計測して写真を撮り、病院に戻ってから手描き図面と住宅改修報告書を作成しています。1件あたり約3時間かかり、残業や本来の訓練時間圧迫の原因になっています。',
    techTags: ['T-SPACE', 'T-DOCGEN', 'T-MOBILE', 'T-REMOTE'],
    fitDomains: ['D-ARCH', 'D-SAAS'],
    kpiSummary: '残業・非直接業務の工数削減（費用系KPI）＋余力時間によるリハ単位数増（収益系KPI）',
    transferBase: {
      regulatory: 96, // 非医療機器（環境計測・業務支援）で薬機ハードル極低
      fieldFit: 94,   // スマホ完結で訪問現場へ即導入可能
      kpiClarity: 95, // 1件2時間削減などROIが極めて明確
      crossDomain: 92 // 浴室評価・在宅介護・住宅改修へ広く横展開可
    },
    transferReason: '建築・不動産の空間計測技術を「環境アセスメント」に転用するため薬機法ハードルが低く、スマホ完結で即PoCに入りやすい。',
    interestCount: 4,
    interestedByCompany: false,
    hearingFee: 15000,
    simDefaults: { casesPerMonth: 24, savedHours: 2.0, hourlyWage: 3200, monthlyCost: 80000 },
    pocSteps: [
      '対象OT 2〜3名への課題ヒアリング（現状の図面・報告フォーマット確認）',
      '個人情報配慮（顔・表札自動マスキング）と院内倫理委員会への簡易申請',
      '退院前家屋調査 15〜20症例での並行テスト（手計測 vs スマホ計測の時間比較）',
      '削減工数・単位数増レポートによる病院経営層への本導入提案'
    ]
  },
  {
    id: 'need-2',
    isMine: true,
    scene: 'bathing',
    title: '自宅の狭い浴室を病院で再現できず、退院後の入浴転倒・不安が多い',
    hospitalProfile: '首都圏・回復期リハ病院 ／ 作業療法士（OT）',
    stage: '回復期',
    voice: '病院の訓練用浴室は広すぎて自宅と条件が違います。退院前に自宅浴室の寸法や滑りやすさを正確に把握し、プライバシー上カメラを置けない浴室でも安全に評価・見守りできる仕組みが欲しいです。',
    techTags: ['T-SPACE', 'T-NONCONTACT', 'T-ASSIST', 'T-MOBILE'],
    fitDomains: ['D-ARCH', 'D-IOT'],
    kpiSummary: '在宅復帰率の向上・退院後転倒による再入院リスク低減（医療の質KPI）',
    transferBase: {
      regulatory: 90,
      fieldFit: 82,
      kpiClarity: 80,
      crossDomain: 88
    },
    transferReason: '空間計測や非接触ミリ波センサーは非医療機器レンジで活用でき、介護施設や在宅リフォーム市場への転用余地も大きい。',
    interestCount: 2,
    interestedByCompany: false,
    hearingFee: 15000,
    simDefaults: { casesPerMonth: 18, savedHours: 1.5, hourlyWage: 3200, monthlyCost: 70000 },
    pocSteps: [
      'OT・訪問リハスタッフへの浴室評価フロー・福祉用具選定のヒアリング',
      '非接触センサー／3Dスキャンの安全性・プライバシー保護仕様の確認',
      '模擬浴室および在宅モニター10世帯での動作・設置トライアル',
      '住宅改修・福祉用具レンタル事業者との連携モデル検証'
    ]
  },
  {
    id: 'need-3',
    isMine: false,
    scene: 'mobility',
    title: '歩行・バランス評価がセラピストの経験頼みになり、回復期の実績指数が安定しない',
    hospitalProfile: '政令市・回復期リハ病棟 ／ 理学療法士（PT）科長',
    stage: '回復期',
    voice: '若手とベテランで歩行分析や転倒リスクの見立てに差があり、効果的な訓練計画と病院経営の生命線である「実績指数（FIM利得）」を安定させるのに苦労しています。',
    techTags: ['T-MOTION', 'T-PREDICT', 'T-MOBILE', 'T-DOCGEN'],
    fitDomains: ['D-SENSOR', 'D-SAAS'],
    kpiSummary: 'FIM利得（実績指数）の底上げによる回復期リハ病棟入院料1の施設基準維持',
    transferBase: {
      regulatory: 82,
      fieldFit: 86,
      kpiClarity: 94,
      crossDomain: 84
    },
    transferReason: 'スポーツ用ウェアラブル等の動作解析を「診断目的外の参考可視化」として設計すれば早期PoCが可能。施設基準維持という強力な経営KPIに直結。',
    interestCount: 5,
    interestedByCompany: false,
    hearingFee: 20000,
    simDefaults: { casesPerMonth: 45, savedHours: 0.8, hourlyWage: 3200, monthlyCost: 120000 },
    pocSteps: [
      'リハ科長・PTへの評価指標（FIM・歩行パラメータ）ヒアリング',
      '非医療機器レンジ（参考可視化）の線引き確認と倫理審査申請',
      '入院患者30症例の歩行データ取得とFIM推移の相関検証',
      '実績指数維持への寄与試算をもとに病棟単位での導入契約'
    ]
  },
  {
    id: 'need-4',
    isMine: false,
    scene: 'toilet',
    title: '退院サマリー・多職種ケアマネ連携の書類作成で残業が常態化している',
    hospitalProfile: '地方都市・地域包括ケア病棟 ／ リハ室リーダー',
    stage: '生活期',
    voice: '排泄や移乗介助の細かなコツを文章にまとめる時間がなく、退院後にケアマネや家族へうまく引き継げません。口頭で話した内容がそのまま連携サマリーになれば現場が劇的に楽になります。',
    techTags: ['T-VOICE', 'T-DOCGEN', 'T-REMOTE', 'T-MOBILE'],
    fitDomains: ['D-SAAS'],
    kpiSummary: '時間外労働コスト・離職率の抑制（費用系KPI）＋退院時共同指導料の算定率向上',
    transferBase: {
      regulatory: 98,
      fieldFit: 96,
      kpiClarity: 92,
      crossDomain: 96
    },
    transferReason: '介護向け等の音声記録SaaSを病院リハ向けテンプレートへ最適化するだけで即転用でき、全病棟・他職種への横展開力が抜群。',
    interestCount: 6,
    interestedByCompany: false,
    hearingFee: 15000,
    simDefaults: { casesPerMonth: 60, savedHours: 1.0, hourlyWage: 3100, monthlyCost: 95000 },
    pocSteps: [
      'リハ室スタッフへの申し送り項目・現行サマリー様式のヒアリング',
      '院内セキュリティ基準（クラウド利用・個人名匿名化）の確認',
      '1病棟・セラピスト15名での3ヶ月トライアルと残業時間計測',
      '残業削減額＋加算算定増のレポートによる全病棟本導入'
    ]
  },
  {
    id: 'need-5',
    isMine: false,
    scene: 'meal',
    title: '病棟での食事観察が人手不足で追いつかず、誤嚥性肺炎による入院延長が起きる',
    hospitalProfile: '地方中核病院・急性期〜地域包括 ／ 言語聴覚士（ST）',
    stage: '急性期',
    voice: 'すべての患者さんの食事に専門職が張り付くことは難しく、むせや嚥下異常の兆候を見落として誤嚥性肺炎を発症し、在院日数が延びてしまうケースを減らしたいです。',
    techTags: ['T-VITAL', 'T-PREDICT', 'T-NONCONTACT'],
    fitDomains: ['D-SENSOR', 'D-FOOD', 'D-IOT'],
    kpiSummary: '誤嚥性肺炎予防による平均在院日数の短縮・ベッド回転率改善と医療安全向上',
    transferBase: {
      regulatory: 62,
      fieldFit: 72,
      kpiClarity: 86,
      crossDomain: 78
    },
    transferReason: '産業用異音検知AIや生体センサーの転用ポテンシャルは高い。臨床診断に近いため、まず倫理審査を経た臨床研究PoCから進める設計が適切。',
    interestCount: 3,
    interestedByCompany: false,
    hearingFee: 20000,
    simDefaults: { casesPerMonth: 35, savedHours: 0.7, hourlyWage: 3300, monthlyCost: 110000 },
    pocSteps: [
      'ST・病棟看護師への食事観察オペレーションと誤嚥リスク事例ヒアリング',
      '装着負荷の検証および院内倫理委員会での臨床研究プロトコル承認',
      '回復期・急性期20症例での嚥下音データ収集とスクリーニング精度検証',
      '栄養管理・嚥下調整食提案を含めた安全管理パッケージ化'
    ]
  },
  {
    id: 'need-6',
    isMine: false,
    scene: 'work',
    title: '若年性脳梗塞の患者が退院180日以降、復職リハを受けられず離職してしまう',
    hospitalProfile: '地域リハ支援センター ／ 復職支援担当OT',
    stage: '職業復帰期',
    voice: '医療保険の上限（180日）終了後、高次脳機能障害のある就労世代が職場復帰に向けた評価やトレーニングを継続する場がなく、企業側も受け入れ方が分からず離職に至っています。',
    techTags: ['T-REMOTE', 'T-PREDICT', 'T-DOCGEN', 'T-VOICE'],
    fitDomains: ['D-HR', 'D-SAAS'],
    kpiSummary: '企業の人的資本・両立支援（リワーク）市場との接続＋社会的インパクト（Will領域）',
    transferBase: {
      regulatory: 92,
      fieldFit: 85,
      kpiClarity: 68,
      crossDomain: 82
    },
    transferReason: 'HR・産業保健プラットフォームにOTの就労適性評価ノウハウを接続するモデル。病院単体より企業側（両立支援・DE&I予算）での事業化が鍵。',
    interestCount: 2,
    interestedByCompany: false,
    hearingFee: 15000,
    simDefaults: { casesPerMonth: 12, savedHours: 1.5, hourlyWage: 3400, monthlyCost: 60000 },
    pocSteps: [
      '復職支援OTと当事者への課題ヒアリング（業務切り出し・疲労評価）',
      'HRテック企業の産業保健フローとの接続ポイント設計',
      'モニター企業3社・当事者5名での遠隔OT伴走パイロット実施',
      '企業の両立支援・健康経営メニューとしてのサービス化'
    ]
  }
];

// 医療現場側に届いている企業からの「気になる！／ヒアリング依頼」初期データ
window.INITIAL_OFFERS = [
  {
    id: 'offer-1',
    needId: 'need-1',
    needTitle: '退院前の訪問家屋調査で、メジャー手計測と図面・報告書作成に1件3時間かかる',
    companyName: '大手電機メーカー 空間センシング新規事業部',
    type: 'hearing', // 'hearing' | 'interest'
    fee: 15000,
    duration: 'オンライン 60分',
    message: '建築向けのスマホ3D自動計測技術を保有しています。実際の家屋調査での計測項目や、現場で必要な図面フォーマットについてぜひお話を伺いたいです！',
    status: 'pending', // 'pending' | 'accepted'
    createdAt: '2時間前'
  },
  {
    id: 'offer-2',
    needId: 'need-1',
    needTitle: '退院前の訪問家屋調査で、メジャー手計測と図面・報告書作成に1件3時間かかる',
    companyName: '住宅設備メーカー DX企画室',
    type: 'interest',
    fee: 15000,
    duration: 'オンライン 45分',
    message: 'この課題に「気になる！」を送りました。退院後の手すり設置・改修提案の課題に強い関心があります。',
    status: 'pending',
    createdAt: '昨日'
  },
  {
    id: 'offer-3',
    needId: 'need-2',
    needTitle: '自宅の狭い浴室を病院で再現できず、退院後の入浴転倒・不安が多い',
    companyName: '通信系IoT企業 ヘルスケア推進部',
    type: 'hearing',
    fee: 15000,
    duration: 'オンライン 60分',
    message: 'カメラを使わない非接触ミリ波センサーを開発しています。在宅浴室の安全見守りに転用できるか、OT視点のご意見を伺えないでしょうか。',
    status: 'accepted',
    createdAt: '3日前'
  }
];
