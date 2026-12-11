import { TestBed } from '@angular/core/testing';
import { CLOCK, TypingTimerService } from './typing-timer.service';

describe('TypingTimerService', () => {
  let now = 0;
  let timer: TypingTimerService;

  beforeEach(() => {
    now = 1_000;
    TestBed.configureTestingModule({ providers: [{ provide: CLOCK, useValue: () => now }] });
    timer = TestBed.inject(TypingTimerService);
  });

  afterEach(() => timer.stop());

  it('does not run until started', () => {
    timer.reset(30_000);
    now += 5_000;
    timer.tick();
    expect(timer.elapsedMs()).toBe(0);
    expect(timer.remainingMs()).toBe(30_000);
  });

  it('computes elapsed time from timestamps', () => {
    timer.start(30_000, () => undefined);
    now += 12_345;
    timer.tick();
    expect(timer.elapsedMs()).toBe(12_345);
    expect(timer.remainingMs()).toBe(30_000 - 12_345);
  });

  it('stays correct after a long gap, as when a tab was inactive', () => {
    const onExpired = vi.fn();
    timer.start(30_000, onExpired);
    now += 10_000;
    timer.tick();
    now += 600_000; // tab was in the background for 10 minutes
    timer.tick();
    expect(timer.elapsedMs()).toBe(30_000);
    expect(timer.remainingMs()).toBe(0);
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('stops at zero and calls the callback only once', () => {
    const onExpired = vi.fn();
    timer.start(1_000, onExpired);
    now += 1_000;
    timer.tick();
    now += 1_000;
    timer.tick();
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('restart resets the elapsed time', () => {
    timer.start(30_000, () => undefined);
    now += 5_000;
    timer.tick();
    timer.reset(60_000);
    expect(timer.elapsedMs()).toBe(0);
    expect(timer.remainingMs()).toBe(60_000);
  });

  it('counts up without ever expiring when the duration is unlimited (0)', () => {
    const onExpired = vi.fn();
    timer.start(0, onExpired);
    now += 3_600_000; // một giờ
    timer.tick();
    expect(timer.isUnlimited()).toBe(true);
    expect(timer.elapsedMs()).toBe(3_600_000);
    expect(timer.remainingMs()).toBe(0);
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('keeps the elapsed time when stopped', () => {
    timer.start(30_000, () => undefined);
    now += 4_000;
    timer.tick();
    timer.stop();
    now += 4_000;
    timer.tick();
    expect(timer.elapsedMs()).toBe(4_000);
  });
});
