/**
 * 課程內容的資料格式（zod schema ＋ TypeScript 型別）。
 *
 * 誰用：
 * - S5 內容：照這個格式寫 src/content/ 底下的 JSON（檔案位置見 CONTENT_LAYOUT）。
 * - S1 播放器：讀 SignMotion 播動畫。
 * - S3 考試：讀 Lesson / Sign / Sentence 出題。
 * - S2 畫面：顯示五要素、怎麼分、出處、「未審」。
 * - S4 編輯器：匯出 Sign.motion。
 *
 * 規則（CLAUDE.md）：比法和詞序不能自己編。每個詞、每個句子都要有 source；
 * 沒查證過一律 reviewed: false，介面會顯示「未審」。查不到出處寫 "待查"。
 *
 * 凍結介面：要改請寫在自己的 sessions/S*.status.md「需要別人改」。
 */
import { z } from 'zod';

/* ================================================================
 * 一、識別碼
 * ================================================================ */

/** 詞的 id：小寫英數和連字號，建議用拼音，例 "wo"、"ni"、"ta"、"pengyou"、同音異義加後綴 "wo-b" */
export const SignIdSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, '詞 id 只能用小寫英數和連字號');
export type SignId = z.infer<typeof SignIdSchema>;

/** 課的 id：「單元-第幾課」，例 "0-1"、"1-4"、"11-6" */
export const LessonIdSchema = z.string().regex(/^(?:[0-9]|1[01])-[1-9][0-9]?$/, '課 id 格式是「單元-第幾課」，例如 1-4');
export type LessonId = z.infer<typeof LessonIdSchema>;

/** 句子的 id：建議 "s-<課>-<第幾句>"，例 "s-1-4-1" */
export const SentenceIdSchema = z.string().regex(/^s-[a-z0-9]+(-[a-z0-9]+)*$/, '句子 id 要以 s- 開頭');
export type SentenceId = z.infer<typeof SentenceIdSchema>;

/** 單元編號 0–11 */
export const UnitIdSchema = z.number().int().min(0).max(11);
export type UnitId = z.infer<typeof UnitIdSchema>;

/** 五條學習路線 */
export const ROUTE_IDS = ['hobby', 'chat', 'grade-c', 'grade-b', 'teach'] as const;
export const RouteIdSchema = z.enum(ROUTE_IDS);
export type RouteId = z.infer<typeof RouteIdSchema>;
/** 路線中文名（介面用） */
export const ROUTE_LABELS: Record<RouteId, string> = {
  hobby: '興趣入門',
  chat: '流利聊天',
  'grade-c': '手語翻譯丙級',
  'grade-b': '手語翻譯乙級',
  teach: '教手語',
};

/**
 * 7 種題型。放在這裡是因為 Route.emphasis 要用；quiz.ts 會 re-export。
 * - recognize：看手語選意思（對方視角播一個詞，3–4 個中文選項）
 * - pick-sign：看中文選手語（題目寫「他」，從 3 段動畫挑）
 * - direction：方向題（「對方比這個，是在指誰？」）
 * - spot-error：找錯（兩段動畫一對一錯，選對的）
 * - sentence：看句子（連續比完一句，選意思）
 * - order：排順序（看完一句，把詞卡排成手語順序）
 * - produce：自己比（看中文自己比，再看答案對照，自評）
 */
export const QUESTION_TYPES = ['recognize', 'pick-sign', 'direction', 'spot-error', 'sentence', 'order', 'produce'] as const;
export const QuestionTypeSchema = z.enum(QUESTION_TYPES);
export type QuestionType = z.infer<typeof QuestionTypeSchema>;
export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  recognize: '看手語選意思',
  'pick-sign': '看中文選手語',
  direction: '方向題',
  'spot-error': '找錯',
  sentence: '看句子',
  order: '排順序',
  produce: '自己比',
};

/* ================================================================
 * 二、姿勢資料（從 reference/prototype/index.html 整理）
 *
 * 座標系（角色身體座標，單位約等於公尺，以原型的成人體型為準）：
 *   原點 = 兩肩中點
 *   x：負 = 角色的右邊，正 = 角色的左邊
 *   y：向上
 *   z：向前（面對對方的方向）
 *   播放器會依角色手臂長度縮放（原型的 K = 手臂長 / 0.468）。
 *
 * 一律用「右手慣用者」來寫：
 *   - 慣用手軌 = 右手，直接寫右手的座標。
 *   - 輔助手軌 = 左手，直接寫左手的座標（x 多半是正的）。
 *   - 使用者切成左手慣用時，播放器把整個詞左右鏡像（x、方向向量的 x 取負，左右手互換），
 *     資料不用寫兩份。
 * ================================================================ */

