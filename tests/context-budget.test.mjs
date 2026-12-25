import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  fitMessagesToContextBudget,
  getEffectiveContextSizeForRuntime,
} from '../dist/index.js';

describe('localBackends smart_trim 시스템 프롬프트 보호', () => {
  it('컨텍스트 초과로 smart_trim이 발동해도 [핵심 고정 설정 · 로어북]과 [예시 대화]가 중간 생략으로 잘리지 않고 보존된다', () => {
    const longGeneral = '[캐릭터 설명]\n' + '장황한 배경 묘사 문장입니다. '.repeat(260);
    const mesExample = [
      '[예시 대화]',
      '<START>',
      '사용자: 오늘 연구실 분위기가 어때?',
      '세라: 조용해서 집중하기 딱 좋아. 커피 한 잔 줄까?',
      '',
      '<START>',
      '사용자: 내일 일정은 기억해?',
      '세라: 물론이지, 오전 아홉 시 도서관 앞이야.',
    ].join('\n');
    const postHistory = '[대화 후 지시문]\n항상 반말과 다정한 어조를 유지하세요.';
    const alwaysOnLore = [
      '[핵심 고정 설정 · 로어북]',
      '[로어북: 제국 화폐 규칙]',
      '제국의 화폐는 금화 1매 = 은화 100매이며 모든 상점은 세금을 별도 표기한다.',
      '',
      '[로어북: 금지 마법 조항]',
      '시간 역행 마법은 왕립 아카데미 외부에서 사용 시 즉시 봉인 대상이 된다.',
    ].join('\n');
    const styleRules = '[출력 형식 및 문체 규칙]\n자연스러운 한국어로 응답하세요.';
    const dynamicTurnCtx =
      '<turn_context>\n[활성 로어북 · RAG 컨텍스트]\n' +
      '동적 검색 문맥 참고 문장입니다. '.repeat(220) +
      '\n</turn_context>';

    const systemInstruction = [
      longGeneral,
      mesExample,
      postHistory,
      alwaysOnLore,
      styleRules,
      dynamicTurnCtx,
    ].join('\n\n');

    const messages = [
      { role: 'assistant', content: '첫 인사말입니다. ' + '과거 내용 '.repeat(120) },
      { role: 'user', content: '이전 질문입니다. ' + '대화 기록 '.repeat(120) },
      { role: 'assistant', content: '이전 답변입니다. ' + '대화 기록 '.repeat(120) },
      { role: 'user', content: '지금 현재 질문입니다. ' + '최근 입력 '.repeat(160) },
    ];

    const res = fitMessagesToContextBudget(systemInstruction, messages, {
      activeLlmRuntime: 'api',
      contextSize: 3072,
      contextReserveTokens: 512,
      contextOverflowStrategy: 'smart_trim',
      contextKeepFirstMessage: false,
    });

    assert.equal(res.systemCompacted, true, '시스템 프롬프트 정리가 발동되어야 함');
    assert.ok(
      res.systemInstruction.includes('제국의 화폐는 금화 1매 = 은화 100매이며 모든 상점은 세금을 별도 표기한다.'),
      '첫 번째 always-on 로어북 문단이 원문 그대로 보존되어야 함'
    );
    assert.ok(
      res.systemInstruction.includes('시간 역행 마법은 왕립 아카데미 외부에서 사용 시 즉시 봉인 대상이 된다.'),
      '두 번째 always-on 로어북 문단까지 원문 그대로 보존되어야 함'
    );
    assert.ok(
      res.systemInstruction.includes('세라: 물론이지, 오전 아홉 시 도서관 앞이야.'),
      '[예시 대화](mes_example)의 멀티 문단 내용이 보존되어야 함'
    );
    assert.ok(
      res.systemInstruction.includes('항상 반말과 다정한 어조를 유지하세요.'),
      '[대화 후 지시문](postHistoryInstructions)이 보존되어야 함'
    );
    assert.ok(
      Array.isArray(res.compactedSections) && res.compactedSections.length > 0,
      '정리된 구간 목록이 반환되어야 함'
    );
    assert.ok(
      !res.compactedSections.some((s) => s.includes('핵심 고정 설정')),
      'always-on 로어북은 압축·생략 대상이 아니어야 함'
    );
  });

  it('OpenRouter 원격 API는 기본 contextSize 8192에서도 20,000자 시스템 프롬프트를 중간 생략 없이 보존한다', () => {
    const markerStart = 'OPENROUTER_SYSTEM_START_MARKER';
    const markerMid = 'OPENROUTER_SYSTEM_MIDDLE_MARKER_GEMINI_4_NEON';
    const markerEnd = 'OPENROUTER_SYSTEM_END_MARKER';
    const filler = '세부 세계관 및 캐릭터 행동 지침 문단입니다. '.repeat(450);
    const systemInstruction = `${markerStart}\n\n${filler}\n\n${markerMid}\n\n${filler}\n\n${markerEnd}`;
    assert.ok(systemInstruction.length >= 20000, '테스트 시스템 프롬프트는 20,000자 이상이어야 함');

    const openRouterSettings = {
      activeLlmRuntime: 'api',
      llmBaseUrl: 'https://openrouter.ai/api/v1',
      llmModelName: 'google/gemini-4-neon',
      contextSize: 8192,
      contextReserveTokens: 1024,
      contextOverflowStrategy: 'smart_trim',
      contextKeepFirstMessage: true,
    };

    assert.equal(getEffectiveContextSizeForRuntime(openRouterSettings), 131072);
    assert.equal(
      getEffectiveContextSizeForRuntime({ ...openRouterSettings, contextSize: 262144 }),
      262144
    );
    assert.equal(
      getEffectiveContextSizeForRuntime({
        ...openRouterSettings,
        llmBaseUrl: 'http://192.168.0.10:48720/v1',
      }),
      8192
    );
    assert.equal(
      getEffectiveContextSizeForRuntime({
        ...openRouterSettings,
        llmBaseUrl: 'https://my-pc.tail1234.ts.net:48720/v1',
      }),
      8192
    );

    const messages = [
      { role: 'assistant', content: '도서관 열람실에 오신 것을 환영합니다.' },
      { role: 'user', content: '방금 전 세계관 설정과 중간 마커를 확인해 줘.' },
    ];

    const res = fitMessagesToContextBudget(systemInstruction, messages, openRouterSettings);
    assert.equal(res.effectiveContextSize, 131072);
    assert.equal(res.systemCompacted, false);
    assert.equal(res.trimmedCount, 0);
    assert.equal(res.systemInstruction, systemInstruction);
    assert.ok(!res.systemInstruction.includes('[...컨텍스트 한도 초과로 중간 요약 생략...]'));
    assert.ok(res.systemInstruction.includes(markerStart));
    assert.ok(res.systemInstruction.includes(markerMid));
    assert.ok(res.systemInstruction.includes(markerEnd));

    const compactStrategyRes = fitMessagesToContextBudget(
      systemInstruction,
      [
        { role: 'user', content: '긴 이전 턴 '.repeat(45000) },
        { role: 'user', content: '최신 질문입니다.' },
      ],
      { ...openRouterSettings, contextOverflowStrategy: 'compact_system' }
    );
    assert.equal(compactStrategyRes.systemCompacted, false);
    assert.equal(compactStrategyRes.systemInstruction, systemInstruction);
    assert.ok(
      !compactStrategyRes.systemInstruction.includes('[...컨텍스트 한도 초과로 중간 요약 생략...]')
    );
  });
});
