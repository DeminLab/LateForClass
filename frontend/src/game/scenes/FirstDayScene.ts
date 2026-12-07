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
      this.rect(0, 0, 960, 405, 0xf3e9c9); this.rect(0, 0, 960, 48, 0xe4d7b4);
      // Wallpaper blocks and trim
      for (let x = 16; x < 955; x += 64) { this.line(x, 48, x, 350, 0xe9ddb9, 1); this.rect(x + 12, 80, 5, 5, 0xe0d1ac); }
      this.rect(0, 360, 960, 45, 0xd9c8a4); this.rect(0, 352, 960, 8, 0xbfae8c);
      for (let x = 20; x < 960; x += 92) this.line(x, 362, x, 404, 0xc3b28e, 2);
      // Window, sunrise and curtains
      this.rect(62, 70, 212, 148, 0x26324a); this.rect(70, 78, 196, 132, 0x9eb7c2);
      this.rect(76, 84, 180, 118, 0xf6cb82); this.rect(88, 146, 160, 56, 0xe87968);
      this.rect(110, 125, 22, 14, 0xf3e9c9); this.rect(152, 108, 16, 16, 0xffe6a3);
      this.rect(164, 83, 8, 116, 0x40506e); this.rect(77, 134, 180, 7, 0x40506e);
      this.rect(52, 65, 20, 165, 0x536785); this.rect(267, 65, 20, 165, 0x536785);
      this.text(73, 226, '08:30', '#7d735f', 9);
      // Bed and quilt seams
      this.rect(112, 286, 286, 96, 0x20283b); this.rect(120, 278, 270, 93, 0x7183a6);
      this.rect(130, 288, 80, 30, 0xf3e9c9); this.rect(214, 288, 164, 75, 0xe87568);
      this.rect(224, 298, 4, 55, 0xf1c96b); this.rect(367, 298, 4, 55, 0xf1c96b);
      this.line(215, 287, 215, 366, 0xffd18e, 2);
      for (let x = 235; x < 365; x += 22) this.line(x, 360, x, 365, 0xd45f57, 2);
      // Desk, laptop, mug and backpack
      this.rect(538, 304, 210, 14, 0x20283b); this.rect(548, 292, 190, 18, 0x4d9d8e);
      this.rect(568, 255, 92, 40, 0x26324a); this.rect(575, 262, 78, 27, 0x99b0bc);
      this.rect(584, 267, 62, 14, 0x4d9d8e); this.rect(676, 272, 19, 20, 0xe87568); this.rect(679, 266, 13, 6, 0xf3e9c9);
      this.rect(560, 318, 12, 66, 0x8c5a40); this.rect(714, 318, 12, 66, 0x8c5a40);
      this.rect(780, 300, 58, 68, 0x35796f); this.rect(786, 294, 44, 9, 0x4d9d8e); this.rect(800, 294, 16, 6, 0xf1c96b);
      this.line(808, 300, 808, 312, 0xf1c96b, 3); this.text(775, 280, 'РЮКЗАК', '#707785', 9);
      // Door and hanging jacket
      this.rect(850, 102, 82, 272, 0x526783); this.rect(858, 110, 66, 256, 0x26324a); this.rect(912, 230, 6, 6, 0xf2a556);
      this.rect(0, 0, 18, 404, 0x20283b); this.rect(940, 0, 20, 404, 0x20283b);
      // plant + pixel leaves
      this.rect(450, 337, 32, 35, 0xc77f50); this.rect(455, 311, 7, 28, 0x4d9d8e); this.rect(468, 302, 8, 34, 0x35796f); this.rect(443, 315, 17, 7, 0x4d9d8e);
      this.text(858, 86, 'ВЫХОД', '#707785', 9);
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
      this.rect(0, 0, 960, 405, 0x7183a6); this.rect(0, 0, 106, 405, 0x536785);
      // cloudy sky, apartment silhouettes
      this.rect(120, 70, 134, 120, 0x657894); this.rect(275, 48, 120, 145, 0x657894); this.rect(409, 86, 165, 104, 0x657894);
      for (const [bx,by] of [[137,92],[170,92],[203,92],[292,70],[326,70],[360,70],[425,111],[465,111],[505,111]]) { this.rect(bx,by,16,24,0xf2c981); this.rect(bx+3,by+3,10,18,0x8292ae); }
      // wet street and puddle glints
      this.rect(0, 300, 960, 105, 0x38445c); this.rect(0, 298, 960, 8, 0x515e75);
      for (const [x,y,w] of [[34,351,78],[240,321,58],[389,372,95],[680,341,88],[839,374,60]]) this.rect(x,y,w,4,0x7189a1);
      // sign 12
      this.rect(242, 154, 12, 142, 0xf3e9c9); this.rect(214, 117, 70, 57, 0xf3e9c9); this.rect(220, 123, 58, 43, 0xe87568); this.text(232, 136, '12', '#20283b', 14);
      this.rect(734, 273, 176, 112, 0x20283b); this.rect(744, 263, 156, 110, 0x4c5a70); this.rect(754, 275, 136, 88, 0x3b465b);
      // shelter roof and timetable
      this.rect(696, 238, 224, 15, 0x20283b); this.rect(710, 252, 8, 130, 0x20283b); this.rect(896, 252, 8, 130, 0x20283b);
      this.rect(754, 270, 44, 52, 0x26324a); this.rect(760, 277, 32, 36, 0x7183a6); this.text(718, 214, 'РАСПИСАНИЕ', '#f3e9c9', 8);
      this.rect(50, 212, 39, 72, 0x4d9d8e); this.rect(55, 200, 30, 16, 0x4d9d8e); this.rect(49, 280, 41, 5, 0x28384a);
      // commuter in orange hood
      this.drawPerson(624, 386, 0xe87568, 0xffdfaa, false);
      this.text(557, 326, 'МАКСИМ', '#e7dfc9', 8); this.text(700, 100, 'ОСТАНОВКА', '#dce4e7', 9);
      this.text(52, 300, 'ДОЖДЬ  ·  08:34', '#e7dfc9', 9);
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
      this.rect(0,0,960,405,0x4d9d8e); this.rect(0,0,105,405,0x7183a6); this.rect(105,0,855,260,0x438e82);
      this.rect(136,70,824,188,0xf3e9c9); this.rect(136,70,824,16,0xfff3d4); this.text(173,50,'АВТОБУС № 12', '#21433f',10);
      for(let x=156;x<620;x+=186){this.rect(x,89,158,130,0x7183a6);this.rect(x+7,96,144,116,0x8092b1);this.rect(x+12,100,12,108,0x93a7c3);}
      this.rect(130,261,830,27,0x20283b); this.rect(130,289,830,116,0x438e82);
      for (let x=235;x<810;x+=164){this.rect(x,285,150,50,0x303d5c);this.rect(x+9,294,132,34,0x374766);this.rect(x+20,337,10,63,0x20283b);this.rect(x+124,337,10,63,0x20283b);}
      // front cabin, driver and fare box
      this.rect(832,214,56,76,0xf2a556); this.rect(842,192,42,26,0x20283b); this.rect(820,185,76,10,0x20283b); this.text(780,166,'ВОДИТЕЛЬ','#f3e9c9',8);
      this.rect(711,287,20,54,0x26324a); this.rect(720,271,20,22,0xf3e9c9); this.text(702,345,'ВАЛИДАТОР','#d9e3d3',7);
      // passengers
      this.drawPerson(342,390,0xe87568,0xffdfaa,false); this.drawPerson(486,390,0x7183a6,0xe6d7b8,false);
      this.text(291,340,'ПАССАЖИРЫ','#284944',8); this.text(650,120,'ПРОБКА','#e87568',10);
      // raindrops and route display
      for(let i=0;i<20;i++){const x=150+(i*83)%770; const y=77+(i*31)%171; this.line(x,y,x-5,y+12,0xb8ced0,1);}
      this.rect(852,72,65,21,0x20283b); this.text(862,77,'12 → ВУЗ','#f3e9c9',8);
      this.addThing(795,175,155,210,'Поговорить с водителем',()=>this.driverTalk());
      this.addThing(682,256,90,118,'Проверить билет',()=>this.checkFare());
      this.addThing(274,278,360,122,'Посмотреть в окно',()=>{this.setMessage('Капли скользят по стеклу. Между остановками тянется очередь машин, но кампус уже близко.');this.timeLeft=Math.max(0,this.timeLeft-1);});
    }
    private checkFare() { if(this.flags.has('fareless')){this.setMessage('Контролёр заметил тебя. Придётся заплатить 30 ₽ или объяснить ситуацию.','КОНТРОЛЁР');this.setChoices([{label:'Оплатить 30 ₽',tone:'gold',run:()=>{if(this.money<30){this.setMessage('Денег не хватает. Контролёр выписывает штраф — ещё 5 минут потеряны.','КОНТРОЛЁР');this.timeLeft=Math.max(0,this.timeLeft-300);}else{this.money-=30;this.flags.delete('fareless');this.setMessage('Ты оплачиваешь проезд и спокойно садишься.','КОНТРОЛЁР');}this.clearChoices();}},{label:'Попросить прощения',run:()=>{this.timeLeft=Math.max(0,this.timeLeft-5*60);this.flags.delete('fareless');this.setMessage('Контролёр всё-таки заставляет купить билет. Ты теряешь пять минут.','КОНТРОЛЁР');this.clearChoices();}}]);}else this.setMessage(this.inventory.has('ticket')?'Билет пробит. На экране валидатора зелёная галочка.':'Контролёр пока не проверял проезд.'); }
    private driverTalk() { this.setMessage('Водитель устало кивает: «Впереди пробка. Быстрее не получится, но у корпуса остановлю». На панели мигает ошибка двери.','ВОДИТЕЛЬ'); this.setChoices([{label:'Подсказать про дверь',tone:'gold',run:()=>{this.dayScore+=2;this.flags.add('helpedDriver');this.setMessage('Ты замечаешь, что дверь не закрылась до конца, и показываешь на индикатор. Водитель благодарит и объезжает пробку по свободной полосе.','ВОДИТЕЛЬ');this.timeLeft=Math.max(0,this.timeLeft-2*60);this.clearChoices();}},{label:'Потребовать ехать быстрее',run:()=>{this.setMessage('Водитель качает головой: «Безопасность важнее. Скоро будем».','ВОДИТЕЛЬ');this.timeLeft=Math.max(0,this.timeLeft-3*60);this.clearChoices();}},{label:'Предложить сесть за руль',run:()=>{this.finish(false,'Двери автобуса закрылись. Поездка закончилась на посту ДПС: сегодня ты точно не успеешь на пару.');}}]); }
    private drawCampus() {
      this.rect(0,0,960,405,0xaec2c9); this.rect(0,0,960,214,0x9bb7c8); this.rect(0,214,960,191,0x707d91);
      // clouds
      for(const [x,y] of [[96,70],[334,48],[662,80]]){this.rect(x,y,78,18,0xd6e0d9);this.rect(x+18,y-10,46,16,0xd6e0d9);this.rect(x+14,y+16,57,9,0xc3d1d1);}
      // university facade
      this.rect(142,74,660,236,0xe8ddbf); this.rect(128,58,688,24,0x26324a);this.rect(142,82,660,18,0xf5ebd0);
      this.rect(179,111,588,55,0xd4c59f); this.text(295,125,'СИБИТ  ·  УЧЕБНЫЙ КОРПУС', '#39455a',12);
      for(let x=170;x<790;x+=58){this.rect(x,183,42,90,0x536785);this.rect(x+5,189,32,77,0x8da1b7);this.rect(x+9,194,5,67,0xb3c3c6);}
      this.rect(424,218,108,92,0x20283b);this.rect(435,226,86,84,0x61738f);this.rect(454,238,47,72,0xf2a556);this.rect(474,270,6,6,0xf3e9c9);
      this.rect(0,310,960,95,0xc3b596); this.rect(0,303,960,12,0x987e68);
      // bushes, steps, bike rack
      for(let x=55;x<130;x+=25){this.rect(x,276,24,28,0x4d9d8e);this.rect(x+6,265,14,14,0x4d9d8e);}
      this.rect(402,310,150,12,0xb48a62);this.rect(414,322,128,10,0x8d705a);this.rect(426,332,105,10,0x735d51);
      this.rect(838,282,68,14,0x20283b);this.line(850,294,850,312,0x20283b,4);this.line(892,294,892,312,0x20283b,4);
      // sign
      this.rect(48,170,7,140,0x20283b);this.rect(28,154,50,38,0xf3e9c9);this.text(34,166,'ВХОД','#20283b',8);
      // wet reflections
      for(let x=34;x<927;x+=125)this.rect(x,360+(x%3)*7,45,3,0x8e9ba8);
      this.text(684,338,'08:48  ·  ДОЖДЬ СТИХАЕТ','#f6efd9',8);
      this.addThing(400,200,150,170,'Войти в корпус',()=>{this.transition('hall','Ты поднимаешься по широким ступеням. В холле пахнет кофе и мокрыми куртками.');this.objective='Найди аудиторию 204';});
      this.addThing(20,144,75,170,'Осмотреть табличку',()=>{this.setMessage('На табличке перечислены кафедры и этажи. Аудитории 201–210 находятся на втором этаже.');this.dayScore+=1;});
      this.addThing(825,260,100,85,'Проверить велосипедную стойку',()=>this.setMessage('У стойки пара свободных мест. Но времени на поиск велосипеда и замок уже нет.'));
    }
    private drawHall() {
      this.rect(0,0,960,405,0xf3e9c9); this.rect(0,0,960,65,0xe6d9b8); this.rect(0,355,960,50,0xd2c29f);
      // hallway perspective-like tiled floor
      for(let x=0;x<960;x+=100)this.line(x,355,x-22,405,0xbcae90,2);this.line(0,379,960,379,0xbcae90,2);
      for(let x=20;x<960;x+=92){this.line(x,65,x,355,0xe6d9b8,1);this.rect(x+17,98,8,7,0xd5c8a7);}
      // lockers, campus noticeboard
      for(let x=38;x<290;x+=58){this.rect(x,184,48,146,0x7183a6);this.rect(x+6,190,36,134,0x7f91ad);this.line(x+39,198,x+39,318,0x536785,2);this.rect(x+32,240,4,5,0xf2a556);}
      this.rect(342,104,224,145,0x26324a);this.rect(350,112,208,129,0xe8ddbf);this.text(373,122,'ОБЪЯВЛЕНИЯ','#596177',8);
      for(let i=0;i<4;i++){this.rect(368+i*42,150,30,42,[0xe87568,0x7183a6,0xf2a556,0x4d9d8e][i]);this.rect(368+i*42,198,30,31,0xf3e9c9);}
      // room 204 and 205 doors
      this.rect(610,140,114,214,0x20283b);this.rect(621,152,92,188,0x28334b);this.rect(638,170,57,72,0xf2a556);this.rect(705,267,7,7,0xf3e9c9);this.text(646,126,'204','#20283b',12);
      this.rect(768,140,114,214,0x20283b);this.rect(779,152,92,188,0x28334b);this.rect(796,170,57,72,0xf2a556);this.rect(863,267,7,7,0xf3e9c9);this.text(804,126,'205','#20283b',12);
      this.rect(622,280,90,4,0x4d9d8e);this.rect(780,280,90,4,0xe87568);
      this.rect(0,348,960,8,0xc0ad8e);
      this.text(55,80,'КОРПУС Б  ·  2 ЭТАЖ', '#707785',9);
      this.addThing(590,125,140,240,'Войти в аудиторию 204',()=>this.enterRoom(204));
      this.addThing(750,125,140,240,'Проверить дверь 205',()=>this.enterRoom(205));
      this.addThing(330,95,245,170,'Прочитать объявление',()=>{this.setMessage('Объявление: «Лекция по программированию — аудитория 204. Начало в 9:00». На соседнем листе — список пропавших вещей.');this.dayScore+=1;});
      this.addThing(28,170,266,180,'Открыть шкафчик',()=>{this.setMessage('Шкафчики заперты. Где-то гремит тележка уборщицы — утренний холл уже оживает.');});
    }
    private enterRoom(room: number) { if(room===205){this.setMessage('На двери написано 205. За стеклом идёт другая пара: лучше не мешать.');this.dayScore+=1;return;} this.transition('classroom','Ты приоткрываешь дверь 204. Преподаватель на секунду оборачивается, а группа уже записывает тему лекции.');this.objective='Ты успел. Выбери, как войти'; }
    private drawClassroom() {
      this.rect(0,0,960,405,0xf3e9c9);this.rect(0,0,960,60,0xe5d6b1);
      this.rect(190,86,580,164,0x26324a);this.rect(202,98,556,142,0x35796f);this.text(352,116,'ПЕРЕМЕННЫЕ И ЦИКЛЫ','#f3e9c9',14);
      this.line(280,157,680,157,0x84b9a2,2);this.text(308,178,'for (int i = 0; i < n; i++)', '#e9e3c9',13);
      this.rect(240,265,480,12,0x704d42);this.rect(260,277,12,69,0x8c5a40);this.rect(688,277,12,69,0x8c5a40);
      // desks and students
      for(const x of [70,326,582]){this.rect(x,308,194,12,0x704d42);this.rect(x+9,320,12,44,0x8c5a40);this.rect(x+171,320,12,44,0x8c5a40);this.rect(x+48,288,62,20,0x536785);this.rect(x+118,288,36,20,0x27334a);}
      this.drawPerson(821,352,0x7183a6,0xf1dfbc,false);this.text(794,304,'ПРЕПОДАВАТЕЛЬ','#667085',8);
      this.rect(0,364,960,41,0xd2c29f);this.text(40,374,'09:00  ·  АУДИТОРИЯ 204','#776e5c',8);
      this.addThing(740,260,180,120,'Подойти к преподавателю',()=>this.classChoice());
      this.addThing(165,260,170,120,'Сесть на свободное место',()=>this.finish(true));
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
