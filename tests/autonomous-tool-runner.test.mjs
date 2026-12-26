import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MLKIT_AGENT_TOOLS,
  createToolCallStreamFilter,
  parseAutonomousToolCalls,
  runAutonomousLlmChatWithTools,
} from '../dist/index.js';

const baseSettings = {
  activeLlmRuntime: 'api',
  llmBaseUrl: 'http://127.0.0.1:48720/v1',
  llmModelName: 'test-main-model',
  autonomousToolsEnabled: true,
  autonomousWebSearchEnabled: true,
};

describe('Stage 3: 전 런타임 공용 자율 도구 호출 루프 (autonomousToolRunner)', () => {
  it('MLKIT_AGENT_TOOLS 라벨에 영문 괄호 꼬리표가 없고 web_search · read_webpage가 포함된다', () => {
    const ids = MLKIT_AGENT_TOOLS.map((t) => t.id);
    assert.ok(ids.includes('web_search'));
    assert.ok(ids.includes('read_webpage'));
    for (const item of MLKIT_AGENT_TOOLS) {
      assert.equal(item.label.includes('('), false, `괄호 표기가 없어야 함: ${item.label}`);
      assert.equal(item.label.includes(')'), false, `괄호 표기가 없어야 함: ${item.label}`);
    }
  });

  it('1) 일반 롤플레잉 응답에서는 도구 실행 0회, sendChat 1회 호출로 지연 없이 스트리밍된다', async () => {
    let sendChatCalls = 0;
    let toolExecCount = 0;
    const streamedContents = [];

    const mockSendChat = async (_settings, _sys, _msgs, _signal, _persona, onStream) => {
      sendChatCalls += 1;
      onStream?.({ content: '안녕', thinking: '', isThinking: false });
      onStream?.({ content: '안녕하세요! 오늘 기분은 어떠세요?', thinking: '', isThinking: false });
      return {
        text: '안녕하세요! 오늘 기분은 어떠세요?',
        model: 'pc-main-llm',
      };
    };

    const result = await runAutonomousLlmChatWithTools({
      settings: baseSettings,
      systemInstruction: '너는 친절한 파트너야.',
      messages: [{ role: 'user', content: '안녕!' }],
      tools: [
        {
          name: 'web_search',
          description: '웹 검색',
          parameters: { type: 'object', properties: { query: { type: 'string' } } },
          execute: async () => {
            toolExecCount += 1;
            return { results: [] };
          },
        },
      ],
      sendChat: mockSendChat,
      onStream: (chunk) => streamedContents.push(chunk.content),
    });

    assert.equal(sendChatCalls, 1);
    assert.equal(toolExecCount, 0);
    assert.deepEqual(result.toolTraces, []);
    assert.equal(result.text, '안녕하세요! 오늘 기분은 어떠세요?');
    assert.deepEqual(streamedContents, ['안녕', '안녕하세요! 오늘 기분은 어떠세요?']);
  });

  it('2) 스트리밍 청크가 <tool_ 와 call>{...} 로 쪼개져도 화면 출력에 <tool_call>이 한 글자도 노출되지 않고 2라운드 최종 답변만 깨끗하게 스트리밍된다', async () => {
    let round = 0;
    const streamedContents = [];
    const activities = [];
    let searchedQuery = '';

    // 스트림 필터 단독 검증
    const filter = createToolCallStreamFilter();
    assert.equal(filter.pushCumulative('<tool_').visible, '');
    assert.equal(
      filter.pushCumulative(
        '<tool_call>{"name":"web_search","arguments":{"query":"블루 아카이브 업데이트"}}</tool_call>'
      ).visible,
      ''
    );

    const mockSendChat = async (_settings, _sys, _msgs, _signal, _persona, onStream) => {
      round += 1;
      if (round === 1) {
        const chunks = [
          '<',
          '<tool_',
          '<tool_call>{"name":"web_search",',
          '<tool_call>{"name":"web_search","arguments":{"query":"블루 아카이브 업데이트"}}</tool_call>',
        ];
        for (const c of chunks) {
          onStream?.({ content: c, thinking: '', isThinking: false });
        }
        return {
          text: chunks[chunks.length - 1],
          model: 'pc-main-llm',
        };
      }
      onStream?.({ content: '최신 블루 아카이브 ', thinking: '', isThinking: false });
      onStream?.({
        content: '최신 블루 아카이브 업데이트 소식을 확인해 드렸습니다.',
        thinking: '',
        isThinking: false,
      });
      return {
        text: '최신 블루 아카이브 업데이트 소식을 확인해 드렸습니다.',
        model: 'pc-main-llm',
      };
    };

    const res = await runAutonomousLlmChatWithTools({
      settings: baseSettings,
      systemInstruction: '도우미',
      messages: [{ role: 'user', content: '블루 아카이브 최근 업데이트 알려줘' }],
      tools: [
        {
          name: 'web_search',
          description: '웹 검색',
          parameters: { type: 'object', properties: { query: { type: 'string' } } },
          activityLabel: (args) => `웹 검색 중 · ${String(args.query || '')}`,
          execute: async (args) => {
            searchedQuery = String(args.query || '');
            return {
              results: [{ title: '업데이트 안내', url: 'https://example.org/ba', snippet: '신규 이벤트 시작' }],
            };
          },
        },
      ],
      sendChat: mockSendChat,
      onStream: (chunk) => streamedContents.push(chunk.content),
      onToolActivity: (label) => activities.push(label),
    });

    assert.equal(round, 2);
    assert.equal(searchedQuery, '블루 아카이브 업데이트');
    assert.equal(res.text, '최신 블루 아카이브 업데이트 소식을 확인해 드렸습니다.');
    assert.ok(activities.includes('웹 검색 중 · 블루 아카이브 업데이트'));
    assert.equal(activities[activities.length - 1], null);
    for (const chunk of streamedContents) {
      assert.equal(chunk.includes('<tool'), false, `스트림에 <tool 노출됨: ${chunk}`);
      assert.equal(chunk.includes('tool_call'), false, `스트림에 tool_call 노출됨: ${chunk}`);
    }
    assert.equal(
      streamedContents[streamedContents.length - 1],
      '최신 블루 아카이브 업데이트 소식을 확인해 드렸습니다.'
    );
  });

  it('3) web_search -> read_webpage 2단 연쇄 호출이 정상 동작하고 동일 인자 중복 호출 시 무한 루프 없이 종료된다', async () => {
    // 3-A: 2단 연쇄 호출
    let chainRound = 0;
    const executedTools = [];
    const chainSendChat = async (_settings, _sys, _msgs, _signal, _persona, onStream) => {
      chainRound += 1;
      if (chainRound === 1) {
        return {
          text: '<tool_call>{"name":"web_search","arguments":{"query":"RONA 릴리즈"}}</tool_call>',
          model: 'pc-main-llm',
        };
      }
      if (chainRound === 2) {
        return {
          text: '<tool_call>{"name":"read_webpage","arguments":{"url":"https://docs.example.org/release"}}</tool_call>',
          model: 'pc-main-llm',
        };
      }
      const finalAnswer = '문서 본문까지 확인해 정리해 드렸습니다.';
      onStream?.({ content: finalAnswer, thinking: '', isThinking: false });
      return { text: finalAnswer, model: 'pc-main-llm' };
    };

    const chainRes = await runAutonomousLlmChatWithTools({
      settings: baseSettings,
      systemInstruction: '시스템',
      messages: [{ role: 'user', content: 'RONA 릴리즈 상세 내용 읽어줘' }],
      tools: [
        {
          name: 'web_search',
          description: '웹 검색',
          parameters: {},
          execute: async (args) => {
            executedTools.push(`web_search:${args.query}`);
            return { results: [{ title: 'Release', url: 'https://docs.example.org/release', snippet: 'details' }] };
          },
        },
        {
          name: 'read_webpage',
          description: '웹문서 읽기',
          parameters: {},
          execute: async (args) => {
            executedTools.push(`read_webpage:${args.url}`);
            return { title: 'Release', content: '상세 릴리즈 노트 본문' };
          },
        },
      ],
      sendChat: chainSendChat,
    });

    assert.equal(chainRound, 3);
    assert.deepEqual(executedTools, [
      'web_search:RONA 릴리즈',
      'read_webpage:https://docs.example.org/release',
    ]);
    assert.equal(chainRes.text, '문서 본문까지 확인해 정리해 드렸습니다.');

    // 3-B: 동일 인자 중복 호출 시 무한 루프 차단
    let dupSendCalls = 0;
    let dupExecCalls = 0;
    const dupSendChat = async (_settings, sysPrompt) => {
      dupSendCalls += 1;
      if (!sysPrompt.includes('[자율 도구 사용 규약]')) {
        return { text: '중복 조회 없이 이전 결과로 답변합니다.', model: 'pc-main-llm' };
      }
      return {
        text: '<tool_call>{"name":"web_search","arguments":{"query":"같은 검색어"}}</tool_call>',
        model: 'pc-main-llm',
      };
    };

    const dupRes = await runAutonomousLlmChatWithTools({
      settings: baseSettings,
      systemInstruction: '시스템',
      messages: [{ role: 'user', content: '검색해줘' }],
      tools: [
        {
          name: 'web_search',
          description: '웹 검색',
          parameters: {},
          execute: async () => {
            dupExecCalls += 1;
            return { results: [{ title: '결과', url: 'https://example.org', snippet: '요약' }] };
          },
        },
      ],
      sendChat: dupSendChat,
    });

    assert.equal(dupExecCalls, 1, '동일 인자 도구는 1회만 실행되어야 함');
    assert.ok(dupSendCalls <= 3, '무한 루프 없이 종료되어야 함');
    assert.equal(dupRes.text, '중복 조회 없이 이전 결과로 답변합니다.');
  });

  it('4) <think> 추론 태그 뒤에 도구 호출이 붙어도 정확히 파싱되고 추론 블록 내부의 예시는 무시한다', async () => {
    const sample =
      '<think>검색해볼까? 참고로 내부 예시 <tool_call>{"name":"web_search","arguments":{"query":"무시"}}</tool_call>는 실행하면 안 됨.</think><tool_call>{"name":"search_ltm","arguments":{"query":"도서관"}}</tool_call>';
    const parsed = parseAutonomousToolCalls(sample);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].name, 'search_ltm');
    assert.deepEqual(parsed[0].arguments, { query: '도서관' });

    let ltmQuery = '';
    let round = 0;
    const mockSendChat = async () => {
      round += 1;
      if (round === 1) {
        return {
          text: '<think>검색해볼까</think><tool_call>{"name":"search_ltm","arguments":{"query":"도서관"}}</tool_call>',
          model: 'pc-main-llm',
        };
      }
      return {
        text: '도서관 지하 서고에서의 약속을 기억하고 있어요.',
        model: 'pc-main-llm',
      };
    };

    const out = await runAutonomousLlmChatWithTools({
      settings: baseSettings,
      systemInstruction: '캐릭터',
      messages: [{ role: 'user', content: '도서관 기억나?' }],
      tools: [
        {
          name: 'search_ltm',
          description: '장기기억 검색',
          parameters: {},
          execute: async (args) => {
            ltmQuery = String(args.query || '');
            return { memories: ['도서관 지하 서고에서 푸른 열쇠 약속'] };
          },
        },
      ],
      sendChat: mockSendChat,
    });

    assert.equal(round, 2);
    assert.equal(ltmQuery, '도서관');
    assert.equal(out.text, '도서관 지하 서고에서의 약속을 기억하고 있어요.');
  });
});
