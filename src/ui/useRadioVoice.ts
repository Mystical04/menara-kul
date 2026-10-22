import * as Speech from 'expo-speech';
import { useEffect } from 'react';

import type { RadioCall } from '@/sim/radio';
import type { World } from '@/sim/world';

const CHECK_MS = 250; // how often to look for new calls
const MAX_BACKLOG = 2; // calls allowed to wait; extra ones are dropped, least important first
const MAX_AGE = 8; // seconds: an older call is out of date, so it isn't read out at all
const STUCK_MS = 15_000; // if speech never reports "done", give up on it after this long

/**
 * Speaks new radio calls out loud with text-to-speech, ONE AT A TIME.
 * When traffic is busy it keeps up by dropping calls in this order:
 *   1. your own tower instructions (you already know what you said)
 *   2. pilot read-backs and information calls
 *   3. pilot requests that need you (these are dropped last)
 * The tower always has the same voice; each pilot gets their own pitch so planes sound different.
 */
export function useRadioVoice(world: World, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    // calls already on the radio when the voice starts are not read out
    const seen = new WeakSet<RadioCall>(world.radio);
    let queue: RadioCall[] = [];
    let speakingSince: number | null = null; // Date.now() when the current call started

    const speakNext = () => {
      speakingSince = null;
      // forget calls that are out of date or about a plane that has left
      queue = queue.filter((c) => world.time - c.time <= MAX_AGE && world.planes.has(c.planeId));
      const call = queue.shift();
      if (!call) return;
      speakingSince = Date.now();
      const { pitch, rate } = voiceFor(call);
      Speech.speak(forSpeech(call.text), {
        language: 'en-US',
        pitch,
        rate: rate + 0.1 * queue.length, // talk a little faster when behind
        onDone: speakNext,
        onStopped: () => {
          speakingSince = null;
        },
        onError: speakNext,
      });
    };

    const id = setInterval(() => {
      for (const call of world.radio) {
        if (seen.has(call)) continue;
        seen.add(call);
        queue.push(call);
      }
      trimBacklog(queue);
      if (speakingSince !== null && Date.now() - speakingSince > STUCK_MS) speakingSince = null;
      if (speakingSince === null) speakNext();
    }, CHECK_MS);

    return () => {
      clearInterval(id);
      Speech.stop();
    };
  }, [world, enabled]);
}

/** Drops the least important, oldest calls until at most MAX_BACKLOG are waiting. */
function trimBacklog(queue: RadioCall[]) {
  while (queue.length > MAX_BACKLOG) {
    let drop = 0;
    for (let i = 1; i < queue.length; i++)
      if (importance(queue[i]) < importance(queue[drop])) drop = i; // ties: the oldest goes
    queue.splice(drop, 1);
  }
}

function importance(call: RadioCall): number {
  if (call.speaker === 'atc') return 0;
  return call.request ? 2 : 1;
}

/** Radio style: lower case (so words aren't spelled out) and digits one by one ("214" -> "2 1 4"). */
function forSpeech(text: string): string {
  return text.toLowerCase().replace(/\d/g, (d) => ` ${d} `);
}

/** Tower: steady and a little quick. Pilots: a pitch picked from the plane id, so it stays the same. */
function voiceFor(call: RadioCall): { pitch: number; rate: number } {
  if (call.speaker === 'atc') return { pitch: 1, rate: 1.05 };
  let hash = 0;
  for (const ch of call.planeId) hash = (hash * 31 + ch.charCodeAt(0)) % 1000;
  return { pitch: 0.8 + (hash % 5) * 0.1, rate: 1 }; // 0.8, 0.9, 1.0, 1.1 or 1.2
}
