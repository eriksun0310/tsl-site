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
 *
 * 第 3 波（S0b）擴充：
 * - 單元編號放寬到 0–999、課 id 放寬（基礎手勢、知識課、課綱第 4、5 階段、大量詞彙）。
 * - Sign.kind 區分一般詞／基礎手勢／注音／字母／數字；Sign.source 可放多個出處（中正＋教育部）；Sign.moeCategory。
 * - Lesson.kind 多了 knowledge（知識課）；Lesson／Unit 可標課綱學習內容條目（curriculum）。
 * - KnowledgeArticle：知識課的文章（文字段落＋選擇題，每段都有 source）。
 * - ContentRepository 改成「目錄先載、詞和句子依單元動態載入」：loadUnits／loadThrough／ensureSigns…（見第七節）。
 */
import { z } from 'zod';
import { CURRICULUM_CODES, MOE_CATEGORIES, normalizeSpellingChar } from './curriculum';
import type { CurriculumCode, MoeCategory } from './curriculum';

/* ================================================================
 * 一、識別碼
 * ================================================================ */

/** 詞的 id：小寫英數和連字號，建議用拼音，例 "wo"、"ni"、"ta"、"pengyou"、同音異義加後綴 "wo-b" */
export const SignIdSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, '詞 id 只能用小寫英數和連字號');
export type SignId = z.infer<typeof SignIdSchema>;

/**
 * 課的 id：「單元-第幾課」，例 "0-1"、"1-4"、"11-6"、"24-12"。
 * 第 3 波起單元可到 999、每單元最多 999 課（不能有前導 0）。
 */
export const LessonIdSchema = z
  .string()
  .regex(/^(?:0|[1-9][0-9]{0,2})-[1-9][0-9]{0,2}$/, '課 id 格式是「單元-第幾課」，例如 1-4');
export type LessonId = z.infer<typeof LessonIdSchema>;

/** 句子的 id：建議 "s-<課>-<第幾句>"，例 "s-1-4-1" */
export const SentenceIdSchema = z.string().regex(/^s-[a-z0-9]+(-[a-z0-9]+)*$/, '句子 id 要以 s- 開頭');
export type SentenceId = z.infer<typeof SentenceIdSchema>;

/**
 * 單元編號。第 1、2 波是 0–11（核心課程）；第 3 波起放寬到 0–999，
 * 編號區段的分配見 UNIT_ID_RANGES（不同 session 各用各的區段，才不會撞號）。
 */
export const UNIT_ID_MAX = 999;
export const UnitIdSchema = z.number().int().min(0).max(UNIT_ID_MAX);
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
 * 題型。放在這裡是因為 Route.emphasis 要用；quiz.ts 會 re-export。
 * 前 7 種是核心題型；後 3 種是第 3 波的基礎手勢題（只從 kind ≠ word 的詞出）：
 * - recognize：看手語選意思（對方視角播一個詞，3–4 個中文選項）
 * - pick-sign：看中文選手語（題目寫「他」，從 3 段動畫挑）
 * - direction：方向題（「對方比這個，是在指誰？」）
 * - spot-error：找錯（兩段動畫一對一錯，選對的）
 * - sentence：看句子（連續比完一句，選意思）
 * - order：排順序（看完一句，把詞卡排成手語順序）
 * - produce：自己比（看中文自己比，再看答案對照，自評）
 * - handshape-name：看手形選名稱（播一個基礎手勢／注音／字母／數字，選它叫什麼）
 * - name-handshape：看名稱選手形（題目寫「ㄅ」，從 3 段動畫挑）
 * - fingerspell：指拼（連續播一串注音或字母手勢，選拼的是哪個詞）
 */
export const QUESTION_TYPES = [
  'recognize',
  'pick-sign',
  'direction',
  'spot-error',
  'sentence',
  'order',
  'produce',
  'handshape-name',
  'name-handshape',
  'fingerspell',
] as const;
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
  'handshape-name': '看手形選名稱',
  'name-handshape': '看名稱選手形',
  fingerspell: '指拼',
};
/** 基礎手勢題型（只從 kind ≠ word 的詞出） */
export const BASICS_QUESTION_TYPES = ['handshape-name', 'name-handshape', 'fingerspell'] as const satisfies readonly QuestionType[];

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
  /** 眼睛：-0.8 左右是瞇眼，-1 是閉眼（-0.85 以下開始閉上），1 睜大 */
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

/**
 * 多個出處（第 3 波）：一個字串，或字串陣列（第一個是主要出處）。
 * 典型寫法：["https://twtsl.ccu.edu.tw/TSL/...", "https://special.moe.gov.tw/signlanguage/..."]
 * 比法一律照中正辭典的文字說明做，所以有中正連結時放第一個；教育部連結只標「這個詞在教育部辭典的哪裡」。
 */
