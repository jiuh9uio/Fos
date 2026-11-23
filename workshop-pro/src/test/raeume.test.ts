import { beforeEach, describe, expect, it } from 'vitest';
import { listTotal } from '../calc/shopping';
import { addRoom, addRoomRange, addRoomTask, openTasks, roomStore, toggleRoomTask } from '../store/rooms';
import { putOnShoppingList, setShopItemPrice, setShopListRoom, shoppingStore } from '../store/shopping';

beforeEach(() => {
  roomStore.set([]);
  shoppingStore.set([]);
});

describe('Räume', () => {
  it('Nummernfolge anlegen, vorhandene überspringen', () => {
    addRoom('Zimmer 103', '1. OG');
    expect(addRoomRange('Zimmer', 101, 105, '1. OG')).toEqual({ added: 4, skipped: 1 });
    expect(roomStore.get().map((r) => r.name).sort()).toEqual(['Zimmer 101', 'Zimmer 102', 'Zimmer 103', 'Zimmer 104', 'Zimmer 105']);
    expect(() => addRoomRange('Zimmer', 5, 1)).toThrow();
    expect(() => addRoomRange('Zimmer', 1, 500)).toThrow();
    expect(() => addRoom('Zimmer 101')).toThrow(/gibt es schon/);
    expect(() => addRoom('  ')).toThrow();
  });

  it('Mangel setzt den Zustand, Erledigen setzt ihn zurück', () => {
    const r = addRoom('Zimmer 1');
    addRoomTask(r.id, 'Silikonfuge erneuern');
    addRoomTask(r.id, 'Thermostat tauschen');
    let cur = roomStore.get()[0];
    expect(cur.status).toBe('mangel');
    expect(openTasks(cur)).toHaveLength(2);
    toggleRoomTask(r.id, cur.tasks[0].id);
    expect(roomStore.get()[0].status).toBe('mangel');
    toggleRoomTask(r.id, cur.tasks[1].id);
    cur = roomStore.get()[0];
    expect(cur.status).toBe('ok');
    expect(cur.tasks.every((t) => t.done && t.doneAt)).toBe(true);
    toggleRoomTask(r.id, cur.tasks[0].id);
    expect(roomStore.get()[0].status).toBe('mangel');
  });

  it('„In Arbeit“ und „Gesperrt“ bleiben beim Abhaken stehen', () => {
    const r = addRoom('Zimmer 2');
    addRoomTask(r.id, 'Boden verlegen');
    roomStore.set((all) => all.map((x) => ({ ...x, status: 'arbeit' as const })));
    toggleRoomTask(r.id, roomStore.get()[0].tasks[0].id);
    expect(roomStore.get()[0].status).toBe('arbeit');
  });
});

describe('Einkaufszettel: Preise und Raumzuordnung', () => {
  const items = [{ key: 'a', group: 'Platten', name: 'Gipsplatte', qty: 9, unit: 'Stück', detail: '' }, { key: 'b', group: 'Profile', name: 'CW-Profil', qty: 8, unit: 'Stück', detail: '' }];
  it('Summe nur aus bepreisten Positionen', () => {
    expect(listTotal(items)).toEqual({ total: 0, missing: 2 });
    expect(listTotal([{ ...items[0], price: 4.5 }, items[1]])).toEqual({ total: 40.5, missing: 1 });
  });
  it('Preise und Raum bleiben erhalten, wenn dieselbe Liste neu abgelegt wird', () => {
    const room = addRoom('Zimmer 7');
    const l = putOnShoppingList('Trockenbau: Wand 1', 'Trockenbau', items);
    setShopItemPrice(l.id, 'a', 4.5);
    setShopListRoom(l.id, room.id);
    putOnShoppingList('Trockenbau: Wand 1', 'Trockenbau', [{ ...items[0], qty: 12 }, items[1]]);
    const now = shoppingStore.get();
    expect(now).toHaveLength(1);
    expect(now[0].roomId).toBe(room.id);
    expect(now[0].items[0]).toMatchObject({ qty: 12, price: 4.5 });
    expect(listTotal(now[0].items).total).toBe(54);
  });
});
