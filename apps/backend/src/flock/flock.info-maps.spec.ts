import {
  FLOCK_CONFIG,
  FLOCK_MAPS,
  availableMaps,
  clientGameConfig,
} from './flock.config';

describe('maps for the info screen', () => {
  it('lists every FLOCK_MAPS entry and agrees with the selection rules', () => {
    const cfg = clientGameConfig() as unknown as {
      maps: Record<string, boolean>;
      regularMaps: string[];
      events: { wind: boolean; rain: boolean; windMaps: string[] };
    };
    expect(Object.keys(cfg.maps).sort()).toEqual(
      FLOCK_MAPS.map((m) => m.name).sort(),
    );
    for (const m of FLOCK_MAPS) {
      if (!m.team && m.weight === 0) expect(cfg.maps[m.name]).toBe(false);
      if (!m.team && m.weight > 0) expect(cfg.maps[m.name]).toBe(true);
    }
    expect(cfg.regularMaps).toEqual(availableMaps().regular);
  });

  it('team maps are available only through an enabled mode', () => {
    const { team } = availableMaps();
    for (const name of team) {
      const m = FLOCK_MAPS.find((x) => x.name === name)!;
      expect(
        (FLOCK_CONFIG.teamMode.enabled &&
          FLOCK_CONFIG.teamMode.mapIds.includes(m.id)) ||
          (FLOCK_CONFIG.snowFight.enabled &&
            FLOCK_CONFIG.snowFight.mapId === m.id),
      ).toBe(true);
    }
  });

  it('wind and rain are reported only on maps that exist now', () => {
    const cfg = clientGameConfig() as unknown as {
      maps: Record<string, boolean>;
      events: {
        windMaps: string[];
        rainMaps: string[];
        wind: boolean;
        rain: boolean;
      };
    };
    for (const n of [...cfg.events.windMaps, ...cfg.events.rainMaps])
      expect(cfg.maps[n]).toBe(true);
    expect(cfg.events.wind).toBe(cfg.events.windMaps.length > 0);
    expect(cfg.events.rain).toBe(cfg.events.rainMaps.length > 0);
  });
});