/** 三維向量 [x, y, z] */
export const Vec3Schema = z.tuple([z.number(), z.number(), z.number()]);
export type Vec3 = z.infer<typeof Vec3Schema>;

/**
 * 一根手指的彎曲：
 * - 數字 0–1：整根一起彎，0 = 伸直、1 = 握緊。播放器換算成三節 = FINGER_CURL_FULL × 這個數字（弧度）。
 * - 陣列 [指根, 中節, 末節]：分節指定彎曲角度（弧度）。例：「我」的食指 [1.5, 0.1, 0.05] 從指根往內彎。
 */
export const FingerCurlSchema = z.union([z.number().min(0).max(1), z.tuple([z.number(), z.number(), z.number()])]);
export type FingerCurl = z.infer<typeof FingerCurlSchema>;
/** 數字 1 代表的三節彎曲角度（弧度），跟原型 fc() 一樣 */
export const FINGER_CURL_FULL: Vec3 = [1.45, 1.75, 1.1];

/** 手形：五根手指 */
export const HandShapeSchema = z.object({
  /** 拇指 0–1：0 = 張開，1 = 收進拳頭壓在食指、中指指根前（原型的 t） */
  thumb: z.number().min(0).max(1),
  index: FingerCurlSchema,
  middle: FingerCurlSchema,
  ring: FingerCurlSchema,
  /** 小指 */
  pinky: FingerCurlSchema,
  /** 手指張開程度倍數，預設 1（原型的 SPREAD 值）；0 = 併攏 */
  spread: z.number().min(0).max(3).optional(),
});
export type HandShape = z.infer<typeof HandShapeSchema>;

/**
 * 一隻手在某一瞬間的姿勢。
 * fingerDir 和 palmNormal 不必是單位向量，播放器會正規化；palmNormal 會被調成跟 fingerDir 垂直。
 */
export const HandPoseSchema = z.object({
  /** 手腕位置（身體座標） */
  position: Vec3Schema,
  /** 手指方向：從手腕指向中指指根 */
  fingerDir: Vec3Schema,
  /** 手心朝向：手心法線指向的方向 */
  palmNormal: Vec3Schema,
  /** 手形 */
  shape: HandShapeSchema,
});
export type HandPose = z.infer<typeof HandPoseSchema>;

/** 關鍵影格的姿勢：寫完整姿勢，或 "rest" = 放鬆（雙手自然垂在大腿兩側，見 REST_POSE） */
export const PoseRefSchema = z.union([z.literal('rest'), HandPoseSchema]);
export type PoseRef = z.infer<typeof PoseRefSchema>;

/** 一隻手的關鍵影格 */
export const HandKeyframeSchema = z.object({
  /** 時間（秒，正常速度下） */
  t: z.number().min(0),
  pose: PoseRefSchema,
  /**
   * 經過點：手不停在這裡，前後兩段連成一條平順曲線（原型的 arcMid / via）。
   * 用來讓抬手、放手走弧線，不穿過身體。
   */
  via: z.boolean().optional(),
});
export type HandKeyframe = z.infer<typeof HandKeyframeSchema>;

/** 一隻手的動作軌 */
export const HandTrackSchema = z.object({
  /** 依時間排序；第一格 t 必須是 0，最後一格 t 必須等於 timing.duration */
  keys: z.array(HandKeyframeSchema).min(2),
  /**
   * 手肘方向（身體座標向量）。不寫 = 往下稍往後（原型預設 [-0.4, -1, -0.3]）。
   * 例：「他」手肘往外打開 [-0.8, -0.8, -0.1]。播放器依手抬起的程度混合。
   */
  elbowPole: Vec3Schema.optional(),
});
export type HandTrack = z.infer<typeof HandTrackSchema>;

/**
 * 輔助手（右手慣用者的左手）：
 * - rest：放鬆不動（單手詞）
 * - mirror：跟慣用手左右對稱（對稱雙手詞，不用再寫一份）
 * - track：自己的關鍵影格（座標直接寫左手的位置）
 */
export const NonDominantSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('rest') }),
  z.object({ mode: z.literal('mirror') }),
  z.object({ mode: z.literal('track'), track: HandTrackSchema }),
]);
export type NonDominant = z.infer<typeof NonDominantSchema>;

/**
 * 頭部關鍵影格（弧度）。用右手慣用者寫，左手慣用時播放器把 yaw、roll 取負。
 * - yaw：繞 +y 軸；負 = 轉向角色右邊（慣用手那側）。例：「他」-0.55。
 * - pitch：繞 +x 軸；正 = 低頭（點頭方向）。
 * - roll：繞 +z 軸；正 = 頭頂往角色右邊歪。
 * 影格之間用平滑曲線（smoothstep）內插。
 */
