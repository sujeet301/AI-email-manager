// Stand-in for the Socket.IO client: tests call trigger(event, payload) to simulate server pushes.
export const fakeSocket = {
  handlers: {},
  on(event, fn) { this.handlers[event] = fn; return this; },
  close() { this.handlers = {}; },
  connect() {},
  trigger(event, payload) { this.handlers[event]?.(payload); },
};
