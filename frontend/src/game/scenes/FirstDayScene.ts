import Phaser from 'phaser';

type Place = 'apartment' | 'stop' | 'bus' | 'campus' | 'hall' | 'classroom';
type Choice = { label: string; run: () => void; tone?: 'gold' | 'plain' };
type Thing = { x: number; y: number; w: number; h: number; label: string; action: () => void };

const C = {
  ink: 0x20283b, deep: 0x171d2d, line: 0x3b4660, cream: 0xf3e9c9, paper: 0xfff4d8,
  muted: 0x9ca9bb, blue: 0x7183a6, blue2: 0x536785, teal: 0x4d9d8e, teal2: 0x35796f,
  coral: 0xe87568, orange: 0xf2a556, wood: 0xb98050, darkWood: 0x704d42, sky: 0x9bb7c8,
  green: 0x7d9d70, white: 0xffffff, black: 0x111827, yellow: 0xf1c96b,
};

export function createFirstDayScene() {
  return class FirstDayScene extends Phaser.Scene {
    private place: Place = 'apartment';
    private player!: Phaser.GameObjects.Container;
    private playerX = 180;
    private playerY = 388;
    private facing = 1;
    private moving = false;
    private frame = 0;
    private money = 0;
    private minutes = 30;
    private timeLeft = 30 * 60;
    private inventory = new Set<string>();
    private flags = new Set<string>();
    private things: Thing[] = [];
    private message = 'Будильник прозвенел слишком поздно. До пары — полчаса.';
    private speaker = 'СТУДЕНТ';
    private objective = 'Соберись и доберись до остановки';
    private choices: Choice[] = [];
    private panelOpen = false;
    private ended = false;
    private walkSpeed = 190;
    private dayScore = 0;
    private background!: Phaser.GameObjects.Graphics;
    private world!: Phaser.GameObjects.Container;
    private prompt!: Phaser.GameObjects.Text;
    private hud!: Phaser.GameObjects.Text;
    private moneyText!: Phaser.GameObjects.Text;
    private inventoryText!: Phaser.GameObjects.Text;
    private dialogue!: Phaser.GameObjects.Text;
    private speakerLabel!: Phaser.GameObjects.Text;
    private title!: Phaser.GameObjects.Text;
    private buttonLayer!: Phaser.GameObjects.Container;
    private targetHint!: Phaser.GameObjects.Text;

    constructor() { super('first-day'); }

    preload() {
      const scenes = ['apartment', 'stop', 'bus', 'campus', 'hallway', 'classroom'];
      scenes.forEach((name) => this.load.image(`scene-${name}`, `/assets/scenes/${name}.webp`));
    }

    create() {
      this.cameras.main.setBackgroundColor(C.deep);
      this.background = this.add.graphics();
      this.world = this.add.container(0, 0);
      this.drawChrome();
      this.drawPlace();
      this.createPlayer();
      this.refreshHud();
      this.showIntro();
      this.input.keyboard?.on('keydown', (event: KeyboardEvent) => this.onKey(event));
      this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.onPointer(pointer.x, pointer.y));
      this.time.addEvent({ delay: 1000, loop: true, callback: () => this.tick() });
    }

    private drawChrome() {
      const g = this.add.graphics();
      g.fillStyle(C.deep).fillRect(0, 0, 960, 540);
      g.lineStyle(2, 0x414d66, 1).strokeRect(10, 10, 940, 520);
      g.lineStyle(1, 0x313a50, 1).strokeRect(15, 15, 930, 510);
      // Top status cards
      const card = (x: number, title: string) => {
        g.fillStyle(0x101624, 0.9).fillRect(x + 5, 28, 116, 62);
        g.fillStyle(C.cream).fillRect(x, 23, 116, 62);
        g.lineStyle(2, C.ink, 1).strokeRect(x, 23, 116, 62);
        this.add.text(x + 12, 31, title, { fontFamily: 'monospace', fontSize: '10px', color: '#596177', letterSpacing: 1 });
      };
      card(26, 'ДО ПАРЫ'); card(150, 'НА ПРОЕЗД'); card(274, 'МАРШРУТ');
      this.hud = this.add.text(38, 48, '', { fontFamily: 'monospace', fontSize: '19px', color: '#20283b', fontStyle: 'bold' });
      this.title = this.add.text(166, 48, '', { fontFamily: 'monospace', fontSize: '18px', color: '#20283b', fontStyle: 'bold' });
      this.add.text(288, 48, '12', { fontFamily: 'monospace', fontSize: '19px', color: '#20283b', fontStyle: 'bold' });
      // Objective ticker
      g.fillStyle(0x111827, .85).fillRect(566, 104, 354, 52);
      g.fillStyle(C.cream).fillRect(560, 98, 354, 52);
      g.lineStyle(2, C.ink, 1).strokeRect(560, 98, 354, 52);
      this.add.text(575, 115, '◆', { fontFamily: 'monospace', fontSize: '12px', color: '#e87568' });
      this.add.text(596, 111, 'ЗАДАЧА', { fontFamily: 'monospace', fontSize: '8px', color: '#8a8064', letterSpacing: 1 });
      this.prompt = this.add.text(596, 126, '', { fontFamily: 'monospace', fontSize: '12px', color: '#20283b', fontStyle: 'bold', wordWrap: { width: 300 } });
      // Dialogue console
      g.fillStyle(0x0d1320, .9).fillRect(30, 421, 900, 98);
      g.fillStyle(C.deep).fillRect(25, 416, 900, 98);
      g.lineStyle(2, C.cream, 1).strokeRect(25, 416, 900, 98);
      g.lineStyle(1, 0x3b4660, 1).strokeRect(31, 422, 888, 86);
      this.add.text(43, 431, 'ДЕНЬГИ', { fontFamily: 'monospace', fontSize: '9px', color: '#9da7b7' });
      this.moneyText = this.add.text(91, 431, '', { fontFamily: 'monospace', fontSize: '9px', color: '#f2a556', fontStyle: 'bold' });
      this.add.text(155, 431, 'ИНВЕНТАРЬ', { fontFamily: 'monospace', fontSize: '9px', color: '#9da7b7' });
      this.inventoryText = this.add.text(222, 431, '', { fontFamily: 'monospace', fontSize: '9px', color: '#f2a556', fontStyle: 'bold' });
      this.speakerLabel = this.add.text(44, 447, 'СТУДЕНТ', { fontFamily: 'monospace', fontSize: '8px', color: '#4d9d8e', letterSpacing: 1 });
      this.dialogue = this.add.text(44, 461, '', { fontFamily: 'monospace', fontSize: '12px', color: '#20283b', wordWrap: { width: 850 }, lineSpacing: 2 });
      this.buttonLayer = this.add.container(0, 0);
      this.targetHint = this.add.text(42, 384, 'A / D — идти     E — действие     Q — осмотреть     Esc — пауза', {
        fontFamily: 'monospace', fontSize: '9px', color: '#e4dfd0', backgroundColor: '#20283b', padding: { x: 7, y: 5 },
      });
      this.refreshHud();
    }

    private refreshHud() {
      if (this.hud) this.hud.setText(`${String(Math.floor(this.timeLeft / 60)).padStart(2, '0')}:${String(this.timeLeft % 60).padStart(2, '0')}`);
      if (this.title) this.title.setText(`${this.money} ₽`);
      if (this.prompt) this.prompt.setText(this.objective);
      if (this.dialogue) this.dialogue.setText(this.message);
      if (this.speakerLabel) this.speakerLabel.setText(this.speaker);
      if (this.moneyText) this.moneyText.setText(`${this.money} ₽`);
      if (this.inventoryText) this.inventoryText.setText(this.inventory.size ? [...this.inventory].join(', ') : 'пусто');
    }

    private setMessage(text: string, speaker = 'СТУДЕНТ') {
      this.message = text; this.speaker = speaker;
      this.refreshHud();
    }

    private tick() {
      if (this.ended || this.place === 'classroom' || this.panelOpen) return;
      this.timeLeft = Math.max(0, this.timeLeft - 1);
      this.refreshHud();
      if (this.timeLeft === 0) this.finish(false);
    }

    private showIntro() {
      this.setMessage('Кровать, окно, утренний свет — и часы, которые уже показывают 8:30. Нужно найти рюкзак и выбежать из квартиры.');
    }

    private drawPlace() {
      this.world.removeAll(true);
      this.things = [];
      this.background.clear();
      const artKey = this.place === 'hall' ? 'scene-hallway' : `scene-${this.place}`;
      this.world.add(this.add.image(0, 0, artKey).setOrigin(0).setDisplaySize(960, 540));
      switch (this.place) {
        case 'apartment': this.drawApartment(); break;
        case 'stop': this.drawStop(); break;
        case 'bus': this.drawBus(); break;
        case 'campus': this.drawCampus(); break;
        case 'hall': this.drawHall(); break;
        case 'classroom': this.drawClassroom(); break;
      }
      this.playerX = this.place === 'apartment' ? 180 : this.place === 'stop' ? 290 : 160;
      this.playerY = this.floorY();
      this.refreshHud();
    }

    private floorY() { return this.place === 'apartment' ? 388 : this.place === 'stop' ? 388 : this.place === 'bus' ? 388 : 388; }
    private rect(x: number, y: number, w: number, h: number, color: number, stroke?: number) {
      const r = this.add.rectangle(x, y, w, h, color).setOrigin(0);
      if (stroke) r.setStrokeStyle(2, stroke);
      this.world.add(r); return r;
    }
    private line(x1: number, y1: number, x2: number, y2: number, color: number, width = 2) {
      const l = this.add.graphics(); l.lineStyle(width, color, 1).lineBetween(x1, y1, x2, y2); this.world.add(l); return l;
    }
    private text(x: number, y: number, value: string, color = '#20283b', size = 10) {
      const t = this.add.text(x, y, value, { fontFamily: 'monospace', fontSize: `${size}px`, color, fontStyle: 'bold', letterSpacing: 1 }); this.world.add(t); return t;
    }
    private addThing(x: number, y: number, w: number, h: number, label: string, action: () => void) {
      this.things.push({ x, y, w, h, label, action });
    }
    private drawApartment() {
      this.addThing(278, 270, 130, 118, 'Заглянуть за диван', () => this.inspectBed());
      this.addThing(520, 244, 240, 150, 'Осмотреть стол', () => this.inspectDesk());
      this.addThing(765, 270, 90, 120, 'Забрать рюкзак', () => this.takeBag());
      this.addThing(835, 90, 120, 300, 'Выйти из квартиры', () => this.leaveApartment());
    }

    private inspectBed() { this.setMessage(this.inventory.has('ключи') ? 'Ты уже проверил кровать: ключи от квартиры лежат в кармане куртки.' : 'Под подушкой холодно. На тумбочке лежат ключи, рядом вибрирует телефон с напоминанием о паре.'); this.setChoices([{label:'Забрать ключи',tone:'gold',run:()=>{this.inventory.add('ключи');this.setMessage('Ключи звякнули в кармане. Ты готов закрыть квартиру.');this.clearChoices();}}]); }
    private inspectDesk() { this.setMessage('На столе конспект по программированию, студенческий и недопитый чай. Если опоздать, конспект может выручить.'); this.setChoices([{label:'Взять конспект',tone:'gold',run:()=>{this.inventory.add('конспект');this.dayScore+=1;this.setMessage('Конспект убран в рюкзак. Хорошо, что вчера ты всё-таки записывал лекцию.');this.clearChoices();}},{label:'Оставить всё',run:()=>{this.setMessage('Потом разберёшься. Сейчас важнее не потерять время.');this.clearChoices();}}]); }
    private takeBag() { if (this.inventory.has('рюкзак')) return this.setMessage('Рюкзак уже с тобой.'); this.inventory.add('рюкзак'); this.setMessage('Рюкзак на плече. Внутри — зарядка, тетрадь и почти пустой кошелёк.'); this.objective='Выходи из дома'; this.refreshHud(); }
    private leaveApartment() { if (!this.inventory.has('рюкзак')) return this.setMessage('Без рюкзака на паре будет нечего записывать. Забери его у стола.'); if (!this.inventory.has('ключи')) return this.setMessage('Дверь захлопнется, а ключи останутся дома. Проверь тумбочку у кровати.'); this.transition('stop','Ключ поворачивается в замке. На лестнице пахнет мокрым асфальтом — видимо, снова дождь.'); this.objective='Доберись до автобуса № 12'; }
    private drawStop() {
      this.drawPerson(624, 386, 0xe87568, 0xffdfaa, false);
      this.text(581, 326, 'МАКСИМ', '#f3e9c9', 8);
      this.addThing(188, 104, 126, 202, 'Осмотреть расписание', () => this.inspectSchedule());
      this.addThing(567, 250, 128, 150, 'Поговорить с Максимом', () => this.talkPassenger());
      this.addThing(690, 228, 250, 170, 'Сесть в автобус', () => this.chooseTransport());
      this.addThing(0, 190, 150, 210, 'Идти пешком', () => this.walkToCampus());
    }

    private inspectSchedule() { this.setMessage('Маршрут № 12 подойдёт. До кампуса — около 14 минут, проезд стоит 30 ₽. В приложении банка осталось 0 ₽.'); this.dayScore+=1; }
    private talkPassenger() { this.setMessage('Максим закрывает зонт и кивает на терминал: «Автобус скоро. Я могу одолжить на проезд, если вернёшь после пары».','МАКСИМ'); this.setChoices([{label:'Попросить 30 ₽',tone:'gold',run:()=>{this.money+=30;this.flags.add('borrowed');this.setMessage('Максим переводит 30 ₽. «Удачи. И скажи преподавателю, что автобус опять ползёт», — улыбается он.','МАКСИМ');this.clearChoices();}},{label:'Поблагодарить и отказаться',run:()=>{this.setMessage('«Понял. Удачи добраться», — говорит Максим и прячет телефон.','МАКСИМ');this.clearChoices();}}]); }
    private chooseTransport() { if (this.inventory.has('ticket')) return this.startBus(); this.setMessage('Автобус № 12 уже виден за поворотом. Билет можно купить, попросить денег у Максима или рискнуть пешим маршрутом.'); const opts: Choice[]=[]; if(this.money>=30) opts.push({label:'Купить билет за 30 ₽',tone:'gold',run:()=>{this.money-=30;this.inventory.add('ticket');this.startBus();}}); opts.push({label:'Ехать зайцем',run:()=>{this.flags.add('fareless');this.startBus();}}); opts.push({label:'Пойти пешком',run:()=>this.walkToCampus()}); this.setChoices(opts); }
    private walkToCampus() { this.timeLeft=Math.max(0,this.timeLeft-8*60); this.refreshHud(); if(this.timeLeft===0) return this.finish(false); this.dayScore+=1; this.transition('campus','Ты срезаешь через дворы и промокаешь до нитки. Зато автобусный затор остался позади.'); this.objective='Войди в корпус и найди аудиторию 204'; }
    private startBus() { this.transition('bus','Двери автобуса шипят и закрываются. Салон полон сонных пассажиров, водитель осторожно трогается с места.'); this.objective='Попроси водителя ускориться или дождись кампуса'; }
    private drawBus() {
      this.drawPerson(342, 390, 0xe87568, 0xffdfaa, false);
      this.drawPerson(486, 390, 0x7183a6, 0xe6d7b8, false);
      this.drawPerson(862, 386, 0xf2a556, 0xf1dfbc, false);
      this.text(817, 311, 'ВОДИТЕЛЬ', '#f3e9c9', 8);
      this.addThing(795, 175, 155, 210, 'Поговорить с водителем', () => this.driverTalk());
      this.addThing(682, 256, 90, 118, 'Проверить билет', () => this.checkFare());
      this.addThing(274, 278, 360, 122, 'Посмотреть в окно', () => {
        this.setMessage('Капли скользят по стеклу. Между остановками тянется очередь машин, но кампус уже близко.');
        this.timeLeft = Math.max(0, this.timeLeft - 1);
      });
    }

    private checkFare() { if(this.flags.has('fareless')){this.setMessage('Контролёр заметил тебя. Придётся заплатить 30 ₽ или объяснить ситуацию.','КОНТРОЛЁР');this.setChoices([{label:'Оплатить 30 ₽',tone:'gold',run:()=>{if(this.money<30){this.setMessage('Денег не хватает. Контролёр выписывает штраф — ещё 5 минут потеряны.','КОНТРОЛЁР');this.timeLeft=Math.max(0,this.timeLeft-300);}else{this.money-=30;this.flags.delete('fareless');this.setMessage('Ты оплачиваешь проезд и спокойно садишься.','КОНТРОЛЁР');}this.clearChoices();}},{label:'Попросить прощения',run:()=>{this.timeLeft=Math.max(0,this.timeLeft-5*60);this.flags.delete('fareless');this.setMessage('Контролёр всё-таки заставляет купить билет. Ты теряешь пять минут.','КОНТРОЛЁР');this.clearChoices();}}]);}else this.setMessage(this.inventory.has('ticket')?'Билет пробит. На экране валидатора зелёная галочка.':'Контролёр пока не проверял проезд.'); }
    private driverTalk() { this.setMessage('Водитель устало кивает: «Впереди пробка. Быстрее не получится, но у корпуса остановлю». На панели мигает ошибка двери.','ВОДИТЕЛЬ'); this.setChoices([{label:'Подсказать про дверь',tone:'gold',run:()=>{this.dayScore+=2;this.flags.add('helpedDriver');this.setMessage('Ты замечаешь, что дверь не закрылась до конца, и показываешь на индикатор. Водитель благодарит и объезжает пробку по свободной полосе.','ВОДИТЕЛЬ');this.timeLeft=Math.max(0,this.timeLeft-2*60);this.clearChoices();}},{label:'Потребовать ехать быстрее',run:()=>{this.setMessage('Водитель качает головой: «Безопасность важнее. Скоро будем».','ВОДИТЕЛЬ');this.timeLeft=Math.max(0,this.timeLeft-3*60);this.clearChoices();}},{label:'Предложить сесть за руль',run:()=>{this.finish(false,'Двери автобуса закрылись. Поездка закончилась на посту ДПС: сегодня ты точно не успеешь на пару.');}}]); }
    private drawCampus() {
      this.text(684, 338, '08:48  ·  ДОЖДЬ СТИХАЕТ', '#f6efd9', 8);
      this.addThing(400, 200, 150, 170, 'Войти в корпус', () => {
        this.transition('hall', 'Ты поднимаешься по широким ступеням. В холле пахнет кофе и мокрыми куртками.');
        this.objective = 'Найди аудиторию 204';
      });
      this.addThing(20, 144, 75, 170, 'Осмотреть табличку', () => {
        this.setMessage('На табличке перечислены кафедры и этажи. Аудитории 201–210 находятся на втором этаже.');
        this.dayScore += 1;
      });
      this.addThing(825, 260, 100, 85, 'Проверить велосипедную стойку', () => this.setMessage('У стойки пара свободных мест. Но времени на поиск велосипеда и замок уже нет.'));
    }

    private drawHall() {
      this.text(642, 183, '204', '#f3e9c9', 13);
      this.text(804, 183, '205', '#f3e9c9', 13);
      this.addThing(590, 125, 140, 240, 'Войти в аудиторию 204', () => this.enterRoom(204));
      this.addThing(750, 125, 140, 240, 'Проверить дверь 205', () => this.enterRoom(205));
      this.addThing(330, 95, 245, 170, 'Прочитать объявление', () => {
        this.setMessage('Объявление: «Лекция по программированию — аудитория 204. Начало в 9:00». На соседнем листе — список пропавших вещей.');
        this.dayScore += 1;
      });
      this.addThing(28, 170, 266, 180, 'Открыть шкафчик', () => this.setMessage('Шкафчики заперты. Где-то гремит тележка уборщицы — утренний холл уже оживает.'));
    }

    private enterRoom(room: number) { if(room===205){this.setMessage('На двери написано 205. За стеклом идёт другая пара: лучше не мешать.');this.dayScore+=1;return;} this.transition('classroom','Ты приоткрываешь дверь 204. Преподаватель на секунду оборачивается, а группа уже записывает тему лекции.');this.objective='Ты успел. Выбери, как войти'; }
    private drawClassroom() {
      this.drawPerson(821, 352, 0x7183a6, 0xf1dfbc, false);
      this.text(794, 304, 'ПРЕПОДАВАТЕЛЬ', '#f3e9c9', 8);
      this.addThing(740, 260, 180, 120, 'Подойти к преподавателю', () => this.classChoice());
      this.addThing(165, 260, 170, 120, 'Сесть на свободное место', () => this.finish(true));
    }

    private classChoice() { this.setMessage('Преподаватель говорит тихо: «Заходи. Только не забудь после пары уточнить задание».');this.setChoices([{label:'Извиниться и сесть',tone:'gold',run:()=>this.finish(true)},{label:'Сразу спросить тему',run:()=>{this.dayScore+=1;this.setMessage('«Циклы и массивы. Успевай записывать», — улыбается преподаватель.');this.clearChoices();}}]); }
    private drawPerson(x: number,y: number,shirt: number,skin: number,student: boolean) {
      const g=this.add.graphics();
      // chunky but detailed 16-bit commuter sprite
      g.fillStyle(C.ink).fillRect(x-13,y-56,26,31);g.fillStyle(skin).fillRect(x-9,y-53,18,18);g.fillStyle(0x292c3c).fillRect(x-10,y-57,20,7);g.fillStyle(C.black).fillRect(x-6,y-45,3,3);g.fillRect(x+3,y-45,3,3);g.fillStyle(C.coral).fillRect(x-2,y-39,5,2);
      g.fillStyle(shirt).fillRect(x-13,y-27,26,28);g.fillStyle(0x26324a).fillRect(x-12,y+1,9,15);g.fillRect(x+4,y+1,9,15);g.fillStyle(C.orange).fillRect(x-13,y+15,10,4);g.fillRect(x+4,y+15,10,4);
      g.fillStyle(0xf5e9cf).fillRect(x-9,y-22,3,3);g.fillRect(x+6,y-22,3,3);
      if(student){g.fillStyle(0x20283b).fillRect(x+11,y-22,6,25);g.fillStyle(C.orange).fillRect(x+12,y-17,4,8);}
      this.world.add(g);
    }
    private createPlayer() {
      this.player=this.add.container(this.playerX,this.playerY);const g=this.add.graphics();
      // shadow
      g.fillStyle(0x20283b,.22).fillEllipse(0,0,35,8);
      // shoes and legs
      g.fillStyle(C.ink).fillRect(-9,-16,7,13);g.fillRect(2,-16,7,13);g.fillStyle(C.orange).fillRect(-10,-4,9,4);g.fillRect(2,-4,10,4);
      // teal sweater with cuffs
      g.fillStyle(C.teal2).fillRect(-14,-42,28,27);g.fillStyle(C.teal).fillRect(-12,-40,24,20);g.fillStyle(C.cream).fillRect(-12,-22,5,4);g.fillRect(7,-22,5,4);
      // backpack strap
      g.fillStyle(C.orange).fillRect(9,-40,4,20);g.fillStyle(0x35796f).fillRect(11,-37,7,18);
      // neck and face
      g.fillStyle(0xe4b884).fillRect(-5,-48,10,8);g.fillStyle(0xf2d6af).fillRect(-10,-66,20,20);g.fillStyle(0x232839).fillRect(-10,-70,20,8);g.fillRect(-10,-65,5,5);g.fillRect(5,-65,5,5);
      g.fillStyle(0x283044).fillRect(-5,-58,3,3);g.fillRect(3,-58,3,3);g.fillStyle(C.coral).fillRect(-2,-52,5,2);
      this.player.add(g);this.world.add(this.player);
    }

    private transition(place: Place, text: string) {
      this.place=place;this.panelOpen=false;this.clearChoices();this.setMessage(text);this.player=undefined as unknown as Phaser.GameObjects.Container;this.drawPlace();this.createPlayer();
      this.player.setAlpha(0);this.tweens.add({targets:this.player,alpha:1,duration:280});
    }
    private setChoices(choices: Choice[]) {
      this.choices=choices;this.panelOpen=true;this.buttonLayer.removeAll(true);
      const total=choices.length;const widths=choices.map(c=>Math.min(250,Math.max(145,c.label.length*8+28)));const totalW=widths.reduce((a,b)=>a+b,0)+(total-1)*10;
      let x=Math.max(40,920-totalW);choices.forEach((choice,i)=>{const w=widths[i], y=480;const fill=choice.tone==='gold'?C.orange:0xe9edf2;
        const shadow=this.add.rectangle(x+4,y+4,w,30,0x111827).setOrigin(0);const bg=this.add.rectangle(x,y,w,30,fill).setOrigin(0).setStrokeStyle(2,C.ink);const label=this.add.text(x+12,y+8,choice.label,{fontFamily:'monospace',fontSize:'10px',color:'#20283b',fontStyle:'bold'});this.buttonLayer.add([shadow,bg,label]);x+=w+10;
      });
      this.buttonLayer.setData('choices',choices);
    }
    private clearChoices(){this.choices=[];this.panelOpen=false;this.buttonLayer.removeAll(true);}
    private onPointer(x:number,y:number){if(this.ended){if(y>332){this.resetGame();}return;} if(this.choices.length&&y>=475){const start=Math.max(40,920-this.choices.reduce((a,c)=>a+Math.min(250,Math.max(145,c.label.length*8+28))+10,0));let cursor=start;for(const choice of this.choices){const w=Math.min(250,Math.max(145,choice.label.length*8+28));if(x>=cursor&&x<=cursor+w){choice.run();return;}cursor+=w+10;}} if(y>352&&y<410)this.interact(); }
    private onKey(e:KeyboardEvent){const key=e.key.toLowerCase();if(this.ended){if(key==='enter'||key===' '){this.resetGame();}return;}if(this.choices.length){if(key==='1')this.choices[0]?.run();if(key==='2')this.choices[1]?.run();if(key==='3')this.choices[2]?.run();return;}if(key==='e'||key==='enter'){this.interact();}else if(key==='q'){this.inspectNearest();}else if(key==='escape'){this.setMessage('Пауза. День продолжается, когда ты будешь готов.');this.setChoices([{label:'Продолжить',tone:'gold',run:()=>{this.setMessage('Ты снова в игре. До пары осталось '+Math.floor(this.timeLeft/60)+' минут.');this.clearChoices();}},{label:'Начать заново',run:()=>this.resetGame()}]);}else if(key===' '){this.dayScore+=0;}}
    private interact(){if(this.panelOpen)return;const thing=this.findThing();if(!thing){this.setMessage('Здесь пока нечего делать. Подойди ближе к предмету или человеку.');return;}thing.action();}
    private inspectNearest(){const thing=this.findThing();if(thing){this.setMessage(`${thing.label}. Нажми E, чтобы взаимодействовать.`);return;}this.setMessage('Ты быстро осматриваешься. До пары ещё '+Math.floor(this.timeLeft/60)+' минут.');}
    private findThing(){let best:Thing|undefined,distance=Infinity;for(const t of this.things){const cx=t.x+t.w/2,cy=t.y+t.h/2;const d=Math.abs(cx-this.playerX)+Math.abs(cy-this.playerY)*.45;if(d<distance){best=t;distance=d;}}return distance<290?best:undefined;}

    update(_time:number,delta:number){if(this.ended||this.panelOpen)return;const keys=this.input.keyboard;const left=keys?.addKey(Phaser.Input.Keyboard.KeyCodes.A).isDown||keys?.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT).isDown;const right=keys?.addKey(Phaser.Input.Keyboard.KeyCodes.D).isDown||keys?.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT).isDown;this.moving=!!(left||right);if(left){this.playerX=Math.max(35,this.playerX-this.walkSpeed*delta/1000);this.facing=-1;}if(right){this.playerX=Math.min(925,this.playerX+this.walkSpeed*delta/1000);this.facing=1;}if(this.player){this.player.x=this.playerX;this.player.setScale(this.facing,1);if(this.moving){this.frame+=delta;this.player.y=this.playerY+Math.sin(this.frame/65)*2;}}const near=this.findThing();this.targetHint.setText(`${near?`E — ${near.label}     `:''}A / D — идти     E — действие     Q — осмотреть     Esc — пауза`);}
    private finish(success:boolean, custom?:string){this.ended=true;this.clearChoices();if(custom){this.message=custom;}else if(success){const grade=this.timeLeft>12*60?'Почти вовремя':'На последней минуте';this.message=`Ты в аудитории. ${grade}. Преподаватель начинает тему, а ты успеваешь занять место. День получился непростым, зато ты добрался до пары.`;}this.objective=success?'День начался':'Попробуй другой маршрут';this.refreshHud();this.drawEnding(success);}
    private drawEnding(success:boolean){const shade=this.add.rectangle(0,0,960,540,0x101624,.78).setOrigin(0);const card=this.add.rectangle(480,270,760,270,C.cream).setStrokeStyle(3,C.ink);const top=this.add.rectangle(480,139,748,2,0xd2c29f);const label=this.add.text(150,164,success?'ИТОГ ОДНОГО УТРА':'ДЕНЬ ПОШЁЛ НЕ ПО ПЛАНУ',{fontFamily:'monospace',fontSize:'11px',color:'#786f5c',letterSpacing:2});const headline=this.add.text(150,194,success?(this.timeLeft>12*60?'Ты успел на пару':'На последней минуте'):'Маршрут оборвался',{fontFamily:'monospace',fontSize:'32px',color:'#20283b',fontStyle:'bold'});const summary=this.add.text(150,245,`Маршрут 12  ·  осталось ${Math.floor(this.timeLeft/60)} мин  ·  деньги ${this.money} ₽\nСобрано предметов: ${this.inventory.size}  ·  баллы утра: ${this.dayScore}`,{fontFamily:'monospace',fontSize:'13px',color:'#41485a',lineSpacing:10});const detail=this.add.text(150,303,this.message,{fontFamily:'monospace',fontSize:'12px',color:'#41485a',wordWrap:{width:640},lineSpacing:4});const button=this.add.rectangle(181,372,220,44,C.orange).setStrokeStyle(2,C.ink).setInteractive({useHandCursor:true});const buttonText=this.add.text(181,372,'СЫГРАТЬ ЕЩЁ РАЗ',{fontFamily:'monospace',fontSize:'12px',color:'#20283b',fontStyle:'bold'}).setOrigin(.5);button.on('pointerdown',()=>this.resetGame());this.world.add([shade,card,top,label,headline,summary,detail,button,buttonText]);}
    private resetGame(){this.scene.restart();}
  };
}
