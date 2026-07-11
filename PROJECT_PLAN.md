# Trading Card Sorting Platform — Project Plan

## 1. Product goal

Extend the existing MTG identification, inventory, storage, and retrieval machine into a configurable multi-game trading-card platform. An operator selects a trading-card game, loads cards through up to five input cells, chooses a sorting profile, and sends recognized cards to twenty output cells or calibrated storage locations. The same platform must also support locating and retrieving individual cards or deck lists through the machine's Cartesian gantry.

The software must change its user interface, card fields, validation, and available sorting rules according to the selected card game.

## 2. Working assumptions to confirm

- "Five loading cells" means five physical card input slots/hoppers.
- "Twenty sorting cells" means twenty physical output bins/slots.
- The provided base specification requires computer-controlled sensors and actuators, but the controller and communication protocol are still unknown.
- The provided base specification requires high-resolution image capture, but the camera and lighting hardware are still unknown.
- A separate reject/manual-review path is available. If not, one of the twenty output cells must be reserved for unknown cards, low-confidence matches, and errors.
- The first release will operate one machine locally. Multi-machine and cloud administration can follow later.

## 3. Confirmed base-machine design

The supplied `MTG Automated Card Identification and Sorting Machine.pdf` establishes these requirements:

- A Cartesian X/Y/Z gantry moves between calibrated storage locations.
- A vacuum gripper picks and places individual cards.
- A mechanical gripper handles card boxes or loads of approximately 5 kg.
- The current vision pipeline uses a trained YOLO model referenced as `exp3.pt`, combined with OCR, artwork similarity, set-symbol recognition, layout recognition, and database matching.
- Scryfall is the MTG master-data source and must be cached locally.
- MySQL is the central database for card master data, physical-card inventory, jobs, storage locations, and movement history.
- Every physical copy of a card receives its own inventory record.
- Storage locations use a hierarchy such as rack, row, column, box, slot, and compartment, with capacity and status.
- The machine must support scan/catalogue, sort, retrieve one card, retrieve a deck list, move inventory, verify inventory, and return cards to storage.
- Physical movement must be confirmed by sensors, recorded as a transaction, and recoverable after failure or restart.
- Machine coordinates must be stored in configuration/database records and edited through a calibration interface, never scattered as hard-coded values.
- Strict separation between the UI, vision, matching, inventory, job management, and hardware control is mandatory. The production operator interface runs in hardware mode and must never claim the machine is connected when its controller is unavailable.

## 4. Core operator workflow

1. Start the machine and run a safety/connection check.
2. Select the card game, such as Magic: The Gathering or Pokémon.
3. Select which of the five loading cells are active.
4. Select or create a sorting profile.
5. Assign rules to the twenty output cells.
6. Validate the configuration, including overlaps and cards that match no rule.
7. Load cards and start the job.
8. For each card, capture an image, identify the card, obtain game-specific fields and cached price data, create a physical inventory record, evaluate the rules, and route the card.
9. Show live counts, input/output-cell state, recognition confidence, errors, and estimated progress.
10. Pause, resume, stop, or recover cards safely.
11. Save/export a job report containing identified cards, destinations, exceptions, and timing.

Retrieval jobs use the same inventory source of truth: the operator searches for cards or uploads a deck list, the job manager selects physical copies and an optimized pick sequence, the gantry retrieves them, sensors verify each pick, and inventory locations are updated transactionally.

## 5. MVP features

### Game selection and dynamic UI

- Game-selection screen.
- Initial MTG game profile, with other games added as data/configuration rather than hard-coded screens.
- Each game profile defines visible card fields, supported sorting criteria, recognition method, data source, and UI labels.

### Five loading cells

- Enable/disable each input cell.
- Display empty, ready, feeding, paused, jammed, and offline states.
- Configure feed order: sequential, round-robin, or operator-selected priority.
- Show per-cell processed and remaining counts when sensors can provide them.

### Twenty output cells

- Visual twenty-cell layout matching the physical machine.
- Give each cell a name, color, rule, capacity, and priority.
- Reserve cells for reject/manual review, overflow, or unmatched cards.
- Detect and alert when a cell is full or unavailable.
- Prevent a job from starting when rules conflict or required fallback behavior is missing.

### Sorting profiles

- Alphabetical: letter ranges or exact name ranges.
- Price: configurable price bands, currency, market/provider, card condition, and price-cache age.
- Rarity: game-specific rarity values.
- Set/expansion.
- Card number/collector number.
- Game-specific properties such as MTG color, type, format legality, or foil status.
- Multi-level rules, for example: rarity first, then alphabetical, with explicit priority.
- Reusable named templates and a dry-run preview showing expected bin assignments.

### Operations and safety

- Start, pause, resume, controlled stop, and emergency-stop indication.
- Machine connectivity and sensor/actuator health.
- Jam, double-feed, unrecognized card, low-confidence recognition, unavailable bin, and full-bin recovery flows.
- Never move hardware when the safety state is unknown or disconnected.
- Audit log for commands, operator actions, recognitions, and routing decisions.

