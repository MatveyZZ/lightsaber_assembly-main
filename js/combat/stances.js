'use strict';
/* Этап 5: боевые стойки. Три переключаются стойки — заметные различия по
   урону, защите, скорости и расходу энергии. Свободное управление клинком
   остаётся основой боя; стойка только модифицирует числа. */
(function () {
  const SW = window.SW;

  const LIST = [
    {
      id: 'strike', name: 'Атака', key: 'Q',
      desc: 'Максимальный урон, но защита снижена.',
      damageMult: 1.25, defenseMult: 1.1, blockBonus: 0, dodgeBonus: 0, regenBonus: 0,
      color: '#ff5b6e'
    },
    {
      id: 'guard', name: 'Защита', key: 'W',
      desc: 'Меньше урона, лучше блок и парирование.',
      damageMult: 0.85, defenseMult: 0.8, blockBonus: 0.15, dodgeBonus: 0, regenBonus: 0.2,
      color: '#5fe8ff'
    },
    {
      id: 'flow', name: 'Поток', key: 'E',
      desc: 'Быстрые клинки, больше энергии, средний урон.',
      damageMult: 1.0, defenseMult: 0.95, blockBonus: 0.05, dodgeBonus: 0.04, regenBonus: 0.5,
      color: '#8fd8ff'
    }
  ];

  const byId = {};
  LIST.forEach(function (s) { byId[s.id] = s; });

  const stances = SW.combatStances = {
    list: LIST,
    get: function (id) { return byId[id] || byId.strike; },
    defaultId: 'strike'
  };
})();