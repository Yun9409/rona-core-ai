import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_KOREAN_VOICE_ROUTING,
  DEFAULT_KOREAN_VOICE_TEST_SAMPLE,
  KOREAN_VOICE_TEST_PRESETS,
  KoreanStreamingSentenceSplitter,
  buildElevenLabsTtsPayload,
  extractKoreanSpeakableText,
  normalizeElevenLabsVoiceList,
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

  it('buildElevenLabsTtsPayload가 모델별 한국어 파라미터 교정, eleven_v4_turbo 자동 치환 및 speed 클램프를 정확히 처리함', () => {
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

    const legacyV4Turbo = buildElevenLabsTtsPayload({
      text: '반갑습니다.',
      modelId: 'eleven_v4_turbo',
      voiceSettings: { speed: 1.9 },
    });
    assert.equal(legacyV4Turbo.model_id, 'eleven_turbo_v2_5');
    assert.equal(legacyV4Turbo.language_code, 'ko');
    assert.equal(legacyV4Turbo.apply_text_normalization, 'on');
    assert.equal(legacyV4Turbo.voice_settings?.speed, 1.2);

    const v3NoStability = buildElevenLabsTtsPayload({
      text: '고표현 테스트입니다.',
      modelId: 'eleven_v3',
      voiceSettings: { speed: 0.25, similarity_boost: 0.8, style: 0.5, use_speaker_boost: true },
    });
    assert.equal(v3NoStability.model_id, 'eleven_v3');
    assert.equal(v3NoStability.language_code, 'ko');
    assert.equal('voice_settings' in v3NoStability, false, 'eleven_v3는 stability 미지정 시 voice_settings 자체를 생략해야 함');

    const v3DiscreteLow = buildElevenLabsTtsPayload({
      text: '고표현 안정도 0.0 테스트',
      modelId: 'eleven_v3',
      voiceSettings: { stability: 0.12, speed: 1.1, similarity_boost: 0.75, style: 0.2, use_speaker_boost: false },
    });
    assert.deepEqual(v3DiscreteLow.voice_settings, { stability: 0.0 });

    const v3DiscreteMid = buildElevenLabsTtsPayload({
      text: '고표현 안정도 0.5 테스트',
      modelId: 'eleven_v3',
      voiceSettings: { stability: 0.42, speed: 0.9 },
    });
    assert.deepEqual(v3DiscreteMid.voice_settings, { stability: 0.5 });

    const v3DiscreteHigh = buildElevenLabsTtsPayload({
      text: '고표현 안정도 1.0 테스트',
      modelId: 'eleven_v3',
      voiceSettings: { stability: 0.88, style: 0.9 },
    });
    assert.deepEqual(v3DiscreteHigh.voice_settings, { stability: 1.0 });

    const multiV2Speed = buildElevenLabsTtsPayload({
      text: '속도 클램프 확인',
      modelId: 'eleven_multilingual_v2',
      voiceSettings: { speed: 0.3, similarity_boost: 0.8 },
    });
    assert.equal(multiV2Speed.voice_settings?.speed, 0.7);
    assert.equal(multiV2Speed.voice_settings?.similarity_boost, 0.8);

    const sanitizedLegacy = sanitizeVoiceRoutingConfig({
      elevenLabsModelId: 'eleven_v4_turbo',
      previewSampleText: '   ',
      quoteFilter: 'both',
      elevenLabsVoiceId: '  voice_123 ',
      elevenLabsVoiceName: '  미나  ',
    });
    assert.equal(sanitizedLegacy.elevenLabsModelId, 'eleven_turbo_v2_5');
    assert.equal(sanitizedLegacy.previewSampleText, DEFAULT_KOREAN_VOICE_TEST_SAMPLE);
    assert.equal(sanitizedLegacy.quoteFilter, 'both');
    assert.equal(sanitizedLegacy.elevenLabsVoiceId, 'voice_123');
    assert.equal(sanitizedLegacy.elevenLabsVoiceName, '미나');
  });

  it('숫자·단위 발음 테스트 기본 문장과 프리셋이 손실 없이 추출됨', () => {
    assert.equal(KOREAN_VOICE_TEST_PRESETS.length, 3);
    const extracted = extractKoreanSpeakableText(DEFAULT_KOREAN_VOICE_TEST_SAMPLE, {
      readNarration: false,
      quoteFilter: 'none',
    });
    assert.equal(extracted, DEFAULT_KOREAN_VOICE_TEST_SAMPLE);
    assert.ok(extracted.includes('2026년 12월 27일'));
    assert.ok(extracted.includes('500mg'));
    assert.ok(extracted.includes('3.5%'));
    assert.ok(extracted.includes('1.2만'));
    assert.ok(extracted.includes('PDF'));
    assert.ok(extracted.includes('010-1234-5678'));
  });

  it('extractKoreanSpeakableText가 double/single/both 따옴표 필터와 영문 아포스트로피 예외 및 무따옴표 침묵을 정확히 처리함', () => {
    const sample =
      '조용히 찻잔을 내려놓으며 미소 지었다. "선생님, 오늘 일정은 오후 3시 30분부터예요." \'사실 조금 더 이야기하고 싶은데.\'';

    assert.equal(
      extractKoreanSpeakableText(sample, { readNarration: false, quoteFilter: 'double' }),
      '선생님, 오늘 일정은 오후 3시 30분부터예요.'
    );
    assert.equal(
      extractKoreanSpeakableText(sample, { readNarration: false, quoteFilter: 'single' }),
      '사실 조금 더 이야기하고 싶은데.'
    );
    assert.equal(
      extractKoreanSpeakableText(sample, { readNarration: false, quoteFilter: 'both' }),
      '선생님, 오늘 일정은 오후 3시 30분부터예요. 사실 조금 더 이야기하고 싶은데.'
    );

    const fancyDouble = '배경 서술. “첫째 대사” 「둘째 대사」 『셋째 대사』';
    assert.equal(
      extractKoreanSpeakableText(fancyDouble, { quoteFilter: 'double' }),
      '첫째 대사 둘째 대사 셋째 대사'
    );

    // 영문 단어 내부 아포스트로피(don't, it's, I'm, Rock'n'Roll)는 따옴표로 오인 금지
    const apostropheNarration = "He said don't worry, it's Rock'n'Roll and I'm okay.";
    assert.equal(extractKoreanSpeakableText(apostropheNarration, { quoteFilter: 'single' }), '');
    assert.equal(
      extractKoreanSpeakableText("It's raining outside. 'I don't mind getting wet!'", { quoteFilter: 'single' }),
      "I don't mind getting wet!"
    );

    // 따옴표가 전혀 없는 서술문은 빈 문자열 반환
    const plainOnly = '따옴표가 전혀 없는 서술문은 절대 읽히지 않아야 합니다.';
    assert.equal(extractKoreanSpeakableText(plainOnly, { quoteFilter: 'double' }), '');
    assert.equal(extractKoreanSpeakableText(plainOnly, { quoteFilter: 'single' }), '');
    assert.equal(extractKoreanSpeakableText(plainOnly, { quoteFilter: 'both' }), '');
  });

  it('KoreanStreamingSentenceSplitter가 청크 스트리밍 중에도 따옴표 필터(double/single/both)와 아포스트로피 예외를 엄격히 유지함', () => {
    const runStream = (chunks, quoteFilter) => {
      const splitter = new KoreanStreamingSentenceSplitter({ readNarration: false, quoteFilter });
      const out = [];
      for (const c of chunks) {
        const ready = splitter.pushDelta(c);
        if (ready.length > 0) out.push(...ready);
      }
      out.push(...splitter.flush());
      return out;
    };

    const chunks = [
      '조용히 찻잔을 내려놓으며 미소 지었다. ',
      '"선생님, 오늘 일정은 오후 3시 30분부터예요. ',
      '꼭 기억해 주세요!" ',
      "He said don",
      "'",
      "t worry. ",
      "'사실 I don",
      "'",
      "t want to leave yet.' ",
      '그렇게 말하고 창밖을 바라보았다.',
    ];

    const doubleOut = runStream(chunks, 'double');
    assert.ok(doubleOut.length >= 2, `따옴표 내부 문장도 즉시 선행 방출되어야 함: ${JSON.stringify(doubleOut)}`);
    assert.equal(doubleOut.join(' '), '선생님, 오늘 일정은 오후 3시 30분부터예요. 꼭 기억해 주세요!');

    const singleOut = runStream(chunks, 'single');
    assert.equal(singleOut.join(' '), "사실 I don't want to leave yet.");

    const bothOut = runStream(chunks, 'both');
    const bothJoined = bothOut.join(' ');
    assert.ok(bothJoined.includes('선생님, 오늘 일정은 오후 3시 30분부터예요.'));
    assert.ok(bothJoined.includes('꼭 기억해 주세요!'));
    assert.ok(bothJoined.includes("사실 I don't want to leave yet."));
    assert.equal(bothJoined.includes('찻잔'), false);
    assert.equal(bothJoined.includes('창밖'), false);
    assert.equal(bothJoined.includes('He said'), false);

    // 따옴표 없는 스트림은 flush 시에도 빈 배열 유지 (원문 폴백 금지)
    const noQuoteOut = runStream(['조용히 걸어가며 ', '생각에 잠겼다. ', "It's quiet today."], 'double');
    assert.deepEqual(noQuoteOut, []);
    const noQuoteSingleOut = runStream(["He said don", "'", "t panic, it's fine."], 'single');
    assert.deepEqual(noQuoteSingleOut, []);
  });

  it('normalizeElevenLabsVoiceList가 사용자 보유·복제 보이스(isCustom)를 최상단에 정렬함', () => {
    const normalized = normalizeElevenLabsVoiceList({
      voices: [
        { voice_id: 'pre_1', name: 'Rachel', category: 'premade', preview_url: 'https://a.test/1.mp3' },
        {
          voice_id: 'custom_2',
          name: '하늘 복제 보이스',
          category: 'cloned',
          samples: [{ sample_id: 'smp_1' }],
          labels: { language: 'ko' },
        },
        { voice_id: 'custom_1', name: '가을 생성 보이스', category: 'generated' },
        { voice_id: 'pre_2', name: 'Adam', category: 'premade' },
      ],
    });
    assert.equal(normalized.length, 4);
    assert.equal(normalized[0].voiceId, 'custom_1');
    assert.equal(normalized[0].isCustom, true);
    assert.equal(normalized[1].voiceId, 'custom_2');
    assert.equal(normalized[1].isCustom, true);
    assert.equal(normalized[1].sampleId, 'smp_1');
    assert.equal(normalized[1].language, 'ko');
    assert.equal(normalized[2].isCustom, false);
    assert.equal(normalized[3].isCustom, false);
  });
});