### Inventory, storage, and retrieval

- One inventory record for every physical card copy.
- Search inventory by game, card, set, printing, language, finish, condition, price, and location.
- Track rack, row, column, box, slot, compartment, capacity, and availability.
- Create jobs to retrieve a card or deck list, move cards, verify inventory, and return cards to storage.
- Preserve a transactional movement history so database state can be reconciled with the physical machine.

## 6. Recommended architecture

### Operator application

- Touch-friendly React/TypeScript interface.
- Screens for setup, game selection, sorting profile, live job monitoring, manual review, history, and settings.
- UI reads game-profile definitions so different games can change fields and rules without duplicating the application.

### Local control service

- Python/FastAPI service running on the machine computer.
- Owns jobs, card recognition, rule evaluation, inventory, price/catalog caching, reporting, and machine state.
- Uses WebSocket events for live UI updates.
- Runs locally so the machine can continue safely when the internet is unavailable.

### Machine adapter

- A strict interface between the application and the physical controller.
- Supports serial, USB, TCP, PLC, or microcontroller communication after the real protocol is confirmed.
- Converts hardware-specific signals into stable states and commands for X/Y/Z motion, homing, vacuum, the mechanical gripper, presence sensors, limit switches, and safety inputs.
- Supports calibrated absolute and relative movement, collision prevention, motion timeouts, failed-pick detection, retry, and restart recovery.
- Automated tests may use a fake controller behind the same interface, but test behavior is not exposed as an operator mode.

### Game profiles and card data

- A plug-in/configuration layer for each trading-card game.
- Defines card schema, recognition requirements, catalog source, price source, rarity values, and allowed sort fields. For MTG, the profile uses the local Scryfall dataset.
- Catalog and pricing data are cached locally with provider/time/currency recorded for every price.

### Storage

- MySQL, as required by the base-machine specification.
- Stores game profiles, separated official card master data, physical-card inventory, catalog/price cache, calibrated machine locations, sorting profiles, jobs, detections, movements, destinations, and event logs.
- Image files remain in managed storage, with their paths and retention state recorded in MySQL.

## 7. Recognition pipeline

1. Detect that one card is in the scan position.
2. Capture and normalize the image.
3. Identify the game or validate it against the selected game.
4. Run the current `exp3.pt` YOLO model where compatible, then OCR and visual feature extraction for set symbol, collector number, name, artwork, language, and finish.
5. Rank and reconcile candidates against the selected game's local catalog; for MTG this is the local Scryfall database.
6. Calculate confidence and request manual review below a configurable threshold.
7. Enrich the match with cached price and game-specific metadata.
8. Evaluate the active sorting profile.
9. Reserve a valid output cell, command the machine, and confirm arrival using sensors.
10. Record the result and retain diagnostic images according to the configured privacy/storage policy.

## 8. Rule-engine behavior

- Rules are evaluated deterministically using explicit priority.
- The UI warns about overlapping rules and uncovered cards before a job starts.
- Every profile defines fallback behavior: reject cell, overflow cell, pause, or operator review.
- A price rule records the source, currency, card printing/variant, condition assumption, and time retrieved.
- A cell assignment is not considered successful until the destination sensor confirms it.
- Game-specific rules are exposed only when supported by the active game profile.

## 9. Delivery phases

### Phase 0 — Discovery and hardware contract

- Document the existing X/Y/Z gantry, controller, motors, limit switches, card-presence sensors, vacuum gripper, mechanical gripper, camera, emergency-stop circuit, cell capacities, command protocol, and operating system.
- Locate and validate `exp3.pt`, including its YOLO version, classes, training inputs, dependencies, and expected preprocessing.
- Confirm terminology and the actual card path from five inputs to twenty outputs.
- Define measurable targets for throughput, recognition accuracy, routing accuracy, and recovery time.
- Deliverable: approved requirements and hardware interface specification.

### Phase 1 — Software foundation and hardware boundary

- Define the MySQL schema and build the local Scryfall import/update process while keeping master data separate from physical inventory.
- Create the UI, API, event model, job state machine, game-profile format, sorting-rule format, and calibrated-location model.
- Build the controller interface and automated test doubles for gantry, gripper, input, output, limit, safety, disconnect, and recognition events.
- Deliverable: a hardware-safe API that remains disconnected until a real controller driver is configured.

### Phase 2 — Operator MVP

- Implement game selection, dynamic UI, sorting-profile editor, twenty-cell assignment, inventory search, deck-list jobs, calibration UI, job controls, live monitoring, exception handling, and reports.
- Include an MTG profile and deterministic test card data.
- Deliverable: operator-tested MVP with a real-controller connection boundary.

### Phase 3 — Recognition and data integration

