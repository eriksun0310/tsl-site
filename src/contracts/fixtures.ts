/**
 * 測試和 stub 用的範例內容。
 *
 * - 「我、你、他」的姿勢資料和說明照搬 reference/prototype/index.html（原型已對照辭典手工調整，仍是 reviewed: false）。
 * - 其他詞只有 id 和中文，比法一律寫「待查」、motion: null。不要把這裡的內容當成正式課程；
 *   正式內容由 S5 寫在 src/content/。
 */
import type { ContentBundle, Sign, SignInput, Sentence, Lesson, Unit, Route, ExamSet, Dialogue } from './content';
import { SignSchema, SentenceSchema, LessonSchema, UnitSchema, RouteSchema, ExamSetSchema, DialogueSchema } from './content';
import { buildSimpleSignMotion, HANDSHAPES } from './pose-helpers';

const DICT = 'https://twtsl.ccu.edu.tw/TSL/en.php';

const WO: SignInput = {
  id: 'wo',
  gloss: '我',
  lesson: '1-1',
  hands: 'one',
  referent: 'self',
  handshapeTag: '食指',
  elements: {
    handshape: '握拳，食指伸出',
    location: '胸口中間',
    movement: '拳頭貼上胸口，食指點一下',
    orientation: '手背朝外，指尖朝向自己',
    face: '自然',
  },
  confusables: [{ signId: 'ni', diff: '三個詞都用食指：「我」指自己胸口，「你」指正前方的人。' }],
  mineCaption: {
    shoulder: '從自己{慣用}肩後看：拳頭貼在胸口中間，食指往內點自己。',
    eyes: '你看到自己{慣用}手的手背貼在胸前，食指往內點胸口，前臂幾乎水平，手肘在腰側。',
    top: '從正上方看（畫面上方是前方）：你的{慣用}手放在胸口正前方，食指往內點自己的胸口。',
  },
  motion: buildSimpleSignMotion(
    {
      position: [-0.09, -0.15, 0.195],
      fingerDir: [1, 0.15, 0],
      palmNormal: [0, 0, -1],
      shape: { thumb: 1, index: [1.5, 0.1, 0.05], middle: 1, ring: 1, pinky: 1 },
    },
    [0, 0, 0.03],
    0.22,
    { markers: [{ kind: 'ring', position: [-0.01, -0.13, 0.13], from: 0.6, to: 1.6 }] },
  ),
  source: DICT,
  sourceLabel: '台灣手語線上辭典「我_B」',
  reviewed: false,
};

const NI: SignInput = {
  id: 'ni',
  gloss: '你',
  lesson: '1-1',
  hands: 'one',
  referent: 'addressee',
  handshapeTag: '食指',
  elements: {
    handshape: '握拳，食指伸出',
    location: '下巴高度、靠近身體',
    movement: '食指朝對方指一下',
    orientation: '指尖朝向對方',
    face: '自然',
  },
  confusables: [
    { signId: 'ta', diff: '「你」指正前方的人，「他」往側邊指、頭也轉過去。' },
    { signId: 'wo', diff: '「我」指自己胸口，「你」指正前方的人。' },
  ],
  mineCaption: {
    shoulder: '從自己{慣用}肩後看：食指指向前面的人（藍色）。',
    eyes: '手抬到下巴前方，食指往正前方指出去，手在畫面{慣用}邊。',
    top: '從正上方看（畫面上方是前方）：食指從{慣用}手往正前方指出去。',
  },
  motion: buildSimpleSignMotion(
    { position: [-0.08, -0.06, 0.33], fingerDir: [0.05, 0.12, 1], palmNormal: [0.3, -0.95, 0.1], shape: HANDSHAPES.point },
    -0.04,
    0.08,
    { markers: [{ kind: 'arrow', length: 0.07, from: 0.6, to: 1.6 }] },
  ),
  source: DICT,
  sourceLabel: '台灣手語線上辭典「你」',
  reviewed: false,
};

