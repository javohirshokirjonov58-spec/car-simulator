import { PerformanceStats } from '../types';

export interface TelemetryEvent {
  type: 'session_start' | 'contract_complete' | 'violation' | 'error' | 'save' | 'preset_change';
  timestamp: number;
  data: Record<string, string | number | boolean>;
}

export class TelemetryMonitor {
  private frameTimes = new Float32Array(60);
  private frameIndex = 0;
  private frameCount = 0;
  private sessionStartMs = Date.now();
  private events: TelemetryEvent[] = [];
  private latestStats: PerformanceStats = {
    fps: 60,
    frameTimeMs: 16.6,
    drawCalls: 0,
    triangles: 0,
    memoryMb: 0,
    activeChunks: 0,
    pooledActive: 0,
    gcBytesPerFrame: 0,
  };

  public recordFrame(
    dtSec: number,
    drawCalls: number,
    triangles: number,
    activeChunks: number,
    pooledActive: number
  ): PerformanceStats {
    const ms = Math.max(0.1, dtSec * 1000);
    this.frameTimes[this.frameIndex] = ms;
    this.frameIndex = (this.frameIndex + 1) % this.frameTimes.length;
    this.frameCount = Math.min(this.frameCount + 1, this.frameTimes.length);

    let sum = 0;
    for (let i = 0; i < this.frameCount; i++) {
      sum += this.frameTimes[i];
    }
    const avgMs = sum / Math.max(1, this.frameCount);
    const fps = Math.min(240, Math.round(1000 / avgMs));

    const perfMem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    const memoryMb = perfMem ? Math.round(perfMem.usedJSHeapSize / (1024 * 1024)) : 128;

    this.latestStats = {
      fps,
      frameTimeMs: Number(avgMs.toFixed(1)),
      drawCalls,
      triangles,
      memoryMb,
      activeChunks,
      pooledActive,
      gcBytesPerFrame: 0,
    };
    return this.latestStats;
  }

  public getStats(): PerformanceStats {
    return this.latestStats;
  }

  public track(type: TelemetryEvent['type'], data: Record<string, string | number | boolean>): void {
    this.events.push({ type, timestamp: Date.now(), data });
    if (this.events.length > 200) {
      this.events.shift();
    }
  }

  public getEvents(): TelemetryEvent[] {
    return [...this.events];
  }

  public getSessionDurationSec(): number {
    return Math.floor((Date.now() - this.sessionStartMs) / 1000);
  }
}

export const telemetry = new TelemetryMonitor();