export const SourceListSchema = z.union([SourceSchema, z.array(SourceSchema).min(1)]);
export type SourceList = z.infer<typeof SourceListSchema>;

/** 中正大學台灣手語線上辭典的網址開頭（有文字說明，比法照這裡做） */
export const CCU_DICTIONARY_PREFIX = 'https://twtsl.ccu.edu.tw/';
/** 教育部常用手語辭典的網址開頭（只拿來規劃和對照，不搬內容） */
export const MOE_DICTIONARY_PREFIX = 'https://special.moe.gov.tw/signlanguage';

/** 出處攤平成陣列（去掉前後空白） */
export function sourcesOf(src: SourceList): string[] {
  return (typeof src === 'string' ? [src] : src).map((x) => x.trim()).filter((x) => x.length > 0);
}
/** 主要出處（第一個） */
export function primarySource(src: SourceList): string {
  return sourcesOf(src)[0] ?? '';
}
/** 出處是否還是「待查」（每一個都是待查或空的） */
export function isSourcePending(src: SourceList): boolean {
  const all = sourcesOf(src);
  return all.length === 0 || all.every((x) => x === SOURCE_PENDING);
}
/** 這個出處是哪個辭典 */
export function sourceKindOf(url: string): 'ccu' | 'moe' | 'other' {
  if (url.startsWith(CCU_DICTIONARY_PREFIX)) return 'ccu';
  if (url.startsWith(MOE_DICTIONARY_PREFIX)) return 'moe';
  return 'other';
}

/** 課綱學習內容條目編號（見 curriculum.ts 的 CURRICULUM_CONTENT），例 "A-I-2" */
export const CurriculumCodeSchema = z.enum(CURRICULUM_CODES as [CurriculumCode, ...CurriculumCode[]]);
/** 教育部辭典的 14 個主題 */
export const MoeCategorySchema = z.enum(MOE_CATEGORIES);

/**
 * 詞的種類（第 3 波）：
 * - word：一般詞（預設，第 1、2 波的 220 詞都是）
 * - handshape：六十基本手勢（symbol = BASIC_HANDSHAPE_NAMES 的名稱，例 "O"、"男"）
 * - zhuyin：注音手勢（symbol = "ㄅ"…）
 * - letter：英文字母（symbol = "A"…，大寫）
 * - number：數字（symbol = "0"…"10"、"百"、"千"、"萬"）
 * 非 word 的詞要寫 symbol；出題器的基礎手勢題只從非 word 的詞出，一般題型也照常可以出。
 */
export const SIGN_KINDS = ['word', 'handshape', 'zhuyin', 'letter', 'number'] as const;
export const SignKindSchema = z.enum(SIGN_KINDS);
export type SignKind = z.infer<typeof SignKindSchema>;
export const SIGN_KIND_LABELS: Record<SignKind, string> = {
  word: '詞',
  handshape: '基本手勢',
  zhuyin: '注音',
  letter: '英文字母',
  number: '數字',
};

export const SignSchema = z.object({
  id: SignIdSchema,
  /** 種類，不寫 = word（見 SIGN_KINDS） */
  kind: SignKindSchema.default('word'),
  /** 中文詞，例「我」；基礎手勢寫顯示名稱，例「ㄅ」「A」「男（基本手勢）」 */
  gloss: z.string().min(1),
  /**
   * 基礎手勢代表的符號（kind ≠ word 必填，validate-content 會檢查）：
   * 注音 "ㄅ"、字母 "A"、數字 "3"、六十基本手勢的官方名稱 "男"。指拼和覆蓋率都靠它對照（見 curriculum.ts）。
   */
  symbol: z.string().min(1).optional(),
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
  /** 出處：一個字串或陣列（中正連結放第一個，教育部連結可以並列，見 SourceListSchema） */
  source: SourceListSchema,
  /** 出處的顯示文字，例「台灣手語線上辭典「我_B」」 */
  sourceLabel: z.string().optional(),
  /** 這個詞在教育部辭典的主題（覆蓋率報告用；同詞多主題時寫主要那個） */
  moeCategory: MoeCategorySchema.optional(),
  /** 教育部辭典標的級別：common = 常用、advanced = 進階 */
  moeLevel: z.enum(['common', 'advanced']).optional(),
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
 * - unit-exam：單元考，每單元最後一課（單元 0 和 track = knowledge 的單元除外）
 * - knowledge：知識課（第 3 波）。沒有新詞，內容是 knowledgeId 指到的 KnowledgeArticle（文字段落＋選擇題）。
 *   課後小考從文章的 questions 出（written 題型）。
 */
export const LESSON_KINDS = ['intro', 'lesson', 'unit-exam', 'knowledge'] as const;
export type LessonKind = (typeof LESSON_KINDS)[number];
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
  /** 知識課的文章 id（kind = knowledge 必填，見 KnowledgeArticle） */
  knowledgeId: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).optional(),
  /** 這課對應的課綱學習內容條目，例 ["A-I-2", "Ba-I-1"]（覆蓋率報告用） */
  curriculum: z.array(CurriculumCodeSchema).optional(),
  /**
   * 指拼練習詞（基礎手勢課用）：text 是要拼的注音或英文，例 "ㄇㄠ"、"TSL"；zh 是意思（選填）。
   * 出題器的 fingerspell 題從這裡抽，用 spellText() 換成一串 Sign。
   */
  fingerspell: z.array(z.object({ text: z.string().min(1), zh: z.string().optional() })).optional(),
});
export type Lesson = z.infer<typeof LessonSchema>;
export type LessonInput = z.input<typeof LessonSchema>;

