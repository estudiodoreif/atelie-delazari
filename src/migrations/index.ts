import * as migration_20261212_130537_inicial from './20261212_130537_inicial';
import * as migration_20261212_135133_guia from './20261212_135133_guia';
import * as migration_20261212_150000_dinheiro from './20261212_150000_dinheiro';
import * as migration_20261212_150100_dinheiro_investimentos from './20261212_150100_dinheiro_investimentos';
import * as migration_20261212_160000_atelie_nas_financas from './20261212_160000_atelie_nas_financas';
import * as migration_20261212_185706_notas from './20261212_185706_notas';
import * as migration_20261212_190329_pagina_de_links from './20261212_190329_pagina_de_links';
import * as migration_20261212_190831_imagens_do_site from './20261212_190831_imagens_do_site';
import * as migration_20261212_230000_importar_trello from './20261212_230000_importar_trello';

export const migrations = [
  {
    up: migration_20261212_130537_inicial.up,
    down: migration_20261212_130537_inicial.down,
    name: '20261212_130537_inicial',
  },
  {
    up: migration_20261212_135133_guia.up,
    down: migration_20261212_135133_guia.down,
    name: '20261212_135133_guia',
  },
  {
    up: migration_20261212_150000_dinheiro.up,
    down: migration_20261212_150000_dinheiro.down,
    name: '20261212_150000_dinheiro',
  },
  {
    up: migration_20261212_150100_dinheiro_investimentos.up,
    down: migration_20261212_150100_dinheiro_investimentos.down,
    name: '20261212_150100_dinheiro_investimentos',
  },
  {
    up: migration_20261212_160000_atelie_nas_financas.up,
    down: migration_20261212_160000_atelie_nas_financas.down,
    name: '20261212_160000_atelie_nas_financas',
  },
  {
    up: migration_20261212_185706_notas.up,
    down: migration_20261212_185706_notas.down,
    name: '20261212_185706_notas',
  },
  {
    up: migration_20261212_190329_pagina_de_links.up,
    down: migration_20261212_190329_pagina_de_links.down,
    name: '20261212_190329_pagina_de_links',
  },
  {
    up: migration_20261212_190831_imagens_do_site.up,
    down: migration_20261212_190831_imagens_do_site.down,
    name: '20261212_190831_imagens_do_site',
  },
  {
    up: migration_20261212_230000_importar_trello.up,
    down: migration_20261212_230000_importar_trello.down,
    name: '20261212_230000_importar_trello',
  },
];
