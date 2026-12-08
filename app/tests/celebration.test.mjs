import test from 'node:test';
import assert from 'node:assert/strict';
import { createCelebrationState } from '../celebration.mjs';

function setup({ presented = new Set(), reduce = false } = {}) {
  const view = { phase: 'tour', stop: 'stage-approach', journeyId: 'synthetic-a', moving: false, blocked: false };
  const motion = { reduced: reduce };
  const stage = createCelebrationState({
    view: () => view, reduced: () => motion.reduced,
    readPresented: journey => presented.has(journey),
    rememberPresented: journey => presented.add(journey)
  });
  return { view, motion, stage, presented };
}

const procession = { from: 'stage-approach', intent: 'procession' };

test('only a settled, forward procession from the approach may auto-present', () => {
  const { stage, view, presented } = setup();
  for (const stop of ['gate', 'seat', 'lineup', 'north-arch', 'stage-approach', 'after']) {
    Object.assign(view, { stop });
    assert.equal(stage.arrive(procession), false, stop);
    assert.equal(stage.replay(), false, stop);
  }
  Object.assign(view, { stop: 'diploma', moving: true });
  assert.equal(stage.arrive(procession), false);
  assert.equal(stage.replay(), false);
  view.moving = false;
  view.blocked = true;
  assert.equal(stage.arrive(procession), false);
  view.blocked = false;
  view.phase = 'dashboard';
  assert.equal(stage.arrive(procession), false);
  view.phase = 'tour';
  for (const intent of ['route-restore', 'presenter', 'reset', 'language', 'modal-close', undefined]) {
    assert.equal(stage.arrive({ ...procession, intent }), false, intent);
  }
  for (const from of ['seat', 'after', 'diploma']) {
    assert.equal(stage.arrive({ ...procession, from }), false, from);
  }
  assert.equal(presented.size, 0);
  assert.equal(stage.arrive(procession), true);
  assert.equal(stage.arrive(procession), false);
  assert.equal(stage.phase, 'sealed');
  assert(presented.has(view.journeyId));
});

test('the card opens, can replay in place, and Continue is single-use', () => {
  const { stage, view } = setup();
  view.stop = 'diploma';
  stage.arrive(procession);
  assert.equal(stage.continue(), false);
  assert.equal(stage.finish(), false);
  assert.equal(stage.reveal(), true);
  assert.equal(stage.phase, 'opening');
  assert.equal(stage.continue(), false);
  assert.equal(stage.reveal(), false);
  assert.equal(stage.finish(), true);
  assert.equal(stage.phase, 'revealed');
  assert.equal(stage.reveal(), true);
  assert.equal(stage.finish(), true);
  assert.equal(stage.continue(), true);
  assert.equal(stage.continue(), false);
  assert.equal(stage.phase, 'closed');
  view.stop = 'after';
  for (let gesture = 0; gesture < 5; gesture++) {
    assert.equal(stage.arrive(procession), false);
    assert.equal(stage.replay(), false);
  }
});

test('a new controller, reentry, modal dismissal and a reset preserve the journey guard', () => {
  const { stage, view, presented } = setup();
  view.stop = 'diploma';
  assert(stage.arrive(procession));
  assert(stage.dismiss());
  assert.equal(stage.arrive(procession), false);
  assert(stage.replay());
  assert(stage.reveal());
  view.stop = 'after';
  assert(stage.sync());
  assert.equal(stage.finish(), false);
  const restored = setup({ presented });
  restored.view.stop = 'diploma';
  assert.equal(restored.stage.arrive(procession), false);
  assert.equal(restored.stage.replay(), true);
  restored.view.journeyId = 'synthetic-b';
  assert(restored.stage.sync());
  assert.equal(restored.stage.phase, 'closed');
  assert.equal(restored.stage.arrive(procession), true);
});

test('reduced motion begins and stays on the readable certificate', () => {
  const initial = setup({ reduce: true });
  initial.view.stop = 'diploma';
  assert(initial.stage.arrive(procession));
  assert.equal(initial.stage.phase, 'revealed');
  assert.equal(initial.stage.reveal(), false);
  assert.equal(initial.stage.continue(), true);

  const changed = setup();
  changed.view.stop = 'diploma';
  changed.stage.arrive(procession);
  changed.stage.reveal();
  changed.motion.reduced = true;
  assert(changed.stage.sync());
  assert.equal(changed.stage.phase, 'revealed');
  changed.motion.reduced = false;
  assert.equal(changed.stage.sync(), false);
  assert.equal(changed.stage.phase, 'revealed');
});
