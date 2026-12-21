import { KingdomRoom } from './kingdom.room';
import { KingdomWeather, Weather, type WeatherRow } from './kingdom.weather';

describe('kingdom weather', () => {
  it('gives clear stretches most of the time and separates storms and rain', () => {
    const weather = new KingdomWeather(4272);
    const changes: WeatherRow[] = [weather.view(0)];
    const flashes: number[] = [];
    for (let t = 100; t < 7_200_000; t += 100) {
      const update = weather.step(t);
      if (update?.kind === 'change') changes.push(update.row);
      if (update?.kind === 'lightning') {
        expect(weather.view(update.at)[0]).toBe(Weather.Storm);
        expect(update.variant).toBeGreaterThanOrEqual(0);
        expect(update.variant).toBeLessThan(3);
        flashes.push(update.at);
      }
    }
    const clear = changes.filter(w => w[0] === Weather.Clear).reduce((n, w) => n + w[3] - w[2], 0);
    expect(clear).toBeGreaterThan(7_200_000 / 2);
    expect(new Set(changes.map(w => w[0])).size).toBe(4);
    expect(flashes.length).toBeGreaterThan(2);
    for (const row of changes) {
      const [kind, from, start, end] = row;
      if (kind === Weather.Cloudy) {
        expect(end - start).toBeGreaterThanOrEqual(30_000);
        expect(end - start).toBeLessThanOrEqual(90_000);
      }
      if (kind === Weather.Rain || kind === Weather.Storm) expect(from).toBe(Weather.Cloudy);
    }
  });

  it('freezes with no players and shares the same weather across welcome and restart', () => {
    const room = new KingdomRoom(439, () => 0.5, 'coop');
    room.addPlayer('a', 'A', 0);
    room.addPlayer('b', 'B', 1);
    room.setOnline('a', true);
    room.setOnline('b', true);
    const row = room.welcome('a').weather;
    expect(room.welcome('b').weather).toEqual(row);
    for (let t = room.clock(); t <= row[3]; t += 100) room.step(100);
    expect(room.welcome('b').weather[0]).toBe(Weather.Cloudy);
    room.setOnline('a', false);
    room.setOnline('b', false);
    const saved = room.serialize();
    room.step(100_000);
    expect(room.serialize().weather).toEqual(saved.weather);
    const restored = KingdomRoom.restore(saved);
    restored.setOnline('a', true);
    restored.setOnline('b', true);
    expect(restored.welcome('a').weather).toEqual(room.welcome('a').weather);
    expect(restored.welcome('a').weather).toEqual(restored.welcome('b').weather);
    expect(restored.clock()).toBe(room.clock());
  });
});
