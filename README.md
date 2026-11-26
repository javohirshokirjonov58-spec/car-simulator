# EuroAgro Drive 3D — Professional Auto, Logistics & Farm 3D Simulator

**EuroAgro Drive 3D** is a modular, cross-platform WebGL 3D Simulator built with **Three.js + TypeScript + Vite**, uniting **Heavy Auto & Logistics Trucking** and **Agriculture & Livestock Farming** inside a single dynamic open-world simulation.

## Key Features

### 1. Core Simulation & Architecture
- **Modular ECS + Component Architecture**: Clean separation across `core/`, `physics/`, `world/`, `vehicles/`, `logistics/`, `farming/`, `ai/`, `audio/`, `input/`, `graphics/`, `save/`, and `i18n/`.
- **Full Localization (UZ / RU / EN)**: Dynamic `LocalizationTable` switching seamlessly between O‘zbek, Русский, and English.
- **AES-256 Encrypted Save System**: Web Crypto API (`AES-256-GCM`) encrypted persistence with **5 Manual Save Slots**, **5-minute Auto-Save + Post-Delivery Auto-Save**, checksum verification, and automatic **Backup Recovery** against corruption.
- **3D Spatial Web Audio**: Procedural RPM engine synthesizer, turbo/retarder whistle, surface-dependent tire noise, rain ambient, Doppler spatial passing traffic, and independent Master / Music / SFX / Voice sliders.

### 2. Auto & Logistics 3D Simulator
- **6 Surface Physics Models**: `asphalt`, `wet_asphalt`, `sand`, `mud`, `snow`, `ice` dynamically reacting to rain, winter, and mountain elevation.
- **Powertrain & Transmission**: Realistic torque curves, Horsepower scaling, **Automatic / Semi-Automatic / Full Manual (with Clutch)** modes, 4WD/AWD, Differential Lock, and Cruise Control.
- **Brakes & Safety**: ABS pulsing, 3-stage Retarder, Engine Brake, brake pad temperature & **Brake Fade** overheating.
- **Suspension, Cargo Center-of-Mass & Rollover**: Heavy cargo shifts Center of Mass; sharp high-speed turns produce body roll, rollover warnings, and full rollover physics.
- **Subsystem Health (0–100%)**: Engine, Transmission, Suspension, Body, and Tires. Below 30% causes stalling or steering pull drift.
- **Contracts & YHQ Traffic Rules**: `fragile`, `adr`, `heavy`, `perishable`, and `standard` cargo contracts; speed radars, traffic lights, oncoming lane triggers, fines, and driver rating.
- **Career Progression**: Hired Driver → Independent Owner-Operator → Logistics Company (bank loans, garages, hired AI drivers earning passive income) + Modular 3D Tuning.

### 3. Farm & Agriculture 3D Simulator
- **Dynamic Soil Grid**: Real-time field states (`unplowed`, `plowed`, `cultivated`, `seeded`, `fertilized`, `harvested`) + wheel tracks + moisture, nitrogen, weeds, and pH fertility metrics.
- **5 Crops × 6 Growth Stages**: Wheat, Corn, Cotton, Potato, Sunflower across 4 Seasons (`spring`, `summer`, `autumn`, `winter`) with rain harvest blocking.
- **Tractor HP vs Implement Compatibility**: 3-point hitch & PTO checks for Plow, Cultivator, Seeder, Sprayer, and Combine Harvester Header + Front Loader arm controls & autonomous row-by-row **Helper AI**.
- **Livestock & Production Chains**: Cows, Sheep, Chickens, Horses + `Wheat → Mill → Flour → Bakery → Bread` and `Milk → Cheese Factory → Cheese`, dynamic seasonal market prices, silo storage, and placeable buildings.

### 4. Graphics Presets, Multi-Camera Rig & Controls
- **4 Graphics Presets (`Low` / `Medium` / `High` / `Ultra`) + Custom Settings**: Upscaling (`DLSS` / `FSR3` / `XeSS`), Render Scale (`50%–150%`), FPS Cap (`30/60/90/120/Unlimited`), V-Sync, Cabin Mirror Quality (`Off/Low/Med/High` real-time RenderTargets), Terrain Deformation, Motion Blur, FOV (`60°–110°`), and Camera Shake.
- **4 Camera Modes**: Interactive 1st-Person Cabin (animated steering wheel, live analog needles, working wipers clearing rain, real-time side mirrors, look-into-turn, Q/E lean-out), 3rd-Person 360° Orbit with ground collision & speed FOV, Work/Hitch Camera, Free Drone Camera.
- **Controls**: PC Keyboard+Mouse (Full Key Remapping + Linear/Exponential curves + Deadzone), Gamepad/Steering Wheel support, and Mobile Touch / Virtual Wheel / Gyroscope controls.

## Installation & Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in a modern desktop or mobile browser.

### Testing & Production Build

```bash
npm run typecheck
npm test
npm run build
```

## Controls Quick Reference
- `W / S / A / D` (or Arrow keys): Throttle / Brake / Steering
- `Space`: Handbrake | `Z`: Clutch | `Shift / Ctrl`: Gear Up / Down | `T`: Cycle Auto / Semi-Auto / Manual
- `C`: Switch Camera (`Chase` / `Cabin` / `Work` / `Free`) | `Q / E`: Lean out Left / Right
- `J`: Windshield Wipers | `L`: Headlights (`Off / Low / High / Fog`) | `K`: Horn
- `4`: 4WD / AWD | `5`: Differential Lock | `N`: Retarder | `G`: Cruise Control
- `B`: Engage/Lower Implement | `R / F`: Front Loader Up / Down | `F`: Interact (Fuel / Rest / Repair / Wash)
- `Backspace`: Recover from Rollover / Restart Stalled Engine
