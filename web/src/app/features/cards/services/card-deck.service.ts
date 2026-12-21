import { Injectable, inject, signal } from '@angular/core';
import { StorageService } from '../../../core/services/storage.service';
import { CardItem, CardMode, Deck } from '../models/card.model';
import { createDeck, isDeckFor, skipCurrent } from '../utils/card-deck.util';

/** Giữ lượt chơi của từng chủ đề và lưu lại để có thể chơi tiếp sau khi tải lại trang. */
@Injectable({ providedIn: 'root' })
export class CardDeckService {
  private readonly storage = inject(StorageService);
  private readonly decks = signal<Readonly<Record<string, Deck>>>(this.storage.loadDecks());

  /** @param key khóa từ `deckKey(topicId, mode)`. */
  deck(key: string): Deck | null {
    return this.decks()[key] ?? null;
  }

  /** Giữ lượt đang chơi dở nếu còn khớp dữ liệu; lượt đã xong hoặc đã cũ thì tạo lượt mới. */
  ensureDeck(key: string, items: readonly CardItem[], mode: CardMode): void {
    const current = this.deck(key);
    if (!current || !isDeckFor(current, items) || current.done === current.cards.length)
      this.restart(key, items, mode);
  }

  restart(key: string, items: readonly CardItem[], mode: CardMode): void {
    this.save(key, createDeck(items, mode));
  }

  complete(key: string): void {
    const deck = this.deck(key);
    if (deck && deck.done < deck.cards.length) this.save(key, { ...deck, done: deck.done + 1 });
  }

  skip(key: string): void {
    const deck = this.deck(key);
    if (deck) this.save(key, skipCurrent(deck));
  }

  resetAll(): void {
    this.decks.set({});
    this.storage.saveDecks({});
  }

  private save(key: string, deck: Deck): void {
    this.decks.update((decks) => ({ ...decks, [key]: deck }));
    this.storage.saveDecks(this.decks());
  }
}