export const HeadKeyframeSchema = z.object({
  t: z.number().min(0),
  yaw: z.number().min(-1.2).max(1.2).default(0),
  pitch: z.number().min(-0.8).max(0.8).default(0),
  roll: z.number().min(-0.6).max(0.6).default(0),
});
export type HeadKeyframe = z.infer<typeof HeadKeyframeSchema>;

/**
 * 臉部表情（非手部標記）。A6 至少要做疑問、否定、強調。
 * - neutral：自然
 * - question-yn：是非問（眉毛上揚、眼睛睜大、頭微往前）
 * - question-wh：wh 問句，什麼／誰／哪裡（皺眉、頭微往前）
 * - negation：否定（搖頭、皺眉、嘴角往下）
 * - emphasis：強調（眼睛瞇、嘴抿緊、動作加大）
 * - happy / sad / surprised：情緒（單元 10 用；播放器可先退回 neutral）
 */
export const FACE_EXPRESSIONS = [
  'neutral',
  'question-yn',
  'question-wh',
  'negation',
  'emphasis',
  'happy',
  'sad',
  'surprised',
] as const;
export const FaceExpressionSchema = z.enum(FACE_EXPRESSIONS);
export type FaceExpression = z.infer<typeof FaceExpressionSchema>;
export const FACE_EXPRESSION_LABELS: Record<FaceExpression, string> = {
  neutral: '自然',
  'question-yn': '是非疑問',
  'question-wh': '疑問詞問句',
  negation: '否定',
  emphasis: '強調',
  happy: '開心',
  sad: '難過',
  surprised: '驚訝',
};

/**
 * 臉部細部控制，用來覆寫預設表情的某些部位（姿勢編輯器用）。數值都是 -1 到 1 或 0 到 1。
 * 表情預設值（每種 expression 對應的通道數值）由 S1 在播放器裡定義。
 */
export const FaceChannelsSchema = z.object({
  /** 眉毛：-1 皺眉往下，1 上揚 */
  brows: z.number().min(-1).max(1),
  /** 眼睛：-1 瞇眼，1 睜大 */
  eyes: z.number().min(-1).max(1),
  /** 嘴型 */
  mouth: z.enum(['neutral', 'closed-tight', 'open', 'corners-down', 'smile', 'pursed', 'puffed']),
  /** 搖頭幅度 0–1（否定） */
  headShake: z.number().min(0).max(1),
  /** 點頭幅度 0–1 */
  headNod: z.number().min(0).max(1),
  /** 頭往前傾 0–1（問句） */
  headForward: z.number().min(0).max(1),
});
export type FaceChannels = z.infer<typeof FaceChannelsSchema>;

/** 表情關鍵影格：在時間 t 到達這個表情（weight 0–1 是強度），影格之間平滑內插 */
export const FaceKeyframeSchema = z.object({
  t: z.number().min(0),
  expression: FaceExpressionSchema,
  weight: z.number().min(0).max(1).default(1),
  /** 覆寫部分通道 */
  channels: FaceChannelsSchema.partial().optional(),
});
export type FaceKeyframe = z.infer<typeof FaceKeyframeSchema>;

/**
 * 分段時間。句子連播（A5）靠這個：
 * - 0 → coreStart：從放鬆抬手到第一個到位姿勢（準備）
 * - coreStart → coreEnd：詞的本體（碰、指、移動、停住）
 * - coreEnd → duration：放下回放鬆
 * 連播時，上一個詞播到 coreEnd 就直接移到下一個詞 coreStart 的姿勢，中間不回垂手。
 */
export const SignTimingSchema = z.object({
  duration: z.number().positive(),
  coreStart: z.number().min(0),
  coreEnd: z.number().positive(),
});
export type SignTiming = z.infer<typeof SignTimingSchema>;

/** 分段標記（給編輯器、說明用，選填） */
export const SEGMENT_KINDS = ['prepare', 'stroke', 'hold', 'retract'] as const;
export const SegmentSchema = z.object({
  kind: z.enum(SEGMENT_KINDS),
  start: z.number().min(0),
  end: z.number().positive(),
});
export type Segment = z.infer<typeof SegmentSchema>;

/**
 * 畫面上的提示記號（琥珀色 0xe0a100）：
 * - ring：位置圈，畫在 position（身體座標），例「我」的胸口
 * - arrow：指向箭頭，從慣用手食指尖沿食指方向畫 length 長
 * from / to 是顯示的時間範圍（秒）。
 */
