const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const sandbox = { window: {}, playerSpeed: 12 };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../assets/scripts/core/auto-play-ai.js"), "utf8"), sandbox);
const ai = sandbox.window.AutoPlayAI;
const { bounds, clearance, touches, orbMotion, planControls } = ai._test;
const orb = { x: 22, y: 85, w: 12, h: 12, type: "jump_ring", orbId: 36 };
const hazard = { x: 80, y: 30, w: 18, h: 20, type: "hazard" };
const falling = { y: 100, yVelocity: -10, upKeyDown: false };
assert.equal(planControls(falling, 0, 12, [orb, hazard], 0), true, "press the orb to avoid the hazard");
assert.equal(planControls(falling, 0, 12, [hazard], 0), false, "no orb means no useful press");
assert.equal(planControls({ ...falling, upKeyDown: true, queuedHold: false }, 0, 12, [orb, hazard], 0), false, "release to prepare a fresh orb press");
const robot = { y: 65, yVelocity: 10, isRobot: true, isJumping: true, upKeyDown: true, robotAccel: 0.2 };
assert.equal(planControls(robot, 0, 12, [{ x: 70, y: 45, w: 15, h: 45, type: "solid" }], 0), true, "hold the robot jump");
assert.equal(planControls(robot, 0, 12, [], 0), false, "release when extra height is unnecessary");
assert.equal(bounds({ x: 1, y: 2, w: 30, h: 10, rotationDegrees: 90, type: "solid" }).w.toFixed(0), "5");
assert.equal(touches(orb, 22, 85, 18), true);
assert.ok(clearance(80, 30, 9, [hazard]) < 0);
assert.equal(orbMotion({ orbId: 1022 }, { flip: 1, v: 0 }, {}, {}).flip, -1);
const state = { ...falling };
let presses = 0;
const scene = {
  _state: state, _playerWorldX: 0, _player: { _isObjectActivated: () => false },
  _level: {
    getNearbySectionObjects: () => [
      { ...orb, w: 24, h: 24 },
      { ...hazard, w: 36 / 0.68, h: 40 / 0.68 }
    ],
    getFloorY: () => 0, getCeilingY: () => null
  },
  _pushButton() { presses++; state.upKeyDown = true; },
  _releaseButton() { state.upKeyDown = false; }
};
ai.setEnabled(true, scene);
ai.updateUI(scene);
ai.step(scene);
assert.equal(presses, 1, "live controller sends a press for a jump_ring");
ai.setEnabled(false, scene);
assert.equal(state.upKeyDown, false, "disabling releases held input");
console.log("AutoAI controller tests passed");
