import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DECKS_STORAGE_KEY, StorageService } from '../../../../core/services/storage.service';
import { splitNote } from '../../utils/answer-matching.util';
import { CardPracticeComponent, RETURN_HOME_AFTER_SECONDS } from './card-practice.component';

const items = [
  { id: 't-001', term: 'state school', meaning: 'trường công lập' },
  { id: 't-002', term: 'syllabus', meaning: 'đề cương (môn học)' },
];

describe('CardPracticeComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
  });

  async function setup() {
    const fixture = TestBed.createComponent(CardPracticeComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('data/cards/index.json').flush([{ id: 't', name: 'Test' }]);
    http.expectOne('data/cards/t.json').flush({ topicId: 't', topicName: 'Test', items });
    await fixture.whenStable();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('advances when the shown side is typed, saves progress and completes the topic', async () => {
    const { fixture, element } = await setup();
    const home = vi.fn();
    fixture.componentInstance.home.subscribe(home);
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });

    for (let step = 0; step < items.length; step++) {
      const deck = TestBed.inject(StorageService).loadDecks()['t'];
      const card = deck.cards[step];
      const item = items.find((entry) => entry.id === card.id)!;
      const input = element.querySelector('input')!;
      input.value = splitNote(card.direction === 'term' ? item.term : item.meaning).answer;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      // Gõ đúng nhưng chưa bấm Space: vẫn ở card hiện tại.
      expect(TestBed.inject(StorageService).loadDecks()['t'].done).toBe(step);

      // Xen kẽ hai cách kết thúc: Space và Enter.
      if (step % 2 === 0) {
        input.value += ' ';
        input.dispatchEvent(new Event('input'));
      } else {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      }
      await fixture.whenStable();
    }

    expect(element.textContent).toContain('Topic completed');
    expect(home).toHaveBeenCalledTimes(0);
    vi.advanceTimersByTime(RETURN_HOME_AFTER_SECONDS * 1000);
    expect(home).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
    expect(TestBed.inject(StorageService).loadDecks()['t'].done).toBe(2);
    expect(localStorage.getItem(DECKS_STORAGE_KEY)).not.toBeNull();
  });

  it('toggles focus mode with Esc and keeps what was typed', async () => {
    const { fixture, element } = await setup();
    const section = element.querySelector('section')!;
    const input = element.querySelector('input')!;
    input.value = 'x';
    const pressEscape = async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
      await fixture.whenStable();
    };

    await pressEscape();
    expect(section.classList).toContain('fixed');
    expect(element.textContent).toContain('Exit');

    await pressEscape();
    expect(section.classList).not.toContain('fixed');
    expect(element.querySelector('input')).toBe(input);
    expect(input.value).toBe('x');
  });

  it('hides the guide letters only when the English term is typed', async () => {
    const { element } = await setup();
    const deck = TestBed.inject(StorageService).loadDecks()['t'];
    const letters = element.querySelectorAll('[data-answer] span span');
    const hidden = element.querySelectorAll('[data-answer] .invisible');

    expect(hidden).toHaveLength(deck.cards[0].direction === 'term' ? letters.length : 0);
  });

  it('plays one direction only and keeps the progress of each mode apart', async () => {
    const { fixture, element } = await setup();
    const store = TestBed.inject(StorageService);
    const modeButton = (label: string) =>
      [...element.querySelectorAll<HTMLButtonElement>('[data-card-mode]')].find((b) =>
        b.textContent!.includes(label),
      )!;

    modeButton('English → Meaning').click();
    await fixture.whenStable();
    const decks = store.loadDecks();

    expect(decks['meaning-t'].cards.every((card) => card.direction === 'meaning')).toBe(true);
    expect(decks['t']).toBeDefined();
    expect(modeButton('English → Meaning').getAttribute('aria-pressed')).toBe('true');
  });

  it('keeps the same card while the answer is incomplete', async () => {
    const { fixture, element } = await setup();
    const input = element.querySelector('input')!;

    input.value = 'x';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(element.querySelector('[data-progress]')!.textContent).toContain('0 / 2');
    expect(input.value).toBe('x');
  });
});
