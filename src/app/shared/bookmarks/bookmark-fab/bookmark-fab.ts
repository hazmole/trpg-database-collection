import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { BookmarkService } from '../../../services/bookmark.service';

interface DragSession {
  pointerId: number;
  startX: number;
  startY: number;
  originLeft: number;
  originTop: number;
  width: number;
  height: number;
  moved: boolean;
}

/**
 * Draggable floating bookmark button anchored at bottom-right by default.
 * Position is session-only (never persisted) so page reloads reset to bottom-right.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-bookmark-fab',
  styleUrl: './bookmark-fab.scss',
  template: `
    <button
      #fab
      type="button"
      class="fab"
      [style.left.px]="pos()?.left ?? null"
      [style.top.px]="pos()?.top ?? null"
      [class.dragging]="dragging()"
      aria-label="開啟個人書籤"
      (pointerdown)="onPointerDown($event)"
      (pointermove)="onPointerMove($event)"
      (pointerup)="onPointerUp($event)"
      (pointercancel)="onPointerCancel()"
    >
      <span class="icon" aria-hidden="true">★</span>
      @if (total() > 0) {
        <span class="badge">{{ total() }}</span>
      }
    </button>
  `,
})
export class BookmarkFab {
  readonly collection = input.required<string>();
  readonly open = output<void>();

  private readonly bookmarks = inject(BookmarkService);
  private readonly fabRef = viewChild<ElementRef<HTMLButtonElement>>('fab');

  protected readonly pos = signal<{ left: number; top: number } | null>(null);
  protected readonly dragging = signal(false);
  protected readonly total = computed(() => this.bookmarks.count(this.collection()));

  private drag: DragSession | null = null;

  protected onPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    const el = this.fabRef()?.nativeElement;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    this.drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originLeft: rect.left,
      originTop: rect.top,
      width: rect.width,
      height: rect.height,
      moved: false,
    };
    el.setPointerCapture?.(event.pointerId);
  }

  protected onPointerMove(event: PointerEvent): void {
    const d = this.drag;
    if (!d || event.pointerId !== d.pointerId) return;
    const dx = event.clientX - d.startX;
    const dy = event.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    d.moved = true;
    this.dragging.set(true);

    const maxLeft = Math.max(8, window.innerWidth - d.width - 8);
    const maxTop = Math.max(8, window.innerHeight - d.height - 8);
    this.pos.set({
      left: Math.min(Math.max(8, d.originLeft + dx), maxLeft),
      top: Math.min(Math.max(8, d.originTop + dy), maxTop),
    });
  }

  protected onPointerUp(event: PointerEvent): void {
    const d = this.drag;
    if (!d || event.pointerId !== d.pointerId) return;
    const wasMoved = d.moved;
    this.drag = null;
    this.dragging.set(false);
    if (!wasMoved) {
      this.open.emit();
    }
  }

  protected onPointerCancel(): void {
    this.drag = null;
    this.dragging.set(false);
  }
}
