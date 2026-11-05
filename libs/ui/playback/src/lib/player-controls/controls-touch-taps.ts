/** Observe viewport taps before a vendor player cancels the synthetic click. */
export class ControlsTouchTaps {
    private press: { id: number; x: number; y: number; at: number } | null =
        null;
    private lastTap: { target: EventTarget | null; at: number } | null = null;

    attach(
        surface: HTMLElement,
        accepts: (event: PointerEvent) => boolean,
        tap: (event: PointerEvent) => void
    ): () => void {
        this.press = null;
        this.lastTap = null;
        const down = (event: PointerEvent) => {
            if (event.pointerType !== 'touch') return;
            this.press =
                event.isPrimary === false || !accepts(event)
                    ? null
                    : {
                          id: event.pointerId,
                          x: event.clientX,
                          y: event.clientY,
                          at: Date.now(),
                      };
        };
        const move = (event: PointerEvent) => {
            if (
                this.press !== null &&
                this.press.id === event.pointerId &&
                Math.hypot(
                    event.clientX - this.press.x,
                    event.clientY - this.press.y
                ) > 10
            ) {
                this.press = null;
            }
        };
        const cancel = () => {
            this.press = null;
        };
        const up = (event: PointerEvent) => {
            const press = this.press;
            this.press = null;
            if (
                !press ||
                press.id !== event.pointerId ||
                !accepts(event) ||
                Date.now() - press.at > 300 ||
                Math.hypot(event.clientX - press.x, event.clientY - press.y) >
                    10
            )
                return;
            this.lastTap = { target: event.target, at: Date.now() };
            tap(event);
        };
        surface.addEventListener('pointerdown', down, true);
        surface.addEventListener('pointermove', move, true);
        surface.addEventListener('pointerup', up, true);
        surface.addEventListener('pointercancel', cancel, true);
        return () => {
            surface.removeEventListener('pointerdown', down, true);
            surface.removeEventListener('pointermove', move, true);
            surface.removeEventListener('pointerup', up, true);
            surface.removeEventListener('pointercancel', cancel, true);
            this.press = null;
            this.lastTap = null;
        };
    }

    consumesClick(event: MouseEvent): boolean {
        const tap = this.lastTap;
        this.lastTap = null;
        return (
            tap !== null &&
            Date.now() - tap.at <= 1000 &&
            event.target === tap.target
        );
    }
}
