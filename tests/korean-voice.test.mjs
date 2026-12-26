import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_KOREAN_VOICE_ROUTING,
  KoreanStreamingSentenceSplitter,
  buildElevenLabsTtsPayload,
  extractKoreanSpeakableText,
  sanitizeVoiceRoutingConfig,
  splitKoreanSpeakableChunks,
} from '../dist/index.js';

describe('Stage 2: ML Kit 독립형 한국어 음성 라우팅 · 스트리밍 분할기 · ElevenLabs 빌더', () => {
  it('DEFAULT_KOREAN_VOICE_ROUTING 및 sanitizeVoiceRoutingConfig가 한국어 최우선 기본값과 범위를 보장함', () => {
    assert.equal(DEFAULT_KOREAN_VOICE_ROUTING.enabled, true);
    assert.equal(DEFAULT_KOREAN_VOICE_ROUTING.sttProvider, 'auto_korean_best');
    assert.equal(DEFAULT_KOREAN_VOICE_ROUTING.ttsProvider, 'auto_korean_best');
    assert.equal(DEFAULT_KOREAN_VOICE_ROUTING.koreanLanguageLock, true);
    assert.equal(DEFAULT_KOREAN_VOICE_ROUTING.readNarrationByDefault, false);
    assert.equal(DEFAULT_KOREAN_VOICE_ROUTING.supertonicSteps, 6);
    assert.equal(DEFAULT_KOREAN_VOICE_ROUTING.elevenLabsModelId, 'eleven_flash_v2_5');

    const clamped = sanitizeVoiceRoutingConfig({ supertonicSteps: 2, supertonicSpeakerId: 25 });
    assert.equal(clamped.supertonicSteps, 4);
    assert.equal(clamped.supertonicSpeakerId, 9);
  });

  it('스트리밍 중 <think>/<tool_call>/괄호·별표 지문을 실시간 마스킹하고 첫 문장부터 즉시 방출함', () => {
    const splitter = new KoreanStreamingSentenceSplitter({ readNarration: false });
    const emitted = [];

    const streamDeltas = [
      '<thi',
      'nk>지금 어떤 말투로 답할지 고민 중</think>',
      '<tool_',
      'call>{"name":"web_search","arguments":{"query":"날씨"}}</tool_call>',
      '(조용히 창밖을 보며) ',
      '안녕하세요, 선생님! ',
      '*살짝 웃는다* ',
      '오늘 오후에는 비가 그치고 맑아진대요. ',
      '함께 산책하러 나가실래요?',
    ];

    for (const d of streamDeltas) {
      const next = splitter.pushDelta(d);
      if (next.length > 0) emitted.push(...next);
    }
    const tail = splitter.flush();
    if (tail.length > 0) emitted.push(...tail);

    assert.ok(emitted.length >= 2, `문장이 즉시 분할되어야 함: ${JSON.stringify(emitted)}`);
    assert.equal(emitted[0], '안녕하세요, 선생님!');
    const joined = emitted.join(' ');
    assert.ok(joined.includes('오늘 오후에는 비가 그치고 맑아진대요.'));
    assert.ok(joined.includes('함께 산책하러 나가실래요?'));
    assert.equal(joined.includes('고민 중'), false);
    assert.equal(joined.includes('web_search'), false);
    assert.equal(joined.includes('창밖을 보며'), false);
    assert.equal(joined.includes('살짝 웃는다'), false);
  });

  it('pushCumulative 모드에서 누적 스트림을 처리하고 전체 지문 전용 응답은 flush 시 안전 폴백함', () => {
    const splitter = new KoreanStreamingSentenceSplitter({ readNarration: false });
    const out1 = splitter.pushCumulative('첫 번째 문장이에요! ');
    assert.deepEqual(out1, ['첫 번째 문장이에요!']);
    const out2 = splitter.pushCumulative('첫 번째 문장이에요! 두 번째 문장도 잘 들리나요?');
    const rest = [...out2, ...splitter.flush()];
    assert.ok(rest.join(' ').includes('두 번째 문장도 잘 들리나요?'));

    const narrationOnly = new KoreanStreamingSentenceSplitter({ readNarration: false });
    assert.deepEqual(narrationOnly.pushDelta('*조용히 고개를 끄덕였다*'), []);
    assert.deepEqual(narrationOnly.flush(), ['조용히 고개를 끄덕였다']);
  });

  it('extractKoreanSpeakableText 및 splitKoreanSpeakableChunks가 한국어 문장을 200자 이내로 분할함', () => {
    const text = extractKoreanSpeakableText(
      '<think>숨김</think>(행동) 안녕하세요! <laugh> 오늘 회의는 https://example.com 참고하세요.',
      { readNarration: false, preserveExpressiveTags: true }
    );
    assert.ok(text.includes('안녕하세요!'));
    assert.ok(text.includes('<laugh>'));
    assert.equal(text.includes('숨김'), false);
    assert.equal(text.includes('행동'), false);
    assert.equal(text.includes('https://'), false);

    const longSentence = '오늘 하루도 정말 수고 많으셨어요, 따뜻한 차 한 잔 마시면서 잠시 쉬어 가는 건 어떨까요?';
    const chunks = splitKoreanSpeakableChunks(Array.from({ length: 6 }, () => longSentence).join(' '), 200);
    assert.ok(chunks.length >= 2);
    for (const c of chunks) {
      assert.ok(c.length <= 200);
    }
  });

  it('buildElevenLabsTtsPayload가 모델별 한국어 파라미터를 정확히 분기함 (multilingual_v2 vs flash_v2_5 vs v4_turbo)', () => {
    const multiV2 = buildElevenLabsTtsPayload({
      text: '안녕하세요, 2026년 12월 26일입니다.',
      modelId: 'eleven_multilingual_v2',
      koreanLanguageLock: true,
    });
    assert.equal(multiV2.model_id, 'eleven_multilingual_v2');
    assert.equal('language_code' in multiV2, false, 'eleven_multilingual_v2에는 language_code가 없어야 함');

    const flashV25 = buildElevenLabsTtsPayload({
      text: '오늘 기온은 18도이고 오후 3시에 만나요.',
      modelId: 'eleven_flash_v2_5',
    });
    assert.equal(flashV25.model_id, 'eleven_flash_v2_5');
    assert.equal(flashV25.language_code, 'ko');
    assert.equal(flashV25.apply_text_normalization, 'on');

    const v4Turbo = buildElevenLabsTtsPayload({
      text: '반갑습니다.',
      modelId: 'eleven_v4_turbo',
    });
    assert.equal(v4Turbo.model_id, 'eleven_v4_turbo');
    assert.equal(v4Turbo.language_code, 'ko');
  });
});
