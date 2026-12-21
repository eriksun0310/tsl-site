/**
 * 考試模組（S3）。實作 src/contracts/quiz.ts 的 QuizModule：
 * 組卷（generate.ts）、7 種題型出題器（builders.ts）、改題算分（grade.ts）。
 */
import type { QuizModule } from '@/contracts/quiz';
import { generateQuiz } from './generate';
import { grade, summarize } from './grade';

export const quizModule: QuizModule = { generateQuiz, grade, summarize };