export const MarkerSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('ring'), position: Vec3Schema, from: z.number().min(0), to: z.number().positive() }),
  z.object({ kind: z.literal('arrow'), length: z.number().positive(), from: z.number().min(0), to: z.number().positive() }),
]);
export type Marker = z.infer<typeof MarkerSchema>;

/** 一個詞的完整動作 */
export const SignMotionSchema = z.object({
  timing: SignTimingSchema,
  /** 慣用手（右手慣用者的右手） */
  dominant: HandTrackSchema,
  /** 輔助手，預設 rest */
  nonDominant: NonDominantSchema.default({ mode: 'rest' }),
  /** 頭部，不寫 = 正前方 */
  head: z.array(HeadKeyframeSchema).optional(),
  /** 表情，不寫 = 自然（句子層級的表情見 Sentence.nonManual，會疊在上面） */
  face: z.array(FaceKeyframeSchema).optional(),
  segments: z.array(SegmentSchema).optional(),
  markers: z.array(MarkerSchema).optional(),
});
export type SignMotion = z.infer<typeof SignMotionSchema>;
/** 寫 JSON 時的輸入型別（有 default 的欄位可省略） */
export type SignMotionInput = z.input<typeof SignMotionSchema>;

/* ================================================================
 * 三、錯誤變體（A9「找錯」題）
 * 錯誤版本由播放器的 createErrorVariant() 從正確動作產生（見 player.ts）。
 * 內容可以用 errorHints 指定「改錯成什麼」；不寫就由程式用預設規則。
 * ================================================================ */

/**
 * - swap-hands：左右對調（用另一隻手比，或指向相反那側）
 * - handshape：手指改錯（例：食指換成中指、多伸一根手指）
 * - location：位置改錯（例：胸口改成肚子）
 */
export const ERROR_VARIANT_KINDS = ['swap-hands', 'handshape', 'location'] as const;
export const ErrorVariantKindSchema = z.enum(ERROR_VARIANT_KINDS);
export type ErrorVariantKind = z.infer<typeof ErrorVariantKindSchema>;
export const ERROR_VARIANT_LABELS: Record<ErrorVariantKind, string> = {
  'swap-hands': '左右對調',
  handshape: '手指改錯',
  location: '位置改錯',
};

export const ErrorHintsSchema = z.object({
  /** 手指改錯：把所有關鍵影格的手形換成這個 */
  handshape: z.object({ shape: HandShapeSchema, description: z.string().min(1) }).optional(),
  /** 位置改錯：所有非放鬆姿勢的手腕位置加上這個位移 */
  location: z.object({ offset: Vec3Schema, description: z.string().min(1) }).optional(),
  /** 左右對調的說明文字（不寫用預設「用了另一隻手」） */
  swapHands: z.object({ description: z.string().min(1) }).optional(),
  /** 這個詞不適合出哪種錯（例：左右對稱的雙手詞不能出 swap-hands） */
  disallow: z.array(ErrorVariantKindSchema).optional(),
});
export type ErrorHints = z.infer<typeof ErrorHintsSchema>;

/* ================================================================
 * 四、詞、句子、課、單元、路線
 * ================================================================ */

/** 「我的視角」三種鏡頭 */
export const MINE_CAMERAS = ['shoulder', 'eyes', 'top'] as const;
export const MineCameraSchema = z.enum(MINE_CAMERAS);
export type MineCamera = z.infer<typeof MineCameraSchema>;
export const MINE_CAMERA_LABELS: Record<MineCamera, string> = { shoulder: '肩後', eyes: '眼睛', top: '俯視' };

/** 這個詞指的是誰（方向題用） */
export const REFERENTS = ['self', 'addressee', 'third'] as const;
export const ReferentSchema = z.enum(REFERENTS);
export type Referent = z.infer<typeof ReferentSchema>;
/** 從「看的人」角度的中文（方向題選項） */
export const REFERENT_LABELS: Record<Referent, string> = {
  self: '比的人自己',
  addressee: '我（看的人）',
  third: '旁邊的人',
};

/** 五要素說明（每個都是一句短中文，給「怎麼比」區塊） */
export const FiveElementsSchema = z.object({
  /** 手形，例「握拳，食指伸出」 */
  handshape: z.string().min(1),
  /** 位置，例「胸口中間」 */
  location: z.string().min(1),
  /** 動作，例「食指點胸口一下」 */
  movement: z.string().min(1),
  /** 掌心方向／朝向，例「手背朝外，指尖朝向自己」 */
  orientation: z.string().min(1),
  /** 臉部表情，沒有特別表情就寫「自然」 */
  face: z.string().min(1),
});
export type FiveElements = z.infer<typeof FiveElementsSchema>;

