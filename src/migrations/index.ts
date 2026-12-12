import * as migration_20261212_130537_inicial from './20261212_130537_inicial';

export const migrations = [
  {
    up: migration_20261212_130537_inicial.up,
    down: migration_20261212_130537_inicial.down,
    name: '20261212_130537_inicial'
  },
];
