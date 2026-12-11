import { TestBed } from '@angular/core/testing';
import { GeneratedContent } from '../models/typing-session.model';
import { TypingEngineService } from './typing-engine.service';
import { CLOCK, TypingTimerService } from './typing-timer.service';
import { composeContent } from '../utils/content-generation.util';

describe('TypingEngineService', () => {
  let now = 0;
  let engine: TypingEngineService;
  let timer: TypingTimerService;

  const makeContent = (...words: string[]): GeneratedContent =>
    composeContent(
      words.map((word) => ({ id: word, word, meaning: 'm', examples: [] })),
      { mode: 'topic', topicId: 't', topicName: 'Topic' },
    );

  beforeEach(() => {
    now = 0;
    TestBed.configureTestingModule({ providers: [{ provide: CLOCK, useValue: () => now }] });
    engine = TestBed.inject(TypingEngineService);
    timer = TestBed.inject(TypingTimerService);
    engine.resetTypingSession(makeContent('hello', 'world'), 30);
  });

  afterEach(() => timer.stop());

  it('stays idle until the first character is typed', () => {
    expect(engine.state()).toBe('idle');
    engine.handleBackspace(); // Backspace at the beginning is a no-op
    expect(engine.state()).toBe('idle');
    expect(engine.input()).toBe('');
  });

  it('starts the timer on the first character', () => {
    engine.handleCharacterInput('h');
    expect(engine.state()).toBe('running');
    now += 2_000;
    timer.tick();
    expect(engine.elapsedMs()).toBe(2_000);
  });

  it('identifies correct and incorrect characters', () => {
    engine.updateInput('hex');
    expect(engine.characterStates().slice(0, 4)).toEqual(['correct', 'correct', 'incorrect', 'pending']);
  });

  it('does not restart the timer when a mistake is made', () => {
    engine.updateInput('h');
    now += 3_000;
    timer.tick();
    engine.updateInput('hx');
    now += 1_000;
    timer.tick();
    expect(engine.elapsedMs()).toBe(4_000);
  });

  it('Backspace removes a character from the input', () => {
    engine.updateInput('hx');
    engine.handleBackspace();
    expect(engine.input()).toBe('h');
  });

  it('keeps counting a mistake after it has been corrected', () => {
    engine.updateInput('hx'); // 1 correct, 1 mistake
    expect(engine.statistics().accuracy).toBe(50);
    engine.handleBackspace(); // deleting does not erase the mistake or add a keystroke
    expect(engine.statistics().accuracy).toBe(50);
    engine.handleCharacterInput('e'); // corrected: 2 correct, 1 mistake
    expect(engine.statistics()).toMatchObject({ correct: 2, incorrect: 1, attempted: 3 });
    expect(engine.statistics().accuracy).toBeCloseTo(66.67, 1);
  });

  it('final result reflects mistakes made during typing, not only the final text', () => {
    engine.updateInput('x'); // mistake
    engine.updateInput('');
    engine.updateInput('hello world'); // finishes with perfectly matching text
    expect(engine.state()).toBe('completed');
    expect(engine.result()).toMatchObject({ correctChars: 11, incorrectChars: 1, totalTypedChars: 12 });
    expect(engine.result()?.accuracy).toBe(92);
  });

  it('resets the mistake counters when a new session starts', () => {
    engine.updateInput('xx');
    engine.resetTypingSession(makeContent('other'), 30);
    expect(engine.statistics()).toMatchObject({ correct: 0, incorrect: 0, attempted: 0, accuracy: 0 });
  });

  it('computes live WPM from correct characters and elapsed time', () => {
    engine.updateInput('hello');
    now += 60_000 / 2; // 30 seconds
    timer.tick();
    // 5 correct characters = 1 word in half a minute = 2 WPM
    expect(engine.statistics().wpm).toBe(2);
  });

  it('completes with the full duration when time is up', () => {
    engine.updateInput('hello');
    now += 30_000;
    timer.tick();
    expect(engine.state()).toBe('completed');
    expect(engine.result()).toMatchObject({
      completion: 'time-up',
      correctChars: 5,
      totalTypedChars: 5,
      accuracy: 100,
      wpm: 2,
      elapsedSeconds: 30,
    });
  });

  it('completes early when all content has been typed', () => {
    engine.updateInput('hello');
    now += 6_000;
    timer.tick();
    engine.updateInput('hello world');
    expect(engine.state()).toBe('completed');
    expect(engine.result()?.completion).toBe('content-completed');
    expect(engine.result()?.elapsedSeconds).toBe(6);
  });

  it('rejects input after completion', () => {
    engine.updateInput('hello world');
    expect(engine.state()).toBe('completed');
    engine.updateInput('x');
    engine.handleBackspace();
    expect(engine.input()).toBe('hello world');
  });

  it('does not accept more characters than the target', () => {
    engine.updateInput('hello worldxxxx');
    expect(engine.input()).toBe('hello world');
  });

  it('abort stops the session and ignores further input', () => {
    engine.updateInput('he');
    engine.abortTypingSession();
    expect(engine.state()).toBe('aborted');
    engine.updateInput('hel');
    expect(engine.input()).toBe('he');
  });

  it('abort is ignored unless the test is running', () => {
    engine.abortTypingSession();
    expect(engine.state()).toBe('idle');
  });

  it('restart during a running test resets everything', () => {
    engine.updateInput('hel');
    now += 5_000;
    timer.tick();
    engine.resetTypingSession(makeContent('other'), 60);
    expect(engine.state()).toBe('idle');
    expect(engine.input()).toBe('');
    expect(engine.elapsedMs()).toBe(0);
    expect(engine.remainingSeconds()).toBe(60);
    expect(engine.result()).toBeNull();
  });

  describe('unlimited time', () => {
    beforeEach(() => engine.resetTypingSession(makeContent('hello', 'world'), 0));

    it('never completes because of time and counts elapsed time upwards', () => {
      engine.updateInput('h');
      now += 3_600_000;
      timer.tick();
      expect(engine.isUnlimited()).toBe(true);
      expect(engine.state()).toBe('running');
      expect(engine.elapsedSeconds()).toBe(3_600);
      expect(engine.remainingSeconds()).toBe(0);
    });

    it('finishing by the user completes with the real elapsed time', () => {
      engine.updateInput('hello');
      now += 30_000;
      engine.finishTypingSession();
      expect(engine.state()).toBe('completed');
      expect(engine.result()).toMatchObject({
        completion: 'finished-by-user',
        durationSeconds: 0,
        elapsedSeconds: 30,
        correctChars: 5,
        wpm: 2,
        accuracy: 100,
      });
    });

    it('finishing does nothing before the test has started', () => {
      engine.finishTypingSession();
      expect(engine.state()).toBe('idle');
    });

    it('extends the text so the user can keep typing past the original end', () => {
      engine.updateInput('hello world');
      expect(engine.state()).toBe('completed'); // sanity: without extension the text would end here
      engine.resetTypingSession(makeContent('hello', 'world'), 0);
      engine.updateInput('hello wor');
      engine.extendContent(makeContent('apple'));
      expect(engine.targetText()).toBe('hello world apple');
      engine.updateInput('hello world a');
      expect(engine.state()).toBe('running');
      expect(engine.input()).toBe('hello world a');
    });

    it('shifts the positions of appended words and keeps the earlier ones', () => {
      engine.extendContent(makeContent('apple', 'pear'));
      const segments = engine.content()?.segments.map((s) => [s.item.word, s.start, s.end]);
      expect(segments).toEqual([
        ['hello', 0, 5],
        ['world', 6, 11],
        ['apple', 12, 17],
        ['pear', 18, 22],
      ]);
    });

    it('ignores extensions once the session is over', () => {
      engine.updateInput('hello world');
      engine.extendContent(makeContent('apple'));
      expect(engine.targetText()).toBe('hello world');
    });
  });

  it('strips line breaks and tabs from the input', () => {
    engine.updateInput('he\nl\tl');
    expect(engine.input()).toBe('hell');
  });
});
