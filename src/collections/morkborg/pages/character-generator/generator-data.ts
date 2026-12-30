export type ClassId =
  | 'fanged-deserter'
  | 'gutterborn-scum'
  | 'esoteric-hermit'
  | 'wretched-royalty'
  | 'heretical-priest'
  | 'occult-herbmaster'
  | 'sacrilegious-songbird'
  | 'pale-one'
  | 'cursed-skinwalker';

export type CharacterClassSelection = 'random' | 'classless' | ClassId;

export type AbilityKey = 'agility' | 'presence' | 'strength' | 'toughness';

export interface AbilityMeta {
  key: AbilityKey;
  label: string;
  description: string;
}

export interface NamedEntry {
  name: string;
  description: string;
}

export interface WeaponTemplate {
  name: string;
  damage: string;
  notes?: string;
  ammoType?: '箭矢' | '弩矢';
  twoHanded?: boolean;
}

export interface ArmorTemplate {
  tier: 0 | 1 | 2 | 3;
  name: string;
  damageReduction: string;
  notes: string;
}

export interface ClassDefinition {
  id: ClassId;
  name: string;
  tagline: string;
  hpDie: number;
  omenDie: number;
  silverDice: number;
  abilityModifiers: Partial<Record<AbilityKey, number>>;
  weaponDie: number;
  armorDie: number;
  rerollHeavyArmor?: boolean;
  illiterate?: boolean;
  extraRandomScroll?: boolean;
  mediumArmorCastable?: boolean;
  originTitle: string;
  origins: { rollRange: string; text: string }[];
  traits: string[];
  specialTitle: string;
  specialCount: number;
  specials: NamedEntry[];
}

export const ABILITY_META: AbilityMeta[] = [
  { key: 'agility', label: '敏捷', description: '防禦、平衡、游泳、逃跑' },
  { key: 'presence', label: '表現', description: '察覺、瞄準、魅惑、施展法術' },
  { key: 'strength', label: '力量', description: '粉碎、舉起、揮擊、擒抱' },
  { key: 'toughness', label: '體質', description: '抵抗毒素／嚴寒／酷熱、墜落求生' },
];

export const OMEN_USES: string[] = [
  '在一次攻擊中造成最大傷害',
  '重擲一次骰子（自己或他人皆可）',
  '將你承受的傷害降低 D6',
  '抵銷一次大成功或大失敗',
  '將一次檢定的 DR -4',
];

export const STARTING_WEAPONS: WeaponTemplate[] = [
  { name: '大腿骨', damage: 'D4' },
  { name: '長杖', damage: 'D4' },
  { name: '短劍', damage: 'D4' },
  { name: '小刀', damage: 'D4' },
  { name: '戰錘', damage: 'D6' },
  { name: '劍', damage: 'D6' },
  { name: '弓', damage: 'D6', ammoType: '箭矢' },
  { name: '流星錘', damage: 'D8' },
  { name: '弩', damage: 'D8', ammoType: '弩矢' },
  { name: '雙手大劍', damage: 'D10', twoHanded: true, notes: '持用雙手武器時無法施展卷軸' },
];

export const STARTING_ARMORS: ArmorTemplate[] = [
  {
    tier: 0,
    name: '無護甲',
    damageReduction: '0 級護甲',
    notes: '無減傷，無檢定懲罰',
  },
  {
    tier: 1,
    name: '輕甲（毛皮、棉甲、皮革等）',
    damageReduction: '1 級護甲，-D2 傷害',
    notes: '無檢定懲罰',
  },
  {
    tier: 2,
    name: '中甲（鱗甲、鎖子甲等）',
    damageReduction: '2 級護甲，-D4 傷害',
    notes: '敏捷檢定（包含防禦）DR +2；穿著時無法施展卷軸',
  },
  {
    tier: 3,
    name: '重甲（板條甲、板甲等）',
    damageReduction: '3 級護甲，-D6 傷害',
    notes: '敏捷檢定 DR +4，防禦 DR +2；穿著時無法施展卷軸',
  },
];

export const UNCLEAN_SCROLLS: NamedEntry[] = [
  { name: '開啟南門之掌', description: '一顆火球擊中 D2 個生物，對每個生物造成 D8 傷害。' },
  { name: '厄里斯之舌', description: '你選擇的一個生物陷入混亂，持續 10 分鐘。' },
  { name: '念－動－力', description: '移動一個物體最多 D10×10 呎，持續 D6 分鐘。' },
  { name: '露西燃火之懸浮', description: '懸浮空中，持續 (表現 + D10) 輪。' },
  { name: '微血管惡魔', description: '一個生物窒息 D6 輪，每輪損失 D4 HP。' },
  { name: '解放風暴之堇紫九印', description: '產生 D2 道閃電，每道造成 D6 傷害。' },
  {
    name: '麥楚特爾蒙蔽汝眼',
    description: '使一個生物隱形，持續 D6 輪或直到受到傷害為止，他在這期間的攻擊和防禦變為 DR6。',
  },
  { name: '汙穢引渡人', description: '骰 D6 決定召喚出：1–3 為 D4 隻骷髏，4–6 為 D4 隻喪屍。' },
  { name: '眼瞼蔽塞心靈', description: 'D4 個生物必須成功通過 DR14 檢定，否則陷入沉睡長達 1 小時。' },
  { name: '降死', description: '30 呎內的所有生物合計失去 4D10 HP。' },
];

