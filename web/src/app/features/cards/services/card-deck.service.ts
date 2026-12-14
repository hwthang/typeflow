import { Injectable, inject, signal } from '@angular/core';
import { StorageService } from '../../../core/services/storage.service';
import { CardItem, Deck } from '../models/card.model';
import { createDeck, isDeckFor, skipCurrent } from '../utils/card-deck.util';

/** Giữ lượt chơi của từng chủ đề và lưu lại để có thể chơi tiếp sau khi tải lại trang. */
@Injectable({ providedIn: 'root' })
export class CardDeckService {
  private readonly storage = inject(StorageService);
  private readonly decks = signal<Readonly<Record<string, Deck>>>(this.storage.loadDecks());

  deck(topicId: string): Deck | null {
    return this.decks()[topicId] ?? null;
  }

  /** Giữ lượt đang chơi dở nếu còn khớp dữ liệu; lượt đã xong hoặc đã cũ thì tạo lượt mới. */
  ensureDeck(topicId: string, items: readonly CardItem[]): void {
    const current = this.deck(topicId);
    if (!current || !isDeckFor(current, items) || current.done === current.cards.length)
      this.restart(topicId, items);
  }

  restart(topicId: string, items: readonly CardItem[]): void {
    this.save(topicId, createDeck(items));
  }

  complete(topicId: string): void {
    const deck = this.deck(topicId);
    if (deck && deck.done < deck.cards.length) this.save(topicId, { ...deck, done: deck.done + 1 });
  }

  skip(topicId: string): void {
    const deck = this.deck(topicId);
    if (deck) this.save(topicId, skipCurrent(deck));
  }

  resetAll(): void {
    this.decks.set({});
    this.storage.saveDecks({});
  }

  private save(topicId: string, deck: Deck): void {
    this.decks.update((decks) => ({ ...decks, [topicId]: deck }));
    this.storage.saveDecks(this.decks());
  }
}
