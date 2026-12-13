import { describe, expect, it } from 'vitest';
import { powerForLink, type StatusInfo } from '../src/types/ajazz';

const status = (power: number): StatusInfo => ({
  battery: 97,
  power,
  powerName:
    power === 0
      ? 'No keyboard behind this link'
      : power === 1
        ? 'Charging'
        : power === 2
          ? 'On battery'
          : 'Fully charged',
  onCharger: power === 1 || power === 3,
  online: power !== 0,
});

describe('link-aware power state', () => {
  it('keeps the wired charging flag', () => {
    expect(powerForLink(status(1), 'wired')).toEqual({
      onCharger: true,
      powerName: 'Charging',
    });
    expect(powerForLink(status(3), 'wired')).toEqual({
      onCharger: true,
      powerName: 'Fully charged',
    });
  });

  it('never claims charging on the 2.4 GHz receiver', () => {
    expect(powerForLink(status(1), 'wireless')).toEqual({
      onCharger: false,
      powerName: 'On battery',
    });
    expect(powerForLink(status(2), 'wireless')).toEqual({
      onCharger: false,
      powerName: 'On battery',
    });
    expect(powerForLink(status(3), 'wireless')).toEqual({
      onCharger: false,
      powerName: 'Fully charged',
    });
  });

  it('preserves the no-data state', () => {
    expect(powerForLink(status(0), 'wireless')).toMatchObject({
      onCharger: false,
      powerName: 'No keyboard behind this link',
    });
  });
});