/**
 * 學習階段。intro = 入門；stage-1～stage-5 對應課綱第一～第五學習階段（第 3 波加 stage-4、stage-5）。
 */
export const STAGES = ['intro', 'stage-1', 'stage-2', 'stage-3', 'stage-4', 'stage-5'] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABELS: Record<Stage, string> = {
  intro: '入門',
  'stage-1': '第一階段',
  'stage-2': '第二階段',
  'stage-3': '第三階段',
  'stage-4': '第四階段',
  'stage-5': '第五階段',
};

/**
 * 單元的軌道（第 3 波）：
 * - core：主線課程（單元 0–11 與課綱第 4、5 階段的單元）
 * - basics：基礎手勢（六十基本手勢、注音、字母、數字）
 * - vocab：大量詞彙（依教育部主題拆的詞彙單元，可選修）
 * - knowledge：知識課（聾文化、聾人社群、翻譯員倫理、法令、語法說明）
 */
export const UNIT_TRACKS = ['core', 'basics', 'vocab', 'knowledge'] as const;
export type UnitTrack = (typeof UNIT_TRACKS)[number];
export const UNIT_TRACK_LABELS: Record<UnitTrack, string> = {
  core: '主線',
  basics: '基礎手勢',
  vocab: '詞彙擴充',
  knowledge: '知識',
};

/**
 * 單元編號區段：每個軌道／session 用自己的區段，才不會撞號（UnitId 0–999）。
 * 區段內不必連號；單元地圖的順序看路線的 units 陣列，不看編號大小。
 * 但「之前學過」（signsLearnedThrough、句子可用性）是照「單元編號、課序」排的，
 * 所以要被句子引用的詞，所在單元的編號要比句子小。
 */
export const UNIT_ID_RANGES = {
  /** 核心課程（第 1、2 波）：0–11 */
  core: [0, 11],
  /** 課綱第 4、5 階段的主線單元：12–29 */
  stage45: [12, 29],
  /** 基礎手勢：50–59（編號大於核心，但不依賴核心的詞） */
  basics: [50, 59],
  /** 知識課：60–99 */
  knowledge: [60, 99],
  /** 詞彙擴充：100–999（每個教育部主題 50 號，見 VOCAB_UNIT_RANGES） */
  vocab: [100, 999],
} as const satisfies Record<string, readonly [number, number]>;

/**
 * 詞彙擴充單元（track = vocab）依教育部主題分的編號區段，每個主題 50 號。
 * 詞彙單元的句子只能用「編號比較小的單元」教過的詞（核心 0–29 一定可以用）。
 */
export const VOCAB_UNIT_RANGES: Record<MoeCategory, readonly [number, number]> = {
  人物: [100, 149],
  '數字、日期': [150, 199],
  飲食: [200, 249],
  '動、植物、水果': [250, 299],
  氣候: [300, 349],
  '常用地名、國名': [350, 399],
  日常用品: [400, 449],
  教育: [450, 499],
  '醫療、運動': [500, 549],
  交通: [550, 599],
  情緒: [600, 649],
  法律: [650, 699],
  資訊: [700, 749],
  其他: [750, 799],
};

export const UnitSchema = z.object({
  id: UnitIdSchema,
  title: z.string().min(1),
  /** 主題，例「人稱」 */
  theme: z.string().min(1),
  stage: z.enum(STAGES),
  /** 軌道，不寫 = core */
  track: z.enum(UNIT_TRACKS).default('core'),
  /** 雙視角重點（curriculum.md 的最後一欄） */
  viewpointFocus: z.string().optional(),
  /** 這個單元的課，照順序 */
  lessons: z.array(LessonIdSchema).min(1),
  /** 單元整體對應的課綱學習內容條目（課的 curriculum 會再細分；覆蓋率兩邊都算） */
  curriculum: z.array(CurriculumCodeSchema).optional(),
  /** 詞彙單元對應的教育部主題 */
  moeCategory: MoeCategorySchema.optional(),
});
export type Unit = z.infer<typeof UnitSchema>;
export type UnitInput = z.input<typeof UnitSchema>;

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
 * 五之二、知識課（第 3 波）：聾文化、聾人社群、翻譯員倫理、法令、語法說明
 * 給檢定學科（丙、乙級）和課綱的文化條目（Bc、Ba-V-3…）用。
 * 內容是文字段落＋選擇題；每一段都要有 source（書目、法規條文網址、課綱條目…），
 * 不能抄檢定題庫原文、不能搬教育部的例句或短文。
 * ================================================================ */