/** 易混淆詞與「怎麼分」 */
export const ConfusableSchema = z.object({
  signId: SignIdSchema,
  /** 一句話講差別，例「『你』指正前方的人，『他』往側邊指、頭也轉過去」 */
  diff: z.string().min(1),
});
export type Confusable = z.infer<typeof ConfusableSchema>;

/**
 * 出處。辭典連結（https://…）或書目文字，例：
 *   "https://twtsl.ccu.edu.tw/TSL/..."、"國教院《臺灣手語課程手冊》111 年初稿 p.12"
 * 查不到寫 "待查"（validate-content 會列出來）。
 */
export const SourceSchema = z.string().min(1);
export const SOURCE_PENDING = '待查';

export const SignSchema = z.object({
  id: SignIdSchema,
  /** 中文詞，例「我」 */
  gloss: z.string().min(1),
  /** 在哪一課第一次教 */
  lesson: LessonIdSchema,
  elements: FiveElementsSchema,
  /** 手型分類標籤，例「食指」，課的「手型重點」用 */
  handshapeTag: z.string().optional(),
  /** 單手或雙手詞 */
  hands: z.enum(['one', 'two']),
  /** 指誰（只有人稱、指示類的詞要寫；方向題只從有寫的詞出） */
  referent: ReferentSchema.optional(),
  /** 空間類的詞：左右有語法意義，說明要標「角色的左／右」 */
  spatial: z.boolean().optional(),
  /** 易混淆詞，至少一個 */
  confusables: z.array(ConfusableSchema).min(1),
  /**
   * 我的視角下方的一句說明，依鏡頭分。可用佔位字：
   *   {慣用} → 「右」或「左」；{非慣用} → 相反
   * 例：「從自己{慣用}肩後看：拳頭貼在胸口中間，食指往內點自己。」
   */
  mineCaption: z.partialRecord(MineCameraSchema, z.string().min(1)).optional(),
  /**
   * 鏡頭取景：wide = 手伸很遠（像「他」），對方視角拉遠並往伸手那側移，整隻手在畫面內。
   */
  framing: z.enum(['normal', 'wide']).optional(),
  /** 姿勢資料。null = 還沒做（第 1 波只有文字時可以先 null，播放器會顯示「動作製作中」） */
  motion: SignMotionSchema.nullable(),
  errorHints: ErrorHintsSchema.optional(),
  source: SourceSchema,
  /** 出處的顯示文字，例「台灣手語線上辭典「我_B」」 */
  sourceLabel: z.string().optional(),
  /** 是否已由人審過比法。沒審 = false，介面顯示「未審」 */
  reviewed: z.boolean(),
  notes: z.string().optional(),
});
export type Sign = z.infer<typeof SignSchema>;
export type SignInput = z.input<typeof SignSchema>;

/** 句子類型 */
export const SENTENCE_TYPES = ['statement', 'question-yn', 'question-wh', 'negation'] as const;

/** 句子層級的非手部標記：從第 from 個詞到第 to 個詞（含，從 0 算）加上某個表情 */
export const NonManualSpanSchema = z.object({
  expression: FaceExpressionSchema,
  from: z.number().int().min(0),
  to: z.number().int().min(0),
});
export type NonManualSpan = z.infer<typeof NonManualSpanSchema>;

export const SentenceSchema = z.object({
  id: SentenceIdSchema,
  /** 中文意思，例「他是我朋友。」 */
  zh: z.string().min(1),
  /** 手語詞序：詞 id 的陣列，例 ["ta", "wo", "pengyou"]。每個詞都要在本課或之前學過 */
  gloss: z.array(SignIdSchema).min(1),
  /** 在哪一課教（也是最早能出題的課） */
  lesson: LessonIdSchema,
  type: z.enum(SENTENCE_TYPES).default('statement'),
  nonManual: z.array(NonManualSpanSchema).optional(),
  /** 逐詞直譯，例「他 我 朋友」 */
  literal: z.string().optional(),
  source: SourceSchema,
  sourceLabel: z.string().optional(),
  reviewed: z.boolean(),
  notes: z.string().optional(),
});
export type Sentence = z.infer<typeof SentenceSchema>;
export type SentenceInput = z.input<typeof SentenceSchema>;

/**
 * 課的種類：
 * - intro：入門（單元 0），沒有新詞，用 demoSigns 示範
 * - lesson：一般課，4–6 個新詞（第 1 單元的範例課是 3 個，validate-content 允許 3 但會提醒）
 * - unit-exam：單元考，每單元最後一課（單元 0 除外）
 */
