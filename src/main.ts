import './ui/styles.css';
import { SimulatorApp } from './game/SimulatorApp';
import { telemetry } from './core/telemetry';

window.addEventListener('error', (ev) => {
  telemetry.track('error', { message: ev.message || 'Unknown window error' });
});

const canvas = document.getElementById('sim-canvas') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud-root') as HTMLElement;
const modalRoot = document.getElementById('modal-root') as HTMLElement;

const app = new SimulatorApp(canvas, hudRoot, modalRoot);
app.start();