/** 知識課主題 */
export const KNOWLEDGE_TOPICS = [
  'deaf-culture',
  'deaf-community',
  'history',
  'interpreter-ethics',
  'law',
  'grammar',
  'technology',
  'hearing-loss',
] as const;
export type KnowledgeTopic = (typeof KNOWLEDGE_TOPICS)[number];
export const KNOWLEDGE_TOPIC_LABELS: Record<KnowledgeTopic, string> = {
  'deaf-culture': '聾文化',
  'deaf-community': '聾人社群與資源',
  history: '台灣手語的歷史',
  'interpreter-ethics': '翻譯員倫理與工作方法',
  law: '法令與權益',
  grammar: '語法說明',
  technology: '輔助科技',
  'hearing-loss': '聽障成因與類型',
};

/** 知識文章 id：小寫英數和連字號，檔名要等於 id（knowledge/<id>.json） */
export const KnowledgeIdSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, '知識文章 id 只能用小寫英數和連字號');

/** 文章的一段 */
export const KnowledgeSectionSchema = z.object({
  /** 小標題，例「為什麼叫『聾人』不叫『聽障者』」 */
  heading: z.string().min(1),
  /** 段落（每個元素一段，短句為主） */
  paragraphs: z.array(z.string().min(1)).min(1),
  /** 這一段的出處（必填；自己整理的寫書目或網址，不能只寫「自編」） */
  source: SourceListSchema,
  sourceLabel: z.string().optional(),
  /** 語法說明用：示範句（要已存在、詞都學過才會播），例 ["s-3-2-1"] */
  exampleSentences: z.array(SentenceIdSchema).optional(),
  /** 示範詞 */
  exampleSigns: z.array(SignIdSchema).optional(),
});
export type KnowledgeSection = z.infer<typeof KnowledgeSectionSchema>;

export const KnowledgeArticleSchema = z.object({
  id: KnowledgeIdSchema,
  title: z.string().min(1),
  topic: z.enum(KNOWLEDGE_TOPICS),
  /** 一句話摘要（課表、單元地圖用） */
  summary: z.string().min(1),
  /** 對應的課綱學習內容條目 */
  curriculum: z.array(CurriculumCodeSchema).optional(),
  /** 跟哪些檢定有關（檢定路線的模擬學科可以從這些文章的 questions 抽題） */
  exams: z.array(z.enum(['grade-c', 'grade-b', 'teach'])).optional(),
  sections: z.array(KnowledgeSectionSchema).min(1),
  /** 課後選擇題（至少 3 題；每題的 source 指向它考的那段出處） */
  questions: z.array(WrittenItemSchema).min(3),
  /** 內容是否由人審過 */
  reviewed: z.boolean(),
  notes: z.string().optional(),
});
export type KnowledgeArticle = z.infer<typeof KnowledgeArticleSchema>;
export type KnowledgeArticleInput = z.input<typeof KnowledgeArticleSchema>;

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
  /** 知識課文章（第 3 波） */
  knowledge: KnowledgeArticle[];
}

/** 空的 ContentBundle */
export function emptyContentBundle(): ContentBundle {
  return { units: [], lessons: [], signs: [], sentences: [], routes: [], exams: [], dialogues: [], knowledge: [] };
}

/**
 * src/content/ 底下的檔案位置（相對 src/content/）。
 * 網站（import.meta.glob）和 scripts/validate-content.ts（讀檔）都照這個找檔案，
 * 再交給 assembleContentBundle() 組起來。
 *
 * 一開始就載（目錄，首頁要用，要小）：
 * - units.json：Unit[]（第 1、2 波的單元 0–11）
 * - units/*.json：Unit[]（第 3 波起，每個 session 各寫自己的檔，例 "units/basics.json"，避免同一個檔衝突）
 * - routes.json：Route[]
 * - lessons/*.json：每檔一個 Lesson，檔名 "1-4.json"
 * - exams/*.json：每檔一個 ExamSet
 * - dialogues/*.json：每檔 Dialogue[]
 *
 * 依單元動態載入（第 3 波起；檔名一定要是 unit-<單元編號>[-任意].json，例 "unit-01.json"、"unit-120-b.json"）：
 * - signs/*.json：每檔 Sign[]，裡面每個詞的 lesson 都要屬於檔名那個單元
 * - sentences/*.json：每檔 Sentence[]，同上
 *   一個單元可以有好幾個檔（不同 session 各寫各的），會一起載入。
 *
 * 用到才載：
 * - knowledge/<id>.json：每檔一個 KnowledgeArticle，檔名要等於 id
 */
