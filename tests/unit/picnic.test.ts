// Picnic Plates: combos are read right, pals change scores as they say, games are seeded and finish, tickets come
// from runs and are capped, and rewards stay a modest share of a run's acorns.
import { describe, expect, it } from 'vitest';
import { PICNIC } from '../../src/data/picnic';
import { bestCombo, choosePal, finishPicnic, newGame, palPool, picnicReward, scorePlate, serve, startPicnic, swap, type Card } from '../../src/core/picnic';
import { acornsForWaves, finishRun, frontier, metaStat } from '../../src/core/meta';
import { defaultProfile } from '../../src/core/profile';
import { Run } from '../../src/core/run';
import { buildSetup } from '../../src/core/meta';

const c = (id: number, snack: Card['snack'], n: number): Card => ({ id, snack, n });

describe('Picnic Plates', () => {
  it('reads combos', () => {
    expect(bestCombo([c(1, 'berry', 3)]).combo).toBe('single');
    expect(bestCombo([c(1, 'berry', 3), c(2, 'acorn', 3)]).combo).toBe('pair');
    expect(bestCombo([c(1, 'berry', 3), c(2, 'acorn', 3), c(3, 'honey', 5), c(4, 'clover', 5)]).combo).toBe('twoPair');
    expect(bestCombo([c(1, 'berry', 3), c(2, 'acorn', 3), c(3, 'honey', 3)]).combo).toBe('three');
    expect(bestCombo([1, 2, 3, 4, 5].map((n) => c(n, n % 2 ? 'berry' : 'acorn', n))).combo).toBe('run');
    expect(bestCombo([1, 3, 5, 7, 8].map((n) => c(n, 'honey', n))).combo).toBe('basket');
    expect(bestCombo([c(1, 'berry', 3), c(2, 'acorn', 3), c(3, 'honey', 3), c(4, 'clover', 6), c(5, 'berry', 6)]).combo).toBe('table');
    expect(bestCombo([c(1, 'berry', 3), c(2, 'acorn', 3), c(3, 'honey', 3), c(4, 'clover', 3)]).combo).toBe('four');
    expect(bestCombo([2, 3, 4, 5, 6].map((n) => c(n, 'clover', n))).combo).toBe('picnicRun');
  });

  it('scores (chips + numbers) × mult, and pals change it as they say', () => {
    const pair = [c(1, 'acorn', 4), c(2, 'acorn', 4)];
    expect(scorePlate(pair, []).total).toBe((10 + 8) * 2);
    expect(scorePlate(pair, ['hamster']).total).toBe((10 + 8) * (2 + 6));
    expect(scorePlate(pair, ['capybara']).total).toBe((10 + 8 + 40) * 2);
    expect(scorePlate(pair, ['quokka']).total).toBe(Math.round((10 + 8) * 3));
    expect(scorePlate(pair, ['redpanda']).total).toBe((10 + 8) * 5);
  });

  it('plays out a seeded game the same way every time', () => {
    const play = (): number => {
      const g = newGame(1234);
      for (let i = 0; i < PICNIC.plates; i++) {
        if (i === 1) swap(g, [g.hand[0]!.id]);
        serve(g, g.hand.slice(0, 5).map((x) => x.id), ['bunny', 'hamster', 'otter', 'quokka']);
        if (g.offer) choosePal(g, g.offer[0]!);
      }
      expect(g.over).toBe(true);
      return g.score;
    };
    expect(play()).toBe(play());
  });

  it('tickets come from runs, are capped, and pay out a modest share of a run', () => {
    const p = defaultProfile(0);
    expect(p.picnic.tickets).toBe(1);
    for (let i = 0; i < 5; i++) {
      const run = Run.create(buildSetup(p, { levelId: 'l1', star: 0, seed: i + 1 }));
      run.s.over = true;
      finishRun(p, run.s);
    }
    expect(p.picnic.tickets).toBe(PICNIC.ticketsMax);
    const g = startPicnic(p)!;
    expect(p.picnic.tickets).toBe(PICNIC.ticketsMax - 1);
    for (let i = 0; i < PICNIC.plates; i++) {
      serve(g, g.hand.slice(0, 5).map((x) => x.id), palPool(p));
      if (g.offer) choosePal(g, null);
    }
    const before = p.acorns;
    const r = finishPicnic(p, 1000, () => 0)!;
    expect(p.acorns - before).toBe(r.acorns);
    const run30 = acornsForWaves(frontier(p), 1, 30, 999, metaStat(p, 'acorns').x);
    expect(r.acorns).toBeLessThanOrEqual(run30);
    expect(p.picnic.game).toBeNull();
    // even a huge score is worth one 30-wave run at most
    expect(picnicReward(p, 1e9, 1).acorns).toBeLessThanOrEqual(run30);
  });
});
