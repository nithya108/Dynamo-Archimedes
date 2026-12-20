"use strict";

const DYNAMO_LEVELS = [
  {
    id: 1,
    name: "The First Rotation",
    difficulty: "Easy",
    description: "One Archimedes screw-pump and flywheel-coil. Lift water parcels into the upper cistern.",
    timeLimit: 60,
    fogRate: 0,
    backspinInterval: 0,
    energyDrain: 0,
    pumps: [
      { id: "P1", x: 480, cisternTarget: 4, baseSpeed: 1.0, initialSpeed: 1.2 },
    ],
  },
  {
    id: 2,
    name: "The Split Channels",
    difficulty: "Medium",
    description: "Two screw-pumps with independent controls and drifting fog.",
    timeLimit: 70,
    fogRate: 2.2,
    backspinInterval: 0,
    energyDrain: 1.5,
    pumps: [
      { id: "P1", x: 310, cisternTarget: 4, baseSpeed: 1.0, initialSpeed: 1.2 },
      { id: "P2", x: 650, cisternTarget: 4, baseSpeed: 1.25, initialSpeed: 1.0 },
    ],
  },
  {
    id: 3,
    name: "The Backspin Chamber",
    difficulty: "Hard",
    description: "Three interconnected screw-pumps, backspin torque spikes, and spreading fog.",
    timeLimit: 80,
    fogRate: 2.8,
    backspinInterval: 8.5,
    energyDrain: 2.2,
    pumps: [
      { id: "P1", x: 220, cisternTarget: 4, baseSpeed: 1.0, initialSpeed: 1.1 },
      { id: "P2", x: 480, cisternTarget: 4, baseSpeed: 1.2, initialSpeed: 1.2 },
      { id: "P3", x: 740, cisternTarget: 4, baseSpeed: 1.35, initialSpeed: 1.0 },
    ],
  },
  {
    id: 4,
    name: "The Grand Dynamo",
    difficulty: "Very Hard",
    description: "Four interconnected screw-pumps, overlapping backspin spikes, and dynamic fog.",
    timeLimit: 95,
    fogRate: 3.4,
    backspinInterval: 6.5,
    energyDrain: 2.8,
    pumps: [
      { id: "P1", x: 165, cisternTarget: 4, baseSpeed: 1.0, initialSpeed: 1.1 },
      { id: "P2", x: 375, cisternTarget: 4, baseSpeed: 1.2, initialSpeed: 1.2 },
      { id: "P3", x: 585, cisternTarget: 4, baseSpeed: 1.3, initialSpeed: 1.1 },
      { id: "P4", x: 795, cisternTarget: 4, baseSpeed: 1.45, initialSpeed: 1.0 },
    ],
  },
];

if (typeof window !== "undefined") window.DYNAMO_LEVELS = DYNAMO_LEVELS;
if (typeof module !== "undefined" && module.exports) module.exports = DYNAMO_LEVELS;