export const CONTENT_LAYOUT = {
  units: 'units.json',
  unitFiles: 'units/',
  routes: 'routes.json',
  lessons: 'lessons/',
  signs: 'signs/',
  sentences: 'sentences/',
  exams: 'exams/',
  dialogues: 'dialogues/',
  knowledge: 'knowledge/',
} as const;

/**
 * 依單元分檔的檔名 → 單元編號。"signs/unit-01.json" → 1、"sentences/unit-120-b.json" → 120；不合規則回傳 null。
 */
export function unitOfContentFile(file: string): UnitId | null {
  const m = /(?:^|\/)unit-0*(\d+)(?:-[^/]*)?\.json$/.exec(file);
  return m ? Number(m[1]) : null;
}

export interface ContentIssue {
  /** 哪個檔案（相對 src/content/） */
  file: string;
  /** 錯在哪裡，例 "[2].elements.face" */
  path: string;
  message: string;
}

/**
 * 把「檔名 → JSON 內容」組成 ContentBundle，並回報格式錯誤。
 * 只檢查格式（zod）和「檔名跟內容對不對得起來」；跨檔案規則（詞先學過、每課詞數…）在 scripts/content-rules.ts。
 * key 是相對 src/content/ 的路徑，例 "lessons/1-1.json"。不符合 CONTENT_LAYOUT 的檔案會忽略。
 * 可以只給一部分檔案（例如只給某單元的 signs/、sentences/），動態載入就是這樣用的。
 */
