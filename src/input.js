// Keyboard plus touch/mouse on the game canvas. The first finger down steers by how far it
// has been dragged sideways from where it landed; holding the on-screen NITRO button (a
// separate element, so it never touches the steering) fires the nitro.

const BLOCKED = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);
const STEER_PX = 60; // drag this far sideways for full lock (at sensitivity 1)

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.steerPx = STEER_PX;
    this.pointers = new Map(); // id -> { startX, x, y }
    this.steerId = null; // the pointer that steers
    this.touched = false; // a finger has been on the screen (not just a mouse)
    this.nitroHeld = false; // the on-screen NITRO button is down
    this.onKeyDown = null;
    this.onPointerDown = null;

    window.addEventListener('keydown', (e) => {
      if (BLOCKED.has(e.code)) e.preventDefault();
      if (!e.repeat) this.onKeyDown?.(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pointers.clear();
      this.steerId = null;
      this.nitroHeld = false;
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') this.touched = true;
      canvas.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { startX: e.clientX, x: e.clientX, y: e.clientY });
      if (this.steerId === null) this.steerId = e.pointerId;
      this.onPointerDown?.();
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      p.x = e.clientX;
      p.y = e.clientY;
    });
    const end = (e) => {
      this.pointers.delete(e.pointerId);
      if (e.pointerId !== this.steerId) return;
      // hand steering to a finger that's still down, starting from where it is now
      this.steerId = null;
      for (const [id, p] of this.pointers) {
        p.startX = p.x;
        this.steerId = id;
        break;
      }
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  }

  bindNitro(button) {
    const nitroPointers = new Set(); // a second thumb on the button doesn't end it when the first lifts
    const sync = () => {
      this.nitroHeld = nitroPointers.size > 0;
      button.classList.toggle('held', this.nitroHeld);
    };
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      nitroPointers.add(e.pointerId);
      try { button.setPointerCapture(e.pointerId); } catch {}
      sync();
    });
    const up = (e) => {
      nitroPointers.delete(e.pointerId);
      sync();
    };
    button.addEventListener('pointerup', up);
    button.addEventListener('pointercancel', up);
    button.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', () => {
      nitroPointers.clear();
      sync();
    });
  }

  // 1 is the original feel; lower needs a longer drag for the same turn, higher a shorter one
  setSensitivity(k) {
    this.steerPx = STEER_PX / k;
  }

  down(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  // -1..1, positive = right
  steer() {
    let s = 0;
    if (this.down('ArrowLeft', 'KeyA')) s -= 1;
    if (this.down('ArrowRight', 'KeyD')) s += 1;
    const p = this.pointers.get(this.steerId);
    if (p) s += (p.x - p.startX) / this.steerPx;
    return Math.max(-1, Math.min(1, s));
  }

  boost() {
    if (this.down('ArrowUp', 'KeyW', 'Space', 'ShiftLeft', 'ShiftRight')) return true;
    return this.nitroHeld;
  }
}