export const LESSON_KINDS = ['intro', 'lesson', 'unit-exam'] as const;
export const LessonSchema = z.object({
  id: LessonIdSchema,
  unit: UnitIdSchema,
  /** 單元內第幾課（1 起算），要跟 id 的後半一致 */
  order: z.number().int().min(1),
  kind: z.enum(LESSON_KINDS),
  /** 課名，例「我、你、他」 */
  title: z.string().min(1),
  /** 學完能做什麼，例「能介紹自己、分清楚我／你／他」 */
  goal: z.string().min(1),
  /** 手型重點，例「食指伸出」 */
  handshapeFocus: z.string().optional(),
  /** 本課新詞（照教的順序） */
  newSigns: z.array(SignIdSchema).default([]),
  /** 本課句子 */
  sentences: z.array(SentenceIdSchema).default([]),
  /** 只拿來示範、不算學過的詞（入門課用） */
  demoSigns: z.array(SignIdSchema).optional(),
  /** 重點說明（短句，入門課用來講五要素、兩個視角） */
  points: z.array(z.string().min(1)).optional(),
  /** 單元考範圍；不寫 = 同單元所有 lesson 類的課 */
  examScope: z.array(LessonIdSchema).optional(),
});
export type Lesson = z.infer<typeof LessonSchema>;
export type LessonInput = z.input<typeof LessonSchema>;

export const STAGES = ['intro', 'stage-1', 'stage-2', 'stage-3'] as const;
export const UnitSchema = z.object({
  id: UnitIdSchema,
  title: z.string().min(1),
  /** 主題，例「人稱」 */
  theme: z.string().min(1),
  stage: z.enum(STAGES),
  /** 雙視角重點（curriculum.md 的最後一欄） */
  viewpointFocus: z.string().optional(),
  /** 這個單元的課，照順序 */
  lessons: z.array(LessonIdSchema).min(1),
});
export type Unit = z.infer<typeof UnitSchema>;

export const ROUTE_FEATURES = ['speed-ladder', 'dialogue', 'mock-written', 'mock-practical', 'teaching'] as const;
export const RouteSchema = z.object({
  id: RouteIdSchema,
  /** 名稱，例「興趣入門」 */
  name: z.string().min(1),
  /** 終點，一句話 */
  endpoint: z.string().min(1),
  /** 程度刻度範圍 0–100，例 [0, 50] */
  levelRange: z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)]),
  /** 要上哪些單元（照順序） */
  units: z.array(UnitIdSchema).min(1),
  /** 每日份量（分鐘） */
  dailyMinutes: z.number().int().positive(),
  /** 題型加重權重，沒寫的題型權重 1 */
  emphasis: z.partialRecord(QuestionTypeSchema, z.number().positive()).default({}),
  /** 畢業考題組 id（見 ExamSet） */
  graduationExamId: z.string().min(1),
  /** 這條路線多開的功能 */
  features: z.array(z.enum(ROUTE_FEATURES)).default([]),
});
export type Route = z.infer<typeof RouteSchema>;
export type RouteInput = z.input<typeof RouteSchema>;

/* ================================================================
 * 五、畢業考、模擬題、對話模擬（B4、A11、A12）
 * 模擬題自己出，不搬檢定題庫原文。
 * ================================================================ */

/** 學科選擇題（丙級模擬學科等） */
export const WrittenItemSchema = z.object({
  id: z.string().min(1),
  prompt: z.string().min(1),
  choices: z.array(z.string().min(1)).min(2).max(5),
  /** 正確選項的索引 */
  answer: z.number().int().min(0),
  explanation: z.string().optional(),
  source: SourceSchema,
});
export type WrittenItem = z.infer<typeof WrittenItemSchema>;

/** 術科／手語測驗：看中文自己比，對照答案後依評分項目自評 */
export const PracticalItemSchema = z.object({
  id: z.string().min(1),
  /** 中文題目（一句或一段） */
  prompt: z.string().min(1),
  /** 對照答案用的句子 */
  sentenceIds: z.array(SentenceIdSchema).default([]),
  /** 自評項目，例「詞序正確」「表情有做出來」 */
  rubric: z.array(z.string().min(1)).min(1),
  timeLimitSec: z.number().int().positive().optional(),
});
export type PracticalItem = z.infer<typeof PracticalItemSchema>;

export const ExamSectionSchema = z.discriminatedUnion('kind', [
  /** 由出題器從範圍內自動出題 */
  z.object({
    kind: z.literal('generated'),
    title: z.string().min(1),
    questionTypes: z.array(QuestionTypeSchema).min(1),
    units: z.array(UnitIdSchema).min(1),
    count: z.number().int().positive(),
  }),
  z.object({ kind: z.literal('written'), title: z.string().min(1), items: z.array(WrittenItemSchema).min(1) }),
  z.object({ kind: z.literal('practical'), title: z.string().min(1), items: z.array(PracticalItemSchema).min(1) }),
  /** 對話模擬（流利聊天路線） */
  z.object({ kind: z.literal('dialogue'), title: z.string().min(1), dialogueIds: z.array(z.string().min(1)).min(1) }),
]);
export type ExamSection = z.infer<typeof ExamSectionSchema>;

