// Uji ekonomi dasar (Tahap 4) — logika murni shared/economy.js.
//   node phase1/shared/test-economy.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const E = require('./economy.js');

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, extra); }
};
const fresh = (over = {}) => E.stateOf({ gold: 200, bag: {}, equip: {}, hp: 620, ...over }, 620);

// Katalog waras: harga jual selalu di bawah harga beli (anti mesin uang).
check('katalog: sell < buy semua item', E.ITEMS.every((i) => i.sell < i.buy && i.buy > 0));
check('katalog: ada ramuan/material/perlengkapan ATK+DEF',
  E.ITEMS.some((i) => i.kind === 'consumable') &&
  E.ITEMS.some((i) => i.kind === 'material') &&
  E.ITEMS.some((i) => i.slot === 'weapon' && i.atk > 0) &&
  E.ITEMS.some((i) => i.slot === 'armor' && i.def > 0));

// Beli sah + penolakan tidak mengubah state.
let s = fresh();
let r = E.buyFromNpc(s, 'ramuan-kecil', 2);
check('beli 2 ramuan: emas 200->140, tas 2', r.ok && s.gold === 140 && s.bag['ramuan-kecil'] === 2);
const snap = JSON.stringify(s);
r = E.buyFromNpc(s, 'pedang-besi', 1);
check('beli tanpa emas cukup ditolak, state utuh', !r.ok && r.error === 'not-enough-gold' && JSON.stringify(s) === snap);
r = E.buyFromNpc(s, 'ramuan-kecil', -3);
check('qty negatif ditolak', !r.ok && JSON.stringify(s) === snap);
r = E.buyFromNpc(s, 'item-ngawur', 1);
check('item tak dikenal ditolak', !r.ok && JSON.stringify(s) === snap);
r = E.buyFromNpc(s, 'ramuan-kecil', 1.5);
check('qty pecahan ditolak', !r.ok && JSON.stringify(s) === snap);

// Jual sah + jual melebihi isi tas ditolak.
r = E.sellToNpc(s, 'ramuan-kecil', 1);
check('jual 1 ramuan: +12 emas, tas 1', r.ok && s.gold === 152 && s.bag['ramuan-kecil'] === 1);
r = E.sellToNpc(s, 'ramuan-kecil', 5);
check('jual melebihi tas ditolak, emas tidak berubah', !r.ok && s.gold === 152 && s.bag['ramuan-kecil'] === 1);

// Ramuan: pulih, tidak terbuang saat HP penuh, material tidak bisa dipakai.
s = fresh({ hp: 500, bag: { 'ramuan-kecil': 1, 'kulit-serigala': 1 } });
r = E.useItem(s, 'ramuan-kecil');
check('ramuan kecil: HP 500->620 (dibatasi maks), tas kosong',
  r.ok && r.healed === 120 && s.hp === 620 && !s.bag['ramuan-kecil']);
s = fresh({ hp: 620, bag: { 'ramuan-kecil': 1 } });
r = E.useItem(s, 'ramuan-kecil');
check('HP penuh: ramuan tidak terbuang', !r.ok && r.error === 'full-hp' && s.bag['ramuan-kecil'] === 1);
r = E.useItem(s, 'kulit-serigala');
check('material tidak bisa dipakai', !r.ok && r.error === 'not-consumable');

// Equip: bonus stat, tukar perlengkapan lama kembali ke tas, unequip.
s = fresh({ gold: 0, bag: { 'pedang-kayu': 1, 'pedang-besi': 1, 'rompi-kulit': 1 } });
r = E.equipItem(s, 'pedang-kayu');
check('equip pedang kayu: ATK +8', r.ok && E.equipBonus(s.equip).atk === 8 && !s.bag['pedang-kayu']);
r = E.equipItem(s, 'pedang-besi');
check('equip pedang besi menukar: ATK +18, kayu kembali ke tas',
  r.ok && E.equipBonus(s.equip).atk === 18 && s.bag['pedang-kayu'] === 1);
E.equipItem(s, 'rompi-kulit');
check('equip rompi: DEF +6', E.equipBonus(s.equip).def === 6);
r = E.unequipItem(s, 'weapon');
check('unequip senjata kembali ke tas, ATK 0',
  r.ok && s.bag['pedang-besi'] === 1 && E.equipBonus(s.equip).atk === 0);
r = E.equipItem(s, 'ramuan-kecil');
check('ramuan tidak bisa di-equip', !r.ok && r.error === 'not-equipment');
r = E.equipItem(s, 'zirah-besi');
check('equip item yang tidak dimiliki ditolak', !r.ok && r.error === 'not-enough-item');

// Sanitasi: data rusak/curang dibetulkan, tidak dipercaya mentah.
s = E.stateOf({ gold: -50, bag: { 'ramuan-kecil': -2, ngawur: 9, 'bijih-besi': 3 },
  equip: { weapon: 'rompi-kulit', armor: 'zirah-besi' }, hp: 99999 }, 620);
check('sanitasi: emas negatif->0, item ngawur dibuang, equip slot salah dibuang, HP dibatasi',
  s.gold === 0 && !s.bag['ramuan-kecil'] && !s.bag.ngawur && s.bag['bijih-besi'] === 3 &&
  s.equip.weapon === null && s.equip.armor === 'zirah-besi' && s.hp === 620);

// Drop: tabel per tier dengan RNG deterministik.
const always = () => 0, never = () => 0.999;
let d = E.rollDrops('normal', 5, always);
check('drop normal RNG selalu kena: kulit+ramuan+bijih',
  d.length === 3 && d.every((x) => x.qty === 1));
d = E.rollDrops('normal', 5, never);
check('drop normal RNG tidak kena: kosong', d.length === 0);
d = E.rollDrops('miniboss', 7, never);
check('drop miniboss: bijih x2 terjamin', d.length === 1 && d[0].id === 'bijih-besi' && d[0].qty === 2);
d = E.rollDrops('boss', 9, never);
check('drop boss: kristal+ramuan besar+bijih terjamin', d.length === 3);
s = fresh({ gold: 0 });
E.grantDrops(s, [{ id: 'kulit-serigala', qty: 2 }, { id: 'ngawur', qty: 5 }]);
check('grantDrops masuk tas, item ngawur diabaikan',
  s.bag['kulit-serigala'] === 2 && !s.bag.ngawur);

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
