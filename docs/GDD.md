# Game Design & Technical Architecture Document (GDD v1.0)
**Project:** EuroAgro Drive 3D (`car-simulator`)  
**Genre:** Professional 3D Open-World Simulator (Auto, Logistics & Agriculture)  
**Target Platforms:** PC (Windows / macOS WebGL2), Mobile (iOS / Android Responsive WebGL2)  
**Languages:** O'zbek (`uz`), Русский (`ru`), English (`en`) via `LocalizationTable`

## 1. Architecture Overview
- **Rendering & Engine:** Three.js (`WebGLRenderer`, ACES Filmic Tone Mapping, PCFSoftShadowMap) + TypeScript + Vite.
- **Modular ECS (`src/core/ecs.ts`):** Entities, component maps, and decoupled systems (`WorldTrafficAndAgro`).
- **Zero-GC Pooling (`src/core/objectPool.ts`):** Pre-allocated fixed-capacity pools for weather particles (rain/snow).
- **Persistence (`src/save/saveManager.ts`):** Web Crypto `AES-256-GCM` encryption, 5 manual slots, 5-minute + post-delivery auto-save, checksum validation, and automatic backup recovery.

## 2. Physics & Simulation Modules
- **6 Road/Terrain Surfaces (`src/physics/surfaces.ts`):** `asphalt`, `wet_asphalt`, `sand`, `mud`, `snow`, `ice` with weather and elevation transitions.
- **Powertrain & Gearbox (`src/physics/powertrain.ts`):** Torque curve, HP scaling, Automatic / Semi-Automatic / Full Manual (+ Clutch), 4WD/AWD, Differential Lock.
- **Braking (`src/physics/brakes.ts`):** ABS, 3-stage Retarder, Engine Brake, thermal Brake Fade above 320°C.
- **Rollover & Damage (`src/physics/vehiclePhysics.ts`):** Cargo-dependent Center of Mass shift, SSF rollover threshold, 0–100% subsystem damage (`engine`, `transmission`, `suspension`, `body`, `tires`).

## 3. Graphics Presets & Performance Budget
| Metric | PC (High/Ultra) | Mobile (High) |
|---|---|---|
| Target FPS | 60–120 FPS (<16.6 ms) | 60 FPS (<16.6 ms) |
| Max Draw Calls | 1,500–2,200 | 400–700 |
| Garbage Collection | 0 B/frame in particle pools | 0 B/frame in particle pools |

Implemented presets: `low`, `medium`, `high`, `ultra` + custom Render Scale (50%–150%), Upscaling (`off`/`dlss`/`fsr3`/`xess`), FPS Cap (`30/60/90/120/unlimited`), V-Sync, Cabin Mirror Quality (`off/low/medium/high`), Terrain Deformation, Motion Blur, FOV (`60°–110°`), and Camera Shake.

## 4. QA Acceptance Verification
- TypeScript strict compilation (`npm run typecheck`): 0 errors
- Automated test suite (`npm test`): Physics, Farming, Logistics/YHQ, Systems (i18n, AES-256 Save, Presets, Input, ECS/Pool), and UI integration
- Production bundle (`npm run build`): Vite production build verified