export const ExamSetSchema = z.object({
  id: z.string().min(1),
  routeId: RouteIdSchema,
  title: z.string().min(1),
  /** graduation = 畢業考；mock = 平常練習的模擬題 */
  kind: z.enum(['graduation', 'mock']),
  /** 及格比例，預設 0.8 */
  passRatio: z.number().min(0).max(1).default(0.8),
  timeLimitSec: z.number().int().positive().optional(),
  sections: z.array(ExamSectionSchema).min(1),
  /** 自己出的題目寫 "自編" */
  source: SourceSchema,
  reviewed: z.boolean(),
});
export type ExamSet = z.infer<typeof ExamSetSchema>;
export type ExamSetInput = z.input<typeof ExamSetSchema>;

/** 對話模擬：對方（partner）比一句，我（me）看中文回一句 */
export const DialogueSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  /** 情境，例「在聾人咖啡廳點飲料」 */
  situation: z.string().min(1),
  /** 最早能練的單元（裡面每句的詞都要學過） */
  unit: UnitIdSchema,
  turns: z
    .array(
      z.object({
        speaker: z.enum(['partner', 'me']),
        sentenceId: SentenceIdSchema,
        /** 給「我」那一輪的提示 */
        hint: z.string().optional(),
      }),
    )
    .min(2),
  source: SourceSchema,
  reviewed: z.boolean(),
});
export type Dialogue = z.infer<typeof DialogueSchema>;
export type DialogueInput = z.input<typeof DialogueSchema>;

/* ================================================================
 * 六、整包內容與檔案位置
 * ================================================================ */

/** 全部內容，載入後的樣子 */
export interface ContentBundle {
  units: Unit[];
  lessons: Lesson[];
  signs: Sign[];
  sentences: Sentence[];
  routes: Route[];
  exams: ExamSet[];
  dialogues: Dialogue[];
}

/**
 * src/content/ 底下的檔案位置（相對 src/content/）。
 * 網站（import.meta.glob）和 scripts/validate-content.ts（讀檔）都照這個找檔案，
 * 再交給 assembleContentBundle() 組起來。
 *
 * - units.json：Unit[]
 * - routes.json：Route[]
 * - lessons/*.json：每檔一個 Lesson，建議檔名 "1-4.json"
 * - signs/*.json：每檔 Sign[]，建議依單元分檔 "unit-01.json"（S5a、S5b 可各寫各的檔）
 * - sentences/*.json：每檔 Sentence[]，建議依單元分檔
 * - exams/*.json：每檔一個 ExamSet
 * - dialogues/*.json：每檔 Dialogue[]
 */
export const CONTENT_LAYOUT = {
  units: 'units.json',
  routes: 'routes.json',
  lessons: 'lessons/',
  signs: 'signs/',
  sentences: 'sentences/',
  exams: 'exams/',
  dialogues: 'dialogues/',
} as const;

export interface ContentIssue {
  /** 哪個檔案（相對 src/content/） */
  file: string;
  /** 錯在哪裡，例 "[2].elements.face" */
  path: string;
  message: string;
}

/**
 * 把「檔名 → JSON 內容」組成 ContentBundle，並回報格式錯誤。
 * 只檢查格式（zod）；跨檔案規則（詞先學過、每課詞數…）在 scripts/validate-content.ts。
 * key 是相對 src/content/ 的路徑，例 "lessons/1-1.json"。不符合 CONTENT_LAYOUT 的檔案會忽略。
 */