const TA: SignInput = {
  id: 'ta',
  gloss: '他',
  lesson: '1-1',
  hands: 'one',
  referent: 'third',
  handshapeTag: '食指',
  framing: 'wide',
  elements: {
    handshape: '握拳，食指伸出',
    location: '慣用手那側、肩膀高度',
    movement: '食指水平往旁邊指，頭跟著轉過去',
    orientation: '手背朝上，指尖朝旁邊',
    face: '自然',
  },
  confusables: [{ signId: 'ni', diff: '「你」指正前方的人，「他」往側邊指、頭也轉過去。' }],
  mineCaption: {
    shoulder: '從自己{慣用}肩後看：食指水平指向{慣用}邊的人（黃色），頭也轉過去看。',
    eyes: '手抬到{慣用}肩高度，食指水平往你的{慣用}邊指出去。（比的時候頭也要轉過去看，這裡畫面固定朝前，方便看清楚方向）',
    top: '手抬到{慣用}肩高度，食指水平往你的{慣用}邊指出去。（比的時候頭也要轉過去看，這裡畫面固定朝前，方便看清楚方向）',
  },
  motion: buildSimpleSignMotion(
    { position: [-0.33, -0.04, 0.3], fingerDir: [-0.85, 0.4, 0.25], palmNormal: [0.1, -1, 0.15], shape: HANDSHAPES.point },
    -0.04,
    0.08,
    {
      elbowPole: [-0.8, -0.8, -0.1],
      // 原型的 head: -0.55 × presence(t)：0.4–0.8 轉過去、1.45–1.85 轉回來
      head: [
        { t: 0, yaw: 0, pitch: 0, roll: 0 },
        { t: 0.4, yaw: 0, pitch: 0, roll: 0 },
        { t: 0.8, yaw: -0.55, pitch: 0, roll: 0 },
        { t: 1.45, yaw: -0.55, pitch: 0, roll: 0 },
        { t: 1.85, yaw: 0, pitch: 0, roll: 0 },
        { t: 2.3, yaw: 0, pitch: 0, roll: 0 },
      ],
      markers: [{ kind: 'arrow', length: 0.2, from: 0.6, to: 1.6 }],
    },
  ),
  source: DICT,
  sourceLabel: '台灣手語線上辭典「他_A」',
  reviewed: false,
};

/** 比法待查的詞（只有 id 和中文） */
function pending(id: string, gloss: string, lesson: string, confusable: string): SignInput {
  return {
    id,
    gloss,
    lesson,
    hands: 'one',
    elements: { handshape: '待查', location: '待查', movement: '待查', orientation: '待查', face: '待查' },
    confusables: [{ signId: confusable, diff: '待查' }],
    motion: null,
    source: '待查',
    reviewed: false,
  };
}

const SIGN_INPUTS: SignInput[] = [
  WO,
  NI,
  TA,
  pending('women', '我們', '1-2', 'nimen'),
  pending('nimen', '你們', '1-2', 'tamen'),
  pending('tamen', '他們', '1-2', 'nimen'),
  pending('mingzi', '名字', '1-3', 'shei'),
  pending('shenme', '什麼', '1-3', 'shei'),
  pending('shei', '誰', '1-3', 'shenme'),
  pending('pengyou', '朋友', '1-4', 'shi'),
  pending('shi', '是', '1-4', 'bushi'),
  pending('bushi', '不是', '1-4', 'shi'),
];

const SENTENCE_INPUTS = [
  { id: 's-1-2-1', zh: '我們', gloss: ['women'], lesson: '1-2', source: '待查', reviewed: false },
  { id: 's-1-2-2', zh: '他們', gloss: ['tamen'], lesson: '1-2', source: '待查', reviewed: false },
  {
    id: 's-1-4-1',
    zh: '他是我朋友。',
    gloss: ['ta', 'wo', 'pengyou'],
    lesson: '1-4',
    source: '待查',
    sourceLabel: 'docs/product-plan.md 資料示意（詞序未查證）',
    reviewed: false,
  },
];