- Integrate camera capture, MTG identification, catalog sync, pricing, cache policy, confidence threshold, and manual review.
- Test different sets, foils, languages, sleeves, card orientation, lighting, and damaged cards.
- Deliverable: benchmarked recognition pipeline and reliable routing decisions.

### Phase 4 — Physical machine integration

- Implement the real machine adapter and sensor confirmation.
- Calibrate timing and routing for all input/output combinations.
- Test emergency stop, power loss, disconnect, double feed, jam, full cell, unknown card, and restart/recovery.
- Deliverable: controlled pilot on the physical machine.

### Phase 5 — Production hardening

- Add installer/startup service, backups, diagnostics bundle, access control, logs, health checks, operating procedures, and maintenance documentation.
- Run sustained batches and measure agreed acceptance criteria.
- Deliverable: production release for one machine.

### Phase 6 — Additional games and fleet features

- Add more game profiles after MTG is stable.
- Consider centralized catalog updates, remote dashboards, multi-machine management, user roles, and inventory integrations.

## 10. Testing and acceptance criteria

Numerical targets must be agreed during discovery. The acceptance suite should cover:

- Correct UI fields and rule choices for every supported game.
- All five input cells and all twenty output cells.
- Homing, calibrated X/Y/Z movement, individual-card vacuum picking, mechanical box gripping, and sensor confirmation.
- Deterministic assignment for every rule and priority combination.
- Recognition accuracy by set, treatment, language, sleeve, orientation, and card condition.
- End-to-end physical routing accuracy confirmed by sensors.
- Sustained cards-per-minute throughput without data loss.
- Safe behavior during jams, full cells, disconnects, restarts, power loss, and emergency stops.
- Complete reconciliation: every fed card is sorted, rejected, awaiting review, or explicitly recorded as unresolved.

## 11. Decisions required before implementation

1. What controller/PLC/microcontroller does the current machine use, and how can a computer communicate with it?
2. What motors and sensors exist at each input, scan point, diverter, and output cell?
3. Is there already a camera/scanner and lighting setup? If so, what model and resolution?
4. Where is `exp3.pt`, which YOLO version produced it, and what labels/features was it trained to detect?
5. Is there a separate reject path, or must one of the twenty cells be reserved?
6. How do the five loading cells and twenty sorting cells map to the gantry's rack/row/column/box/slot hierarchy?
7. Which operating system and computer will run the software?
8. Is MTG the only game in version 1? Which game should be second?
9. For price sorting, which market/provider, currency, card condition, and update frequency are required?
10. What are the target cards per minute, recognition accuracy, routing accuracy, and maximum pick retry count?
11. Must the machine work fully offline, and how often may catalog/price data synchronize?
12. Should operators only run saved profiles, or may they create and edit rules directly on the machine?

## 12. Recommended first development milestone

After the controller details are recorded, build the first physical-machine vertical slice:

- Select MTG.
- Activate any of five sensor-driven input cells without entering card quantities.
- Configure twenty output cells using alphabetical, rarity, and fixed price-band rules.
- Feed a test catalog through the recognition stub.
- Display and record each card's output-cell decision.
- Home and move the real X/Y/Z gantry to calibrated locations, then confirm vacuum pick/place through sensors.
- Create and update individual physical-inventory records in MySQL.
- Exercise unknown-card, failed-pick, full-cell, jam, emergency/limit event, and pause/resume/restart behavior.

This proves the application structure and sorting behavior before the software can command physical motion.

## 13. Development status - operator foundation

Completed on July 10, 2026:

- React/TypeScript operator console with a production build.
- FastAPI control service and WebSocket job-state stream.
- Dynamic profiles for MTG, Pokémon TCG, and Yu-Gi-Oh!, including game-specific sort fields.
- Five configurable loading cells and twenty programmable output cells.
- Alphabetical, price, rarity, and game-specific sorting presets plus per-cell editing.
- Deterministic priority-based routing, fallback behavior, and an 85% manual-review threshold.
- Hardware-mode status reporting that blocks jobs until the physical controller is configured.
- Game-specific A-Z distributions across all twenty outputs, calculated from current catalog name volumes.
- Sensor-driven loading-cell configuration with no manually entered card counts.
- MySQL 8 schema for catalog data, physical inventory, storage locations, sorting profiles, jobs, movements, calibration positions, and machine events.
- Automated backend/API tests and frontend calculation tests.
- Browser-verified job setup, game switching, custom cell configuration, twenty-slot alphabetical mapping, and disconnected-controller safety behavior.

Not yet connected:

- A running MySQL server and persistent repositories.
- The local Scryfall bulk-data import/update process.
- The real `exp3.pt` model, OCR, image preprocessing, and camera feed.
- The Cartesian gantry controller, motors, limit switches, grippers, presence sensors, emergency-stop circuit, and calibrated physical coordinates.
- Production authentication, installers, backups, diagnostics, and deployment packaging.