export const SACRED_SCROLLS: NamedEntry[] = [
  { name: '死亡聖徒的恩典', description: 'D2 個生物各恢復 D10 HP。' },
  { name: '罪人恩典', description: '你選擇的一個生物在一次擲骰（傷害、檢定等）得到 +D6。' },
  { name: '跨越門扉的低語', description: '向一個已死的生物詢問 3 個問題。' },
  { name: '哀傷聖盾', description: '你選擇的一個生物獲得 2D6 額外 HP，持續 10 輪。' },
  { name: '未竟的命運', description: '讓一個死亡時間不超過一周的生物，帶著可怕的記憶甦醒過來。' },
  { name: '獸之語', description: '你可以與動物交談，持續 D20 分鐘。' },
  { name: '虛偽黎明／黑夜戰車', description: '產生持續 3D10 分鐘的光明或漆黑。' },
  { name: '赫密斯的腳步', description: '你察覺路途前方的所有陷阱，持續 2D10 分鐘。' },
  { name: '羅斯寇的噬滅凝視', description: 'D4 個生物各損失 D8 HP。' },
  { name: '以諾語法', description: '使一個生物盲從於一道單一命令。' },
];

export const CHARACTER_NAMES: string[] = [
  '艾爾格-特瓦爾 (Aerg-Tval)',
  '阿格恩 (Agn)',
  '阿萬特 (Arvant)',
  '貝爾蘇姆 (Belsum)',
  '貝魯姆 (Belum)',
  '布林特 (Brint)',
  '博爾達 (Börda)',
  '戴魯 (Daeru)',
  '埃爾達爾 (Eldar)',
  '費爾班 (Felban)',
  '戈特文 (Gotven)',
  '格拉夫特 (Graft)',
  '格林 (Grin)',
  '格里特爾 (Grittr)',
  '哈魯 (Haerü)',
  '哈爾加 (Hargha)',
  '哈爾穆格 (Harmug)',
  '約特納 (Jotna)',
  '卡爾格 (Karg)',
  '卡爾瓦 (Karva)',
  '卡特拉 (Katla)',
  '凱夫塔爾 (Keftar)',
  '克洛特 (Klort)',
  '克拉塔爾 (Kratar)',
  '庫茲 (Kutz)',
  '克維廷 (Kvetin)',
  '萊根 (Lygan)',
  '馬爾加 (Margar)',
  '梅爾卡里 (Merkari)',
  '納格爾 (Nagl)',
  '尼杜克 (Niduk)',
  '尼費爾 (Nifehl)',
  '普呂格爾 (Prügl)',
  '奇爾納赫 (Qillnach)',
  '里斯坦 (Risten)',
  '斯溫德 (Svind)',
  '泰拉斯 (Theras)',
  '瑟格 (Therg)',
  '托爾武爾 (Torvul)',
  '托恩 (Törn)',
  '烏爾姆 (Urm)',
  '烏爾瓦格 (Urvarg)',
  '瓦加爾 (Vagal)',
  '瓦坦 (Vatan)',
  '馮 (Von)',
  '弗拉克 (Vrakh)',
  '弗雷西 (Vresi)',
  '韋穆特 (Wemut)',
];

export const TERRIBLE_TRAITS: string[] = [
  '永無止境地煩躁易怒',
  '自卑情結',
  '與權威處不來',
  '大嘴巴',
  '殘忍',
  '自我中心',
  '虛無主義',
  '容易藥物濫用',
  '內心矛盾',
  '精明狡猾',
  '記仇好報復',
  '懦弱',
  '懶惰',
  '多疑',
  '冷酷無情',
  '憂心忡忡',
  '尖酸刻薄',
  '狡詐虛偽',
  '揮霍浪費',
  '傲慢',
];

