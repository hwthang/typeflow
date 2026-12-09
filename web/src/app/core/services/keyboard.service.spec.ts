import { TestBed } from '@angular/core/testing';
import { KeyboardService } from './keyboard.service';

function press(init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  document.dispatchEvent(event);
  return event;
}

describe('KeyboardService', () => {
  let service: KeyboardService;

  beforeEach(() => {
    service = TestBed.inject(KeyboardService);
  });

  it('runs a matching shortcut and prevents the browser default', () => {
    const action = vi.fn();
    service.register([{ code: 'Digit1', alt: true, action }]);
    const event = press({ code: 'Digit1', altKey: true });
    expect(action).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it('never touches plain typing', () => {
    const action = vi.fn();
    service.register([{ code: 'Digit1', alt: true, action }]);
    const event = press({ code: 'Digit1', key: '1' });
    expect(action).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it('ignores AltGr (Ctrl + Alt) for Alt shortcuts', () => {
    const action = vi.fn();
    service.register([{ code: 'Digit1', alt: true, action }]);
    press({ code: 'Digit1', altKey: true, ctrlKey: true });
    expect(action).not.toHaveBeenCalled();
  });

  it('does not prevent the default when the action reports it did not apply', () => {
    service.register([{ code: 'Escape', action: () => false }]);
    expect(press({ code: 'Escape' }).defaultPrevented).toBe(false);
  });

  it('stops handling after unregistering', () => {
    const action = vi.fn();
    const unregister = service.register([{ code: 'Enter', ctrl: true, action }]);
    unregister();
    press({ code: 'Enter', ctrlKey: true });
    expect(action).not.toHaveBeenCalled();
  });
});