export function assembleContentBundle(files: Record<string, unknown>): { bundle: ContentBundle; issues: ContentIssue[] } {
  const bundle = emptyContentBundle();
  const issues: ContentIssue[] = [];

  const take = <T>(file: string, schema: z.ZodType<T>, data: unknown): T | null => {
    const r = schema.safeParse(data);
    if (r.success) return r.data;
    for (const iss of r.error.issues) {
      issues.push({ file, path: iss.path.map((p) => (typeof p === 'number' ? `[${p}]` : `.${String(p)}`)).join(''), message: iss.message });
    }
    return null;
  };
  /** 依單元分檔的檔案：檔名要是 unit-<N>，內容的課要屬於單元 N */
  const checkUnitFile = (file: string, items: { id: string; lesson: LessonId }[]) => {
    const unit = unitOfContentFile(file);
    if (unit === null) {
      issues.push({ file, path: '', message: '檔名要是 unit-<單元編號>[-任意].json（依單元動態載入靠檔名分組）' });
      return;
    }
    items.forEach((it, i) => {
      if (parseLessonId(it.lesson).unit !== unit) {
        issues.push({ file, path: `[${i}].lesson`, message: `${it.id} 屬於課 ${it.lesson}，不是這個檔案的單元 ${unit}` });
      }
    });
  };

  const keys = Object.keys(files).sort();
  for (const raw of keys) {
    const file = raw.replace(/^\.?\/?/, '');
    const data = files[raw];
    const inDir = (dir: string) => file.startsWith(dir) && file.endsWith('.json') && !file.slice(dir.length).includes('/');
    if (file === CONTENT_LAYOUT.units || inDir(CONTENT_LAYOUT.unitFiles)) bundle.units.push(...(take(file, z.array(UnitSchema), data) ?? []));
    else if (file === CONTENT_LAYOUT.routes) bundle.routes.push(...(take(file, z.array(RouteSchema), data) ?? []));
    else if (inDir(CONTENT_LAYOUT.lessons)) {
      const l = take(file, LessonSchema, data);
      if (l) bundle.lessons.push(l);
    } else if (inDir(CONTENT_LAYOUT.signs)) {
      const list = take(file, z.array(SignSchema), data) ?? [];
      checkUnitFile(file, list);
      bundle.signs.push(...list);
    } else if (inDir(CONTENT_LAYOUT.sentences)) {
      const list = take(file, z.array(SentenceSchema), data) ?? [];
      checkUnitFile(file, list);
      bundle.sentences.push(...list);
    } else if (inDir(CONTENT_LAYOUT.exams)) {
      const e = take(file, ExamSetSchema, data);
      if (e) bundle.exams.push(e);
    } else if (inDir(CONTENT_LAYOUT.dialogues)) bundle.dialogues.push(...(take(file, z.array(DialogueSchema), data) ?? []));
    else if (inDir(CONTENT_LAYOUT.knowledge)) {
      const k = take(file, KnowledgeArticleSchema, data);
      if (k) {
        if (`${CONTENT_LAYOUT.knowledge}${k.id}.json` !== file) issues.push({ file, path: '.id', message: `檔名要等於 id（${k.id}.json）` });
        bundle.knowledge.push(k);
      }
    }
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

/** 句子 id 慣例 "s-<單元>-<課>-<第幾句>" → 單元編號；不合慣例回傳 null */
export function unitOfSentenceId(id: SentenceId): UnitId | null {
  const m = /^s-(\d+)-\d+-/.exec(id);
  return m ? Number(m[1]) : null;
}

/* ================================================================
 * 七、指拼（第 3 波）
 * ================================================================ */

/**
 * 把要拼的文字換成一串基礎手勢 Sign id。
 * 每個字元（正規化後，見 normalizeSpellingChar）去找 symbol 相同、kind 是 zhuyin 或 letter 的詞；
 * 有任何一個字元找不到就回傳 null。聲調、空白會略過。
 * 例：spellText("ㄇㄠ", signs) → ["zy-m", "zy-ao"]；spellText("tsl", signs) → ["abc-t", "abc-s", "abc-l"]
 */
export function spellText(text: string, signs: Iterable<Sign>): SignId[] | null {
  const bySymbol = new Map<string, SignId>();
  for (const s of signs) {
    if ((s.kind === 'zhuyin' || s.kind === 'letter') && s.symbol) {
      const key = [...s.symbol].map(normalizeSpellingChar).join('');
      if (!bySymbol.has(key)) bySymbol.set(key, s.id);
    }
  }
  const out: SignId[] = [];
  for (const ch of text) {
    const key = normalizeSpellingChar(ch);
    if (key === '') continue;
    const id = bySymbol.get(key);
    if (!id) return null;
    out.push(id);
  }
  return out.length > 0 ? out : null;
}

/* ================================================================
 * 八、內容查詢介面（ContentRepository）
 *
 * 第 3 波起改成「兩層」：
 * 1. 目錄（一開始就有）：units、lessons、routes、exams、dialogues。首頁、單元地圖、解鎖只用這些。
 * 2. 詞、句子（依單元動態載入）、知識文章（用到才載）。
 *
 * 同步的 getSign／getSentence／getKnowledge 只查「已經載入的」，沒載入回傳 undefined。
 * 所以：要用詞或句子之前，先 await 對應的 load*／ensure*。
 * 網站裡由 src/app/content-gate.tsx 在換頁時依網址載好，頁面元件不用自己 await；
 * 測試、腳本用 createContentRepository(bundle)（不給 loaders）就是「全部已載入」，行為跟以前一樣。
 * ================================================================ */

export interface ContentRepository {
  /**
   * 目前已載入的內容。目錄部分一開始就齊全；signs、sentences、knowledge 只有已載入的。
   * 載入新單元會「就地」加進這些陣列（同一個物件），所以不要把它當成不變的快照拿來做 memo 依據，
   * 改用 version。
   */
  readonly bundle: ContentBundle;
  /** 每載入一次新內容就 +1（React 用 useSyncExternalStore 搭 subscribe） */
  readonly version: number;
  /** 載入新內容時通知；回傳取消訂閱 */
  subscribe(listener: () => void): () => void;

  getSign(id: SignId): Sign | undefined;
  getSentence(id: SentenceId): Sentence | undefined;
  getLesson(id: LessonId): Lesson | undefined;
  getUnit(id: UnitId): Unit | undefined;
  getRoute(id: RouteId): Route | undefined;
  getExam(id: string): ExamSet | undefined;
  getDialogue(id: string): Dialogue | undefined;
  /** 已載入的知識文章（先 await loadKnowledge） */
  getKnowledge(id: string): KnowledgeArticle | undefined;
  /** 全部的課，依單元、課序排好（目錄，不用等載入） */
  lessonsInOrder(): Lesson[];
  /** 某課（含）之前教過的所有詞 id（不含 demoSigns；目錄就算得出來，不用等載入） */
  signsLearnedThrough(lessonId: LessonId): SignId[];
  /** 句子的詞是否全部在某課（含）之前學過（句子要已載入，否則回傳 false） */
  isSentenceAvailable(sentenceId: SentenceId, throughLessonId: LessonId): boolean;

  /* ---------- 動態載入（第 3 波） ---------- */

  /** 這個詞屬於哪個單元（從目錄的 newSigns／demoSigns 查，不用載入）；查不到回傳 undefined */
  unitOfSign(id: SignId): UnitId | undefined;
  /** 這個句子屬於哪個單元（從目錄的課查，查不到就照 id 慣例 s-<單元>-…）；都查不到回傳 undefined */
  unitOfSentence(id: SentenceId): UnitId | undefined;
  /** 這個單元的詞和句子是否已載入（沒有任何詞句檔的單元一律算已載入） */
  isUnitLoaded(unit: UnitId): boolean;
  /** 載入這些單元的詞和句子（已載入的直接略過；同時呼叫會共用同一次載入） */
  loadUnits(units: Iterable<UnitId>): Promise<void>;
  /**
   * 載入某課（含）之前所有課的單元。onlyUnits：只載這些單元（例如路線的 units），
   * 詞量大時避免把沒選的詞彙單元也載進來。
   */
  loadThrough(lessonId: LessonId, opts?: { onlyUnits?: Iterable<UnitId> }): Promise<void>;
  /** 確保這些詞已載入（依 unitOfSign 找單元；查不到單元的詞會退回 loadAll） */
  ensureSigns(ids: Iterable<SignId>): Promise<void>;
  /** 確保這些句子已載入；withSigns = 連句子裡的詞一起載 */
  ensureSentences(ids: Iterable<SentenceId>, opts?: { withSigns?: boolean }): Promise<void>;
  /** 載入一篇知識文章；不存在回傳 undefined */
  loadKnowledge(id: string): Promise<KnowledgeArticle | undefined>;
  /** 全部載入（腳本、測試、匯出用；網站頁面不要用） */
  loadAll(): Promise<void>;
}

/**
 * 動態載入器（src/content/index.ts 用 import.meta.glob 建）。
 * - units：單元編號 → 載入那個單元所有的 signs/、sentences/ 檔，回傳「檔名 → JSON」（檔名相對 src/content/）
 * - knowledge：文章 id → 載入那篇的 JSON
 * - onIssues：載入的檔案格式有錯時呼叫（開發模式印警告用）
 */
export interface ContentLoaders {
  units: Partial<Record<UnitId, () => Promise<Record<string, unknown>>>>;
  knowledge: Record<string, () => Promise<unknown>>;
  onIssues?: (issues: ContentIssue[]) => void;
}

/**
 * 用 ContentBundle 建一個 ContentRepository。
 * - 不給 loaders：bundle 就是全部內容，全部算已載入（測試、腳本、範例內容用）。
 * - 給 loaders：bundle 只放目錄（units、lessons、routes、exams、dialogues），詞句依單元動態載入。
 */
export function createContentRepository(bundle: ContentBundle, loaders?: ContentLoaders): ContentRepository {
  if (!bundle.knowledge) bundle.knowledge = [];
  const signs = new Map(bundle.signs.map((s) => [s.id, s]));
  const sentences = new Map(bundle.sentences.map((s) => [s.id, s]));
  const knowledge = new Map(bundle.knowledge.map((k) => [k.id, k]));
  const lessons = new Map(bundle.lessons.map((l) => [l.id, l]));
  const units = new Map(bundle.units.map((u) => [u.id, u]));
  const routes = new Map(bundle.routes.map((r) => [r.id, r]));
  const exams = new Map(bundle.exams.map((e) => [e.id, e]));
  const dialogues = new Map(bundle.dialogues.map((d) => [d.id, d]));
  const ordered = bundle.lessons.slice().sort(compareLessons);

  // 目錄索引：詞、句子 → 單元
  const signUnit = new Map<SignId, UnitId>();
  const sentenceUnit = new Map<SentenceId, UnitId>();
  // 先看「當新詞教」的課（詞檔就在那個單元）；demoSigns 只是借來示範，最後才補
  for (const l of ordered) {
    for (const id of l.newSigns) if (!signUnit.has(id)) signUnit.set(id, l.unit);
    for (const id of l.sentences) if (!sentenceUnit.has(id)) sentenceUnit.set(id, l.unit);
  }
  for (const l of ordered) for (const id of l.demoSigns ?? []) if (!signUnit.has(id)) signUnit.set(id, l.unit);
  for (const s of bundle.signs) if (!signUnit.has(s.id)) signUnit.set(s.id, parseLessonId(s.lesson).unit);

  // 載入狀態
  const loadedUnits = new Set<UnitId>();
  const pending = new Map<UnitId, Promise<void>>();
  const listeners = new Set<() => void>();
  let version = 0;
  const bump = () => {
    version++;
    for (const fn of listeners) fn();
  };

  const isUnitLoaded = (u: UnitId) => !loaders || !loaders.units[u] || loadedUnits.has(u);

  const addLoaded = (files: Record<string, unknown>) => {
    const { bundle: part, issues } = assembleContentBundle(files);
    if (issues.length > 0) loaders?.onIssues?.(issues);
    for (const s of part.signs) {
      if (signs.has(s.id)) continue;
      signs.set(s.id, s);
      bundle.signs.push(s);
      if (!signUnit.has(s.id)) signUnit.set(s.id, parseLessonId(s.lesson).unit);
    }
    for (const s of part.sentences) {
      if (sentences.has(s.id)) continue;
      sentences.set(s.id, s);
      bundle.sentences.push(s);
    }
  };

  const loadUnit = (u: UnitId): Promise<void> => {
    if (isUnitLoaded(u)) return Promise.resolve();
    const inflight = pending.get(u);
    if (inflight) return inflight;
    const p = loaders!.units[u]!()
      .then((files) => {
        addLoaded(files);
        loadedUnits.add(u);
        pending.delete(u);
        bump();
      })
      .catch((e: unknown) => {
        pending.delete(u);
        throw e;
      });
    pending.set(u, p);
    return p;
  };

  const loadUnits = async (list: Iterable<UnitId>) => {
    await Promise.all([...new Set(list)].map(loadUnit));
  };

  const loadAll = () => loadUnits(Object.keys(loaders?.units ?? {}).map(Number));

  const learnedThrough = (lessonId: LessonId): SignId[] => {
    const target = lessons.get(lessonId) ?? { ...parseLessonId(lessonId) };
    const out: SignId[] = [];
    for (const l of ordered) {
      if (compareLessons(l, target) > 0) break;
      out.push(...l.newSigns);
    }
    return out;
  };

  const ensureSigns = async (ids: Iterable<SignId>) => {
    const need = new Set<UnitId>();
    let unknown = false;
    for (const id of ids) {
      if (signs.has(id)) continue;
      const u = signUnit.get(id);
      if (u === undefined) unknown = true;
      else need.add(u);
    }
    if (unknown) await loadAll();
    else await loadUnits(need);
  };

  const loadKnowledge = async (id: string): Promise<KnowledgeArticle | undefined> => {
    const have = knowledge.get(id);
    if (have) return have;
    const loader = loaders?.knowledge[id];
    if (!loader) return undefined;
    const { bundle: part, issues } = assembleContentBundle({ [`${CONTENT_LAYOUT.knowledge}${id}.json`]: await loader() });
    if (issues.length > 0) loaders?.onIssues?.(issues);
    const k = part.knowledge[0];
    if (!k) return undefined;
    if (!knowledge.has(k.id)) {
      knowledge.set(k.id, k);
      bundle.knowledge.push(k);
      bump();
    }
    return k;
  };

  return {
    bundle,
    get version() {
      return version;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getSign: (id) => signs.get(id),
    getSentence: (id) => sentences.get(id),
    getLesson: (id) => lessons.get(id),
    getUnit: (id) => units.get(id),
    getRoute: (id) => routes.get(id),
    getExam: (id) => exams.get(id),
    getDialogue: (id) => dialogues.get(id),
    getKnowledge: (id) => knowledge.get(id),
    lessonsInOrder: () => ordered.slice(),
    signsLearnedThrough: learnedThrough,
    isSentenceAvailable(sentenceId, throughLessonId) {
      const s = sentences.get(sentenceId);
      if (!s) return false;
      const learned = new Set(learnedThrough(throughLessonId));
      return s.gloss.every((g) => learned.has(g));
    },

    unitOfSign: (id) => signUnit.get(id),
    unitOfSentence: (id) => sentenceUnit.get(id) ?? unitOfSentenceId(id) ?? undefined,
    isUnitLoaded,
    loadUnits,
    loadThrough(lessonId, opts) {
      const target = lessons.get(lessonId) ?? { ...parseLessonId(lessonId) };
      const only = opts?.onlyUnits ? new Set(opts.onlyUnits) : null;
      const need = new Set<UnitId>();
      for (const l of ordered) {
        if (compareLessons(l, target) > 0) break;
        if (!only || only.has(l.unit) || l.unit === target.unit) need.add(l.unit);
      }
      need.add(target.unit);
      return loadUnits(need);
    },
    ensureSigns,
    async ensureSentences(ids, opts) {
      const list = [...ids];
      const need = new Set<UnitId>();
      let unknown = false;
      for (const id of list) {
        if (sentences.has(id)) continue;
        const u = sentenceUnit.get(id) ?? unitOfSentenceId(id);
        if (u === null || u === undefined) unknown = true;
        else need.add(u);
      }
      if (unknown) await loadAll();
      else await loadUnits(need);
      if (opts?.withSigns) await ensureSigns(list.flatMap((id) => sentences.get(id)?.gloss ?? []));
    },
    loadKnowledge,
    async loadAll() {
      await loadAll();
      await Promise.all(Object.keys(loaders?.knowledge ?? {}).map((id) => loadKnowledge(id)));
    },
  };
}

/** 型別輔助：讓 curriculum.ts 的型別也能從 content 匯入 */
export type { CurriculumCode, MoeCategory };