export const BROKEN_BODIES: string[] = [
  '呆滯狂亂的凝視。',
  '全身佈滿（在部分人看來）褻瀆神明的刺青。',
  '腐爛的臉龐。戴著面具。',
  '少了三根腳趾，走路一跛一跛。',
  '飢餓：瘦弱而蒼白。',
  '一隻手被生鏽的鐵鉤取代（D6 傷害）。',
  '腐朽的牙齒。',
  '美得令人心悸，乾淨得令人不安。',
  '雙手結滿瘡痂。',
  '白內障緩慢卻確實地在雙眼中擴散。',
  '雜亂糾結的長髮，裡頭至少住著一隻蟑螂。',
  '破碎、被壓爛的耳朵。',
  '因神經受損或壓力而顫抖與口吃。',
  '肥胖、貪婪、流口水。',
  '一隻手缺少拇指與食指，抓握起來像龍蝦鉗。',
  '紅腫的酒糟鼻。',
  '天生一副瘋子臉，很難交到朋友。',
  '慢性香港腳。臭氣沖天。',
  '最近被劃傷且發臭的眼睛，用眼罩遮住。',
  '指甲龜裂發黑，似乎隨時會脫落。',
];

export const BAD_HABITS: string[] = [
  '執著地收集尖銳的小石頭。',
  '不先在自己肉體上試刀就絕不用那把刀。雙臂佈滿交錯傷疤。',
  '一旦開始喝酒就停不下來。',
  '賭博成癮。每天都必須下注。輸了就加注再賭。',
  '無法忍受任何形式的批評。結果總是暴怒與痛哭。',
  '說話總是抓不到重點。從來沒有真正把一個故事講完過。',
  '最好的朋友是一顆頭骨。隨身攜帶，無話不談，你不再信任任何人。',
  '挖鼻孔挖到太深而流血。',
  '對自己的笑話歇斯底里地大笑，然後再詳細解釋一遍。',
  '虛無主義者。你堅持告訴每個人你是虛無主義者並解釋原因。',
  '改不掉的吃蟲癖。',
  '面對壓力的反應是講究美感。情況越糟，你越要打扮得體面華麗。',
  '喉嚨裡永久積痰。不斷地咳嗽、吸鼻子、吐痰和吞嚥。',
  '縱火狂',
  '總是弄丟重要物品並忘記關鍵事實。',
  '缺乏安全感的挑撥離間者。只要誰剛離開房間，就會開始說他的壞話。',
  '說謊時會結巴。',
  '在最不合時宜的時刻瘋狂傻笑。',
  '試圖躲藏時會吹口哨。你會否認這件事。在 D20 擲出 5、7、9、11 或 13 時吹口哨。',
  '你用死人的牙齒製作珠寶。如果這也能算是一種壞習慣的話。',
];

export const TROUBLING_TALES: string[] = [
  '因過失殺人遭到通緝。身上掛著懸賞。',
  '負債累累。這筆債務正被轉賣給越來越冷酷無情的組織。',
  '擁有一件稀有、備受追捧的物品。',
  '身負一道受詛咒、永不癒合的傷口。',
  '曾與王室成員有過一段非法、不道德且秘密的戀情。手上有證據。',
  '逃脫的邪教徒。恐懼且偏執。其他邪教徒無所不在。',
  '一名身分竊賊，最近剛殺害並取代了這個人。',
  '因未明說的惡行遭到放逐並斷絕關係。永遠無法回家。',
  '目睹一場大屠殺後逃離軍隊，人頭遭到懸賞。被昔日戰友追殺。',
  '非常近期才謀殺了一位至親。非常近期。',
  '一顆謎題方塊被錯誤校準（真的錯了嗎？），喚醒了一隻沉睡的畸變怪物。',
  '邪惡生物熱愛你留下的蹤跡氣味並被吸引而來，在你身後帶來災難。',
  '一道戰傷留下一塊金屬碎片，正緩慢地向你的心臟移動。每天有 2% 的機率抵達心臟。',
  '暴力迫使你逃入荒野。你以為搖曳的樹木正在低語。你會對著樹木說話、尖叫、攻擊樹木。',
  '受到詛咒必須分擔他人的惡夢，你總是睡在離大家很遠的地方。',
  '與所有鴉科鳥類處於永久戰爭狀態。每次接觸必伴隨暴力衝突。你隨身帶著投石索。',
];

export const OCCULT_DECOCTIONS: NamedEntry[] = [
  { name: '紅色毒藥', description: 'DR12 體質檢定，否則 −D10 HP。' },
  {
    name: '埃祖米爾蒸氣',
    description: '通過 DR14 檢定，否則陷入嚴重（但某種程度上挺有趣的）幻覺，持續 D4 小時。',
  },
  {
    name: '南方青蛙燉湯',
    description: '嘔吐 D4 小時，必須通過 DR14 檢定否則無法做任何其他事。',
  },
  { name: '生命靈藥', description: '恢復 D6 HP 並中止感染。可能令人成癮。' },
  { name: '蛛梟湯', description: '在黑暗中視物、在牆壁上攀爬，持續 30 分鐘。' },
  {
    name: '費爾諾的魔藥',
    description: '半透明油液，必須直接點入眼中。治癒感染並在接下來 D4 小時內給予表現檢定 +2。',
  },
  {
    name: '海福斯的提神鼻菸',
    description: '狂暴！每輪攻擊兩次，但防禦變為 DR14，持續一場戰鬥。必須用鼻子吸食，會引起打噴嚏。',
  },
  { name: '黑色毒藥', description: 'DR14 體質檢定，否則 −D6 HP 並失明一小時。' },
];