const LESSON_INPUTS = [
  {
    id: '0-1',
    unit: 0,
    order: 1,
    kind: 'intro',
    title: '怎麼看手語',
    goal: '認得左右手標記，知道兩個視角的差別',
    demoSigns: ['wo', 'ni', 'ta'],
    points: ['橘色是右手，藍色是左手', '對方視角：面對面看到的樣子', '我的視角：照這邊比'],
  },
  { id: '1-1', unit: 1, order: 1, kind: 'lesson', title: '我、你、他', goal: '分清楚我、你、他', handshapeFocus: '食指伸出', newSigns: ['wo', 'ni', 'ta'] },
  {
    id: '1-2',
    unit: 1,
    order: 2,
    kind: 'lesson',
    title: '我們、你們、他們',
    goal: '說出一群人',
    handshapeFocus: '食指畫圈',
    newSigns: ['women', 'nimen', 'tamen'],
    sentences: ['s-1-2-1', 's-1-2-2'],
  },
  { id: '1-3', unit: 1, order: 3, kind: 'lesson', title: '名字、什麼、誰', goal: '問名字', handshapeFocus: '疑問表情', newSigns: ['mingzi', 'shenme', 'shei'] },
  {
    id: '1-4',
    unit: 1,
    order: 4,
    kind: 'lesson',
    title: '朋友、是、不是',
    goal: '介紹朋友',
    handshapeFocus: '搖頭否定',
    newSigns: ['pengyou', 'shi', 'bushi'],
    sentences: ['s-1-4-1'],
  },
  { id: '1-5', unit: 1, order: 5, kind: 'unit-exam', title: '單元 1 考試', goal: '抽考 1-1 到 1-4' },
];

const UNIT_INPUTS = [
  { id: 0, title: '怎麼看手語', theme: '五要素、手語空間、播放器用法', stage: 'intro', lessons: ['0-1'] },
  {
    id: 1,
    title: '你、我、他',
    theme: '人稱',
    stage: 'stage-1',
    viewpointFocus: '指向：「我」指自己、「你」指對方',
    lessons: ['1-1', '1-2', '1-3', '1-4', '1-5'],
  },
];

const ROUTE_INPUTS = [
  {
    id: 'hobby',
    name: '興趣入門',
    endpoint: '自我介紹、問候、聊家人日常',
    levelRange: [0, 50],
    units: [0, 1, 2, 3, 4, 5, 6],
    dailyMinutes: 10,
    emphasis: { recognize: 2, direction: 2 },
    graduationExamId: 'grad-hobby',
  },
];

const EXAM_INPUTS = [
  {
    id: 'grad-hobby',
    routeId: 'hobby',
    title: '興趣入門結業考',
    kind: 'graduation',
    sections: [{ kind: 'generated', title: '綜合', questionTypes: ['recognize', 'pick-sign', 'direction'], units: [1], count: 10 }],
    source: '自編',
    reviewed: false,
  },
];

const DIALOGUE_INPUTS = [
  {
    id: 'd-fixture',
    title: '範例對話',
    situation: '測試用',
    unit: 1,
    turns: [
      { speaker: 'partner', sentenceId: 's-1-2-1' },
      { speaker: 'me', sentenceId: 's-1-4-1', hint: '說他是你的朋友' },
    ],
    source: '自編',
    reviewed: false,
  },
];

/** 範例內容（已經過 zod 驗證，帶好預設值） */
export const FIXTURE_BUNDLE: ContentBundle = {
  signs: SIGN_INPUTS.map((s): Sign => SignSchema.parse(s)),
  sentences: SENTENCE_INPUTS.map((s): Sentence => SentenceSchema.parse(s)),
  lessons: LESSON_INPUTS.map((l): Lesson => LessonSchema.parse(l)),
  units: UNIT_INPUTS.map((u): Unit => UnitSchema.parse(u)),
  routes: ROUTE_INPUTS.map((r): Route => RouteSchema.parse(r)),
  exams: EXAM_INPUTS.map((e): ExamSet => ExamSetSchema.parse(e)),
  dialogues: DIALOGUE_INPUTS.map((d): Dialogue => DialogueSchema.parse(d)),
  /** 知識課（第 3 波）：範例內容沒有 */
  knowledge: [],
};
