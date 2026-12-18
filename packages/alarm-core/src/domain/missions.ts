import type {
  AlarmMissionType,
  MathMissionChallenge,
  MathQuestion,
  MemoryMissionChallenge,
  MissionChallenge,
  TypeMissionChallenge,
} from '../types/alarm.types';

const TYPING_PHRASES = [
  '오늘의 집중이 내일의 여유를 만듭니다',
  '지금 바로 일어나 물 한 잔을 마시자',
  '작은 루틴 하나가 하루의 리듬을 바꾼다',
  '깊은 호흡과 스트레칭으로 몸을 깨우자',
  '미루지 않고 첫 5분을 시작하면 절반은 성공이다',
  '맑은 정신으로 오늘의 핵심 목표를 완수하자',
] as const;

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function generateMathMission(count = 3): MathMissionChallenge {
  const questions: MathQuestion[] = [];
  for (let i = 0; i < count; i += 1) {
    const mode = i % 3;
    if (mode === 0) {
      const a = randomInt(14, 49);
      const b = randomInt(12, 39);
      questions.push({ prompt: `${a} + ${b} = ?`, answer: a + b });
    } else if (mode === 1) {
      const a = randomInt(45, 95);
      const b = randomInt(11, 38);
      questions.push({ prompt: `${a} - ${b} = ?`, answer: a - b });
    } else {
      const a = randomInt(6, 12);
      const b = randomInt(3, 9);
      questions.push({ prompt: `${a} × ${b} = ?`, answer: a * b });
    }
  }
  return { kind: 'MATH', questions };
}

export function generateTypingMission(): TypeMissionChallenge {
  const idx = randomInt(0, TYPING_PHRASES.length - 1);
  return {
    kind: 'TYPE',
    targetPhrase: TYPING_PHRASES[idx],
  };
}

export function validateTypingAnswer(expected: string, actual: string): boolean {
  const normExpected = expected.normalize('NFC').replace(/\s+/g, ' ').trim();
  const normActual = actual.normalize('NFC').replace(/\s+/g, ' ').trim();
  return normExpected.length > 0 && normExpected === normActual;
}

export function generateMemoryMission(steps = 4): MemoryMissionChallenge {
  const sequence: number[] = [];
  for (let i = 0; i < steps; i += 1) {
    let next = randomInt(0, 8);
    if (sequence.length > 0 && next === sequence[sequence.length - 1]) {
      next = (next + 3) % 9;
    }
    sequence.push(next);
  }
  return {
    kind: 'MEMORY',
    gridSize: 9,
    sequence,
  };
}

export function createMissionChallenge(type: AlarmMissionType): MissionChallenge | null {
  if (type === 'MATH') return generateMathMission(3);
  if (type === 'TYPE') return generateTypingMission();
  if (type === 'MEMORY') return generateMemoryMission(4);
  return null;
}
