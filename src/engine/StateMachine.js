export class StateMachine {
  constructor() {
    this.states = new Map();
    this.currentName = null;
    this.previousName = null;
    this.currentState = null;
  }

  register(name, handler) {
    this.states.set(name, handler);
  }

  transition(name, payload = {}) {
    if (!this.states.has(name)) {
      throw new Error(`State "${name}" is not registered.`);
    }

    if (this.currentState && typeof this.currentState.exit === 'function') {
      this.currentState.exit(name, payload);
    }

    this.previousName = this.currentName;
    this.currentName = name;
    this.currentState = this.states.get(name);

    if (typeof this.currentState.enter === 'function') {
      this.currentState.enter(this.previousName, payload);
    }
  }

  update(dt, elapsed) {
    if (this.currentState && typeof this.currentState.update === 'function') {
      this.currentState.update(dt, elapsed);
    }
  }

  render(ctx, width, height, elapsed) {
    if (this.currentState && typeof this.currentState.render === 'function') {
      this.currentState.render(ctx, width, height, elapsed);
    }
  }
}