export const CLASS_DEFINITIONS: Record<ClassId, ClassDefinition> = {
  'fanged-deserter': {
    id: 'fanged-deserter',
    name: '尖牙逃兵',
    tagline: '你有大約三十個絕不會背叛你的朋友：你的牙齒。',
    hpDie: 10,
    omenDie: 2,
    silverDice: 2,
    abilityModifiers: { strength: 2, agility: -1, presence: -1 },
    weaponDie: 10,
    armorDie: 4,
    illiterate: true,
    originTitle: '最早的記憶',
    origins: [
      { rollRange: '1', text: '薩卡夏裡一棟燒得焦黑的建築。你的家？' },
      { rollRange: '2', text: '一艘廢棄腐朽的船，在灰暗海面上無盡搖晃。' },
      { rollRange: '3', text: '什勒斯維希的一間妓院。相當友善的環境。' },
      { rollRange: '4', text: '在旅店角落與狗同眠，等待某人歸來。' },
      { rollRange: '5', text: '跟隨一支軍隊行進在韋斯特蘭東部。' },
      { rollRange: '6', text: '在卑爾根克里普特山脈的荒野中吮吸母狼的乳汁。' },
    ],
    traits: [
      '手腳笨拙：進行普通難度的敏捷檢定（防禦例外）時改為 DR14，而非原本的 DR12。',
      '文盲：你無法理解卷軸。',
      '啃咬攻擊：攻擊 DR10，D6 傷害（必須靠近目標）。擲 D6 出 1–2 時，敵人能進行一次免費攻擊。',
    ],
    specialTitle: '起始專屬物品',
    specialCount: 1,
    specials: [
      {
        name: '皺巴巴的怪物面具',
        description: '為哥布林、地精、孩童等弱小生物帶來原始的恐懼。戴著面具時，它們每輪都要進行士氣檢定。',
      },
      {
        name: '高根貝克的棕色彎刀',
        description:
          'D6 傷害。使用時攻擊和防禦檢定改為 DR10。受傷的敵人有 1/6 機率感染急性敗血症，並在 10 分鐘內死亡。',
      },
      {
        name: '巫師牙齒',
        description: '四顆怪異牙齒在發黑小袋裡喀啦作響。戰鬥前為每顆牙齒擲 D6，每擲出一個 6，就能讓一次攻擊造成最大傷害。',
      },
      {
        name: '老西古爾德的投石索',
        description: '2D4 傷害，需要拳頭大小的石頭——遺憾的是，這種石頭到處都是。',
      },
      {
        name: '年老的獵犬',
        description:
          '攻擊 DR10（啃咬 D6），防禦 DR12，10 HP。能在垃圾堆裡嗅出寶藏。在哥布林和狂戰士周圍會變得狂躁瘋癲。',
      },
      {
        name: '死神戰馬的馬蹄鐵',
        description:
          '攻擊 DR10，D4 傷害。有 1/6 機率擊碎頭骨，立即殺死中小型生物。這只馬蹄鐵會像迴力鏢一樣飛回你手中。',
      },
    ],
  },
  'gutterborn-scum': {
    id: 'gutterborn-scum',
    name: '陰溝惡棍',
    tagline: '一把剃刀與一個無月之夜，抵得上一整週的苦力活。',
    hpDie: 6,
    omenDie: 2,
    silverDice: 1,
    abilityModifiers: { strength: -2 },
    weaponDie: 6,
    armorDie: 2,
    originTitle: '厄運降生',
    origins: [
      { rollRange: '1', text: '連同胎衣一起被丟上行進中的糞車。' },
      { rollRange: '2', text: '母親被吊死在高根貝克城外的樹上，你從屍體上墜落而出。' },
      { rollRange: '3', text: '在格里夫特的陰溝裡由老鼠撫養長大。' },
      { rollRange: '4', text: '在什勒斯維希一間麵包師傅的桌子底下被踢打長大。' },
      { rollRange: '5', text: '從特維蘭孤兒院逃脫。' },
      { rollRange: '6', text: '在阿利安斯南邊一間破屋裡受法外之徒教導。' },
    ],
    traits: [
      '鬼鬼祟祟：所有表現與敏捷檢定的 DR 降低 2（一般檢定為 DR10 而非 DR12）。',
    ],
    specialTitle: '起始專長',
    specialCount: 1,
    specials: [
      {
        name: '懦夫的一擊',
        description: '發動突襲時進行敏捷 DR10 檢定。成功則以輕型單手武器自動命中一次，造成正常傷害 +3。',
      },
      {
        name: '骯髒巧手',
        description: '能進行 DR8 敏捷檢定來扒竊口袋與開鎖。你也起始擁有撬鎖工具！',
      },
      {
        name: '可憎吐痰者',
        description:
          '每場戰鬥可吐痰 D2 次，進行 DR8 表現檢定瞄準，目標陷入失明、乾嘔與嘔吐 D4 輪。目睹者須通過體質檢定（同伴 DR10，敵人 DR12）。',
      },
      {
        name: '逃脫宿命',
        description: '每次使用預兆時，有 50% 機率不會消耗該預兆。',
      },
      {
        name: '糞坑藏身',
        description: '躲藏在汙泥、瓦礫與穢物之中時，需要通過 DR16 表現檢定才能察覺你。',
      },
      {
        name: '躲避死亡',
        description:
          '死亡時，只要有哪怕一絲生還可能性，就有 50% 機率活下來，10 輪後帶著 D4 HP 突然冒出來。',
      },
    ],
  },
  'esoteric-hermit': {
    id: 'esoteric-hermit',
    name: '奧秘隱士',
    tagline: '墮落世界的混亂干擾了你的儀式。真惱人！',
    hpDie: 4,
    omenDie: 4,
    silverDice: 1,
    abilityModifiers: { presence: 2, strength: -2 },
    weaponDie: 4,
    armorDie: 2,
    extraRandomScroll: true,
    originTitle: '異界起源',
    origins: [
      { rollRange: '1', text: '成年後在格里夫特北橋下方的一個儀式圓陣中甦醒。' },
      { rollRange: '2', text: '失去記憶地從泰瑞昂懸崖的一個洞穴口徘徊而出。' },
      { rollRange: '3', text: '悲慘不死之谷某場事件中唯一的孩童倖存者。' },
      { rollRange: '4', text: '在卑爾根克里普特山脈的一間破屋裡因瘟疫瀕死時，你觸碰到了來自外界的某物。' },
      { rollRange: '5', text: '原本是個平凡人，直到在薩卡夏一處幽暗林間空地遭遇了某種存在。' },
      { rollRange: '6', text: '在翁達湖一座孤島上長大。其他人都沒聽過這座島，而你也回不去了。' },
    ],
    traits: [],
    specialTitle: '起始物品／能力',
    specialCount: 1,
    specials: [
      {
        name: '命運主宰',
        description: '當因果律的本質都向你敞開時，地圖又有何用？通過 DR8 表現檢定即可知曉正確的道路。',
      },
      {
        name: '沸血之書',
        description:
          '每天可打開閱讀一次（敵人須通過 DR12 檢定阻止）。若失敗，D2 名狂戰士殺手現身：D6 擲 1–4 並肩作戰，5–6 轉而攻擊你。',
      },
      {
        name: '真理闡述者',
        description: '每天兩次，為你選擇的一名生物帶來清明，該生物下次進行檢定時 DR 降低 4。',
      },
      {
        name: '無形學院的學徒',
        description:
          '每天一次，召喚 D2 份一次性卷軸（D4：1–2 神聖，3–4 不潔）。若未在日出前使用，卷軸將化為灰燼。',
      },
      {
        name: '不朽詩人',
        description: '你在彼世學到了你的旋律。你的豎琴樂音能在 NPC 進行反應擲骰時給予 +D4。',
      },
      {
        name: '武器之鷹',
        description: '忠心耿耿的獵鷹，能警戒、偵察並俯衝攻擊敵人。攻擊／防禦 DR10（利爪／啄咬 D4），HP 8。',
      },
    ],
  },
  'wretched-royalty': {
    id: 'wretched-royalty',
    name: '落魄王室',
    tagline: '高貴血統的你絕不屈服！（倒不是你指望這些賤民能理解。）',
    hpDie: 6,
    omenDie: 2,
    silverDice: 4,
    abilityModifiers: {},
    weaponDie: 8,
    armorDie: 4,
    rerollHeavyArmor: true,
    originTitle: '一切原本都很美好，直到……',
    origins: [
      { rollRange: '1', text: '你在韋斯特蘭的宮殿化為瓦礫。' },
      { rollRange: '2', text: '你的特維蘭商隊王國陷入赤貧。' },
      { rollRange: '3', text: '法斯穆九世的兄弟齊格蒙德——你的父親——遭到謀殺。' },
      { rollRange: '4', text: '南方帝國敘德格蘭斯沉入大海。' },
      { rollRange: '5', text: '安瑟莉亞索求一份高貴血統的獻禮。' },
      { rollRange: '6', text: '兩名年幼的王子在卑爾根克里普特山脈西側被綁架，並消失在東坡的黑色裂隙之中。' },
    ],
    traits: [],
    specialTitle: '起始物品／同伴（兩項）',
    specialCount: 2,
    specials: [
      {
        name: '先祖之刃',
        description:
          '華麗且會說話的魔法長劍，造成 D6+1 傷害，攻擊／防禦 DR 10。浮誇且暗自鄙視你，有 1/6 機率「不小心」攻擊你或同伴。',
      },
      {
        name: '宮廷弄臣「膽小鬼」',
        description: '滑稽鬧劇能讓敵人在戰鬥中分心。戰鬥的前兩輪，你與你的盟友在攻擊／防禦獲得 +2。',
      },
      {
        name: '神奇的馬，巴巴里斯特',
        description: '會說話的聰明魔法馬。若能說服牠，偶爾會在邏輯與智識的表現檢定上提供 +2。',
      },
      {
        name: '侍從，哈姆方德',
        description:
          '詛咒之劍「幽雷克亞」劍鞘看守者。每場戰鬥一次可拔出造成 2D6 傷害；每次揮動擲 D6，擲出 1 時侍從死亡、劍永遠消失。',
      },
      {
        name: '蛇皮贈禮',
        description: '裝在昂貴檀香木盒中的匕首，造成 D4 傷害，但擲出 1 時，目標會立即因刀刃滲出的劇毒而死。',
      },
      {
        name: '什勒斯維希領主號角！',
        description: '每天一次，吹響並進行 DR12 表現檢定。你讓一個生物的下一個非戰鬥檢定自動成功。',
      },
    ],
  },
  'heretical-priest': {
    id: 'heretical-priest',
    name: '異端祭司',
    tagline: '遭到雙頭蛇怪教會追捕，在廢墟中胡言亂語、褻瀆大教堂。',
    hpDie: 8,
    omenDie: 4,
    silverDice: 3,
    abilityModifiers: { presence: 2, strength: -2 },
    weaponDie: 8,
    armorDie: 4,
    mediumArmorCastable: true,
    originTitle: '不潔起源',
    origins: [
      { rollRange: '1', text: '高根貝克，雙頭蛇怪大教堂附近。' },
      { rollRange: '2', text: '遭屠殺的阿利安斯邪教，唯一的倖存者。' },
      { rollRange: '3', text: '格里夫特的地下墓穴。' },
      { rollRange: '4', text: '悲慘不死之谷中的神廟廢墟。' },
      { rollRange: '5', text: '眾多格拉文-托斯克盜賊地道之一。' },
      { rollRange: '6', text: '卑爾根克里普特山脈的秘密教堂。' },
    ],
    traits: ['穿著中甲時仍可施展法術。'],
    specialTitle: '起始聖物',
    specialCount: 1,
    specials: [
      {
        name: '神聖牧羊杖',
        description: '刻滿重疊反禱詞的人骨鉤牧杖，造成 2D4 傷害，但對無信仰的人類無效。',
      },
      {
        name: '偷來的法冠',
        description:
          '戴上時防禦改為 DR10。在戰鬥外將帽緣拉過雙耳會變得近乎隱形，進行潛行時對抗 DR8。',
      },
      {
        name: '罪惡清單',
        description:
          'DR10 表現檢定成功：邪惡生物周身會籠罩一道詭異光芒。對抗以此法被發現的存在時，防禦獲得 +2。',
      },
      {
        name: '褻瀆的納克魯貝爾聖經',
        description:
          '每天研讀一次並擲骰：偶數當天休息五分鐘即可恢復 D4 HP；奇數則受惡魔幻覺折磨直到日出。',
      },
      {
        name: '取自塞爾-埃馬斯失落神廟的石塊',
        description:
          '擲於地上揭示相鄰房間是否潛伏危險。石塊可能會說謊，須進行 DR10 表現檢定判斷真偽（失敗則當日無法再檢定）。',
      },
      {
        name: '敵基督十字架',
        description:
          '可在遭遇不死生物與低階巨魔、哥布林時使用。檢定士氣（加上或減去表現調整值），決定是否鞠躬退去。',
      },
    ],
  },
  'occult-herbmaster': {
    id: 'occult-herbmaster',
    name: '密教藥師',
    tagline: '生於蘑菇、長於林間空地，在銀黑水潭中被月之眼注視。',
    hpDie: 6,
    omenDie: 2,
    silverDice: 2,
    abilityModifiers: { toughness: 2, strength: -2 },
    weaponDie: 6,
    armorDie: 2,
    originTitle: '成長背景',
    origins: [
      { rollRange: '1–3', text: '薩卡夏幽暗處的平靜孤立之中。' },
      { rollRange: '4', text: '什勒斯維希的非法午夜市集。' },
      { rollRange: '5', text: '格里夫特以東兩海浬的異端之島克雷盧特島。' },
      { rollRange: '6', text: '距離阿利安斯不遠的古老冰凍廢墟。' },
      { rollRange: '7', text: '高根貝克的一間小小女巫小屋。' },
      { rollRange: '8', text: '影王宅邸的廢墟，瀰漫著蘑菇與煙霧的濃厚記憶。' },
    ],
    traits: [
      '可攜式實驗室：隨身攜帶可攜式實驗室，每天擁有材料能製作兩種隨機決定的煎劑，總計 D4 劑量（24 小時後失效）。',
    ],
    specialTitle: '可攜式實驗室煎劑',
    specialCount: 0,
    specials: [],
  },
  'sacrilegious-songbird': {
    id: 'sacrilegious-songbird',
    name: '瀆神鳴鳥',
    tagline: '你的靈魂或許在尖叫，但你的歌聲甜美無比，你的錢包更是盆滿缽盈。只不過需要付出一點微不足道的小代價。',
    hpDie: 6,
    omenDie: 2,
    silverDice: 4,
    abilityModifiers: { presence: 2, toughness: -2 },
    weaponDie: 6,
    armorDie: 3,
    originTitle: '簽訂契約之地',
    origins: [
      { rollRange: '1', text: '在格里夫特郊外的一間茅廁裡。' },
      { rollRange: '2', text: '在加爾根貝克躲避守衛時。' },
      { rollRange: '3', text: '在一位韋斯特蘭貴族的臥室裡。' },
      { rollRange: '4', text: '在被遺忘的溝渠中深陷夢境之時。' },
      { rollRange: '5', text: '在什勒斯維希的監獄牢房裡。' },
      { rollRange: '6', text: '前往阿利安斯的路上，距離凍死只剩幾分鐘時。' },
    ],
    traits: [
      '超自然魅惑氣場：消耗一次你法術的每日使用次數，使任何士氣檢定的結果增加或減去 D6。',
    ],
    specialTitle: '詛咒樂器',
    specialCount: 1,
    specials: [
      {
        name: '命運的內臟風笛',
        description:
          '這件由毛絨內臟縫合組成的異物，突出了幾根骨製管道供你吹奏。在吹奏時，你所選擇的聽眾會被超凡怪異的飢餓感籠罩，彷彿已經整整一週沒有進食。',
      },
      {
        name: '刺耳絞弦琴',
        description:
          '搖動這件揉合木材與血肉的弦樂器會發出嗡嗡低鳴。在 DR12 表現檢定中失敗的生物，耳朵將遭受劇痛。在演奏的第一輪造成 D2 傷害，並於後續輪次遞增至 D4 或更高。',
      },
      {
        name: '脊髓殼鼓',
        description:
          '敲打時擲 2D6：6+ 除你外所有人須通過 DR14 敏捷檢定否則摔伏倒地；11 選擇 D4 個聽見鼓聲的生物脊椎折斷，且當日無法再使用；12 失聰 24 小時。可同時作為盾牌使用。',
      },
      {
        name: '惡魔的蓄水號角',
        description:
          '吹奏時，敵人必須通過 DR14 體質檢定，否則肺部將被海水填滿；必須消耗一輪將海水吐出，才能採取其他行動。',
      },
      {
        name: '人工呼吸風琴',
        description:
          '演奏這件骨製口簧琴能讓一名崩潰重傷中的聽眾立即恢復 D4 HP，但他直到 HP 完全恢復前將無法開口說話。',
      },
      {
        name: '衝動暴徒之魯特琴',
        description:
          '斧頭造型（D8 傷害）。撥動琴弦時，使所有聽眾的力量與表現屬性數值對調，持續 D6 天。重複聆聽不會復原。',
      },
    ],
  },
  'pale-one': {
    id: 'pale-one',
    name: '蒼白之物',
    tagline: '你潛伏在聚落邊緣，在孤獨中靜靜等待那無法避免的終局。',
    hpDie: 6,
    omenDie: 4,
    silverDice: 1,
    abilityModifiers: { agility: 1, presence: 1, toughness: -2 },
    weaponDie: 6,
    armorDie: 2,
    illiterate: true,
    originTitle: '無可明說的起源',
    origins: [
      { rollRange: '1', text: '在無盡之海上被漁夫捕獲。' },
      { rollRange: '2', text: '在格拉文托斯克被邪教徒意外召喚。' },
      { rollRange: '3', text: '在貝爾根克里普特被一隻醜惡野獸吐了出來。' },
      { rollRange: '4', text: '從阿利安斯附近的空中降下。' },
      { rollRange: '5', text: '在韋斯特蘭沼澤中，從沼澤女巫產下的蛋孵化而出。' },
      { rollRange: '6', text: '從離格里夫特不遠的地面裂縫中蠕行爬出。' },
    ],
    traits: [
      '古老死語：僅能讀寫已經凋零的古老死語，無法使用卷軸；取而代之，能直覺地使用一種隨機決定的法術（每天黎明或黃昏時替換，擇一）。',
    ],
    specialTitle: '蒼白之物賜福',
    specialCount: 1,
    specials: [
      {
        name: '群星正位',
        description: '你的起始預兆改為骰 D4+2。每當你使用預兆時，都會說出一句晦澀難懂的神秘語言。',
      },
      {
        name: '肉膜雙翼',
        description: '你可以進行短距離的飛行，但無法穿戴任何護甲。鳥類似乎非常討厭你。',
      },
      {
        name: '不常見的黏土',
        description: '你能從土壤中汲取養分，但正常食物會讓你感到噁心。你身上散發著蘑菇的味道。',
      },
      {
        name: '源自某處的瑪那',
        description: '消耗一次法術的每日使用次數，你能為 D6 人製造足以溫飽的食物。味道異常美味，令人不安。',
      },
      {
        name: '趾行肢體',
        description: '你能從任何束縛中逃脫，並鑽過狹小的空間。所有涉及靈活行動的檢定的 DR −4。',
      },
      {
        name: '過量的無數眼目',
        description:
          '你不會被突襲。可消耗一次法術的每日使用次數，留下一顆眼珠從遠端窺探特定區域。若有人踩碎眼珠，你受到 D2 傷害。',
      },
    ],
  },
  'cursed-skinwalker': {
    id: 'cursed-skinwalker',
    name: '詛咒皮獸',
    tagline: '你本該死去的。如今你與另一個瀕死之物共用肉體，深陷人與怪物的拉鋸掙扎之中。',
    hpDie: 8,
    omenDie: 2,
    silverDice: 2,
    abilityModifiers: { presence: -2, strength: 1, toughness: 1 },
    weaponDie: 6,
    armorDie: 2,
    originTitle: '首次的死亡',
    origins: [
      { rollRange: '1', text: '緊緊抱著愛人的屍體。' },
      { rollRange: '2', text: '被一支箭射穿大腦。' },
      { rollRange: '3', text: '在出生後的僅僅數分鐘後。' },
      { rollRange: '4', text: '死在朋友的手中。' },
      { rollRange: '5', text: '在自己的床上被謀殺。' },
      { rollRange: '6', text: '在搬運瘟疫屍體的推車後座上。' },
    ],
    traits: [
      '變形：順從對立的另一個自我，將生理構造變形成牠的姿態（消耗 1 輪，極度痛苦）。你在新形態中無法正常使用武器和護甲。',
    ],
    specialTitle: '另一側的生物形態',
    specialCount: 1,
    specials: [
      {
        name: '死戮瘟疫病鼠',
        description:
          '體型微小：包括防禦在內的所有敏捷檢定變為 DR8。啃咬（D4 傷害）帶有疾病，受害者須通過 DR14 表現檢定，否則必須攻擊最近的盟友直到一方死亡。',
      },
      {
        name: '剝皮淌血惡狼',
        description:
          '凶殘：攻擊檢定變為 DR10。獠牙（D6 傷害）在 19 或 20 時算大成功，所有敵人須進行士氣檢定。浴血滑溜：受到傷害 −D2。',
      },
      {
        name: '骨顱渡鴉',
        description:
          '迅捷且飛行：防禦檢定變為 DR10，每輪可用爪子（D4 傷害）攻擊兩次。骨質頭蓋可作武器（D6 傷害）與盾牌（−1 傷害，或破損無視一次傷害，D6 天後癒合）。',
      },
      {
        name: '貝爾根地窖巨熊',
        description:
          '魁梧龐大：力量、體質與攻擊檢定變為 DR10，但防禦檢定變為 DR14。厚實獸皮：受到傷害 −D4。利爪與啃咬造成 D8 傷害。',
      },
      {
        name: '生死蜥蜴',
        description:
          '每輪再生恢復 D4 HP。啃咬（D6 傷害）或噴吐酸液（D4 傷害，25% 機率使目標護甲降低一級）。鱗片皮膚：受到傷害 −D2。',
      },
      {
        name: '災言邪猴',
        description:
          '靈巧：包括防禦在內的所有敏捷檢定變為 DR10。此形態下仍能使用輕甲與武器。第三隻眼讓你以 DR10 難度使用不潔卷軸。',
      },
    ],
  },
};
