import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, shareReplay, tap } from 'rxjs';
import { CardTopic, CardTopicRef } from '../models/card.model';
import { validateCardIndex, validateCardTopic } from '../utils/card-validator.util';

export const CARDS_BASE_URL = 'data/cards';

/** Tải dữ liệu card; mỗi chủ đề chỉ tải khi được chọn và được nhớ lại cho lần sau. */
@Injectable({ providedIn: 'root' })
export class CardContentService {
  private readonly http = inject(HttpClient);
  private readonly cache = new Map<string, Observable<CardTopic>>();

  loadIndex(): Observable<readonly CardTopicRef[]> {
    return this.http.get<unknown>(`${CARDS_BASE_URL}/index.json`).pipe(map(validateCardIndex));
  }

  loadTopic(id: string): Observable<CardTopic> {
    const cached = this.cache.get(id);
    if (cached) return cached;
    const request = this.http.get<unknown>(`${CARDS_BASE_URL}/${id}.json`).pipe(
      map((raw) => validateCardTopic(raw, id)),
      // Lỗi tải không được giữ lại, để lần chọn sau thử lại.
      tap({ error: () => this.cache.delete(id) }),
      shareReplay(1),
    );
    this.cache.set(id, request);
    return request;
  }
}
