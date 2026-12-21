// Node에서 브라우저용 engine.js를 그대로 쓰기 위한 Worker 흉내
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const sfFactory = require('stockfish');
globalThis.Worker = class {
  constructor() {
    this.sf = sfFactory('lite-single', (line) => this.onmessage && this.onmessage({ data: line }));
  }
  postMessage(c) { this.sf.processCommand(c); }
  terminate() { this.sf.terminate(); }
};