export function assembleContentBundle(files: Record<string, unknown>): { bundle: ContentBundle; issues: ContentIssue[] } {
  const bundle: ContentBundle = { units: [], lessons: [], signs: [], sentences: [], routes: [], exams: [], dialogues: [] };
  const issues: ContentIssue[] = [];

  const take = <T>(file: string, schema: z.ZodType<T>, data: unknown): T | null => {
    const r = schema.safeParse(data);
    if (r.success) return r.data;
    for (const iss of r.error.issues) {
      issues.push({ file, path: iss.path.map((p) => (typeof p === 'number' ? `[${p}]` : `.${String(p)}`)).join(''), message: iss.message });
    }
    return null;
  };

  const keys = Object.keys(files).sort();
  for (const raw of keys) {
    const file = raw.replace(/^\.?\/?/, '');
    const data = files[raw];
    const inDir = (dir: string) => file.startsWith(dir) && file.endsWith('.json') && !file.slice(dir.length).includes('/');
    if (file === CONTENT_LAYOUT.units) bundle.units.push(...(take(file, z.array(UnitSchema), data) ?? []));
    else if (file === CONTENT_LAYOUT.routes) bundle.routes.push(...(take(file, z.array(RouteSchema), data) ?? []));
    else if (inDir(CONTENT_LAYOUT.lessons)) {
      const l = take(file, LessonSchema, data);
      if (l) bundle.lessons.push(l);
    } else if (inDir(CONTENT_LAYOUT.signs)) bundle.signs.push(...(take(file, z.array(SignSchema), data) ?? []));
    else if (inDir(CONTENT_LAYOUT.sentences)) bundle.sentences.push(...(take(file, z.array(SentenceSchema), data) ?? []));
    else if (inDir(CONTENT_LAYOUT.exams)) {
      const e = take(file, ExamSetSchema, data);
      if (e) bundle.exams.push(e);
    } else if (inDir(CONTENT_LAYOUT.dialogues)) bundle.dialogues.push(...(take(file, z.array(DialogueSchema), data) ?? []));
  }

  bundle.units.sort((a, b) => a.id - b.id);
  bundle.lessons.sort(compareLessons);
  return { bundle, issues };
}

/** 課的排序：先單元、再 order */
export function compareLessons(a: Pick<Lesson, 'unit' | 'order'>, b: Pick<Lesson, 'unit' | 'order'>): number {
  return a.unit - b.unit || a.order - b.order;
}

/** "1-4" → { unit: 1, order: 4 } */
export function parseLessonId(id: LessonId): { unit: number; order: number } {
  const [u, o] = id.split('-');
  return { unit: Number(u), order: Number(o) };
}

/**
 * 內容查詢介面（S5 在 src/content/index.ts 實作；stub 用 fixtures）。
 * 全部同步：內容在 build 時就打包進來。
 */
export interface ContentRepository {
  readonly bundle: ContentBundle;
  getSign(id: SignId): Sign | undefined;
  getSentence(id: SentenceId): Sentence | undefined;
  getLesson(id: LessonId): Lesson | undefined;
  getUnit(id: UnitId): Unit | undefined;
  getRoute(id: RouteId): Route | undefined;
  getExam(id: string): ExamSet | undefined;
  getDialogue(id: string): Dialogue | undefined;
  /** 全部的課，依單元、課序排好 */
  lessonsInOrder(): Lesson[];
  /** 某課（含）之前教過的所有詞 id（不含 demoSigns） */
  signsLearnedThrough(lessonId: LessonId): SignId[];
  /** 句子的詞是否全部在某課（含）之前學過 */
  isSentenceAvailable(sentenceId: SentenceId, throughLessonId: LessonId): boolean;
}

/** 用 ContentBundle 建一個 ContentRepository（S5 可直接用，不必自己寫） */
export function createContentRepository(bundle: ContentBundle): ContentRepository {
  const signs = new Map(bundle.signs.map((s) => [s.id, s]));
  const sentences = new Map(bundle.sentences.map((s) => [s.id, s]));
  const lessons = new Map(bundle.lessons.map((l) => [l.id, l]));
  const units = new Map(bundle.units.map((u) => [u.id, u]));
  const routes = new Map(bundle.routes.map((r) => [r.id, r]));
  const exams = new Map(bundle.exams.map((e) => [e.id, e]));
  const dialogues = new Map(bundle.dialogues.map((d) => [d.id, d]));
  const ordered = bundle.lessons.slice().sort(compareLessons);

  const learnedThrough = (lessonId: LessonId): SignId[] => {
    const target = lessons.get(lessonId) ?? { ...parseLessonId(lessonId) };
    const out: SignId[] = [];
    for (const l of ordered) {
      if (compareLessons(l, target) > 0) break;
      out.push(...l.newSigns);
    }
    return out;
  };

  return {
    bundle,
    getSign: (id) => signs.get(id),
    getSentence: (id) => sentences.get(id),
    getLesson: (id) => lessons.get(id),
    getUnit: (id) => units.get(id),
    getRoute: (id) => routes.get(id),
    getExam: (id) => exams.get(id),
    getDialogue: (id) => dialogues.get(id),
    lessonsInOrder: () => ordered.slice(),
    signsLearnedThrough: learnedThrough,
    isSentenceAvailable(sentenceId, throughLessonId) {
      const s = sentences.get(sentenceId);
      if (!s) return false;
      const learned = new Set(learnedThrough(throughLessonId));
      return s.gloss.every((g) => learned.has(g));
    },
  };
}
