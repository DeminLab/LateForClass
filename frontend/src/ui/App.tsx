import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { createFirstDayScene } from '../game/scenes/FirstDayScene';

const snapshots = [
  { id: '01', title: 'Квартира', note: 'Рюкзак, ключи и последний взгляд на часы', image: 'apartment' },
  { id: '02', title: 'Остановка', note: 'Мокрый асфальт, маршрут № 12 и выбор пути', image: 'stop' },
  { id: '03', title: 'Автобус', note: 'Пробка, пассажиры и разговор с водителем', image: 'bus' },
  { id: '04', title: 'Кампус', note: 'Дождливый вход в университетский корпус', image: 'campus' },
  { id: '05', title: 'Коридор', note: 'Найди дверь 204 и не перепутай с аудиторией 205', image: 'hallway' },
  { id: '06', title: 'Аудитория', note: 'Займи место до начала лекции', image: 'classroom' },
];

export default function App() {
  const gameHost = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!gameHost.current) return;

    const game = new Phaser.Game({
      type: Phaser.CANVAS,
      parent: gameHost.current,
      width: 960,
      height: 540,
      backgroundColor: '#171d2d',
      pixelArt: true,
      antialias: false,
      roundPixels: true,
      scene: [createFirstDayScene()],
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      render: { pixelArt: true, antialias: false, roundPixels: true },
      input: { activePointers: 3 },
    });

    return () => game.destroy(true);
  }, []);

  return (
    <main className="page-shell">
      <header className="masthead">
        <p className="eyebrow"><span className="live-dot" /> LATE FOR CLASS <span className="slash">/</span> ИГРОВОЙ ДЕНЬ № 12</p>
        <h1>Опаздываешь.<br /><span>Успеешь?</span></h1>
        <div className="intro-row">
          <p className="intro">Один дождливый маршрут. Полчаса до пары. Каждое решение меняет утро.</p>
          <div className="chapter-chip"><span>ГЛАВА 01</span><strong>Утро началось не вовремя</strong></div>
        </div>
      </header>

      <section className="game-wrap" aria-label="Игра Успеть на пару">
        <div className="game-topbar"><span><i className="screen-dot" /> ИГРОВАЯ СЦЕНА</span><span>PIXEL ART <b>·</b> 960 × 540</span></div>
        <div className="game-host" ref={gameHost} />
        <div className="game-bottom"><span>СИБИТ · УЧЕБНЫЙ КОРПУС</span><span>ДЕЛАЕШЬ ВЫБОР — МЕНЯЕТСЯ ИСТОРИЯ</span></div>
      </section>

      <section className="under-game">
        <div className="how-to-play">
          <div className="section-kicker">КАК ИГРАТЬ</div>
          <h2>Проверься на внимательность</h2>
          <p>Передвигайся по сцене, подходи к предметам и людям, изучай окружение. Можно взять деньги в долг, помочь водителю или выбрать другой путь до корпуса.</p>
          <div className="key-list">
            <span><kbd>A</kbd><kbd>D</kbd> идти</span>
            <span><kbd>E</kbd> действие</span>
            <span><kbd>Q</kbd> осмотреть</span>
            <span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> выбор</span>
            <span><kbd>Esc</kbd> пауза</span>
          </div>
        </div>
        <div className="route-card">
          <div className="section-kicker">МАРШРУТ 12</div>
          <div className="route-stops"><span className="stop-active">Квартира</span><i /><span>Остановка</span><i /><span>Кампус</span><i /><span>204</span></div>
          <p>Не все решения очевидны: осмотри сцену, поговори с пассажирами и не трать время зря.</p>
        </div>
      </section>

      <section className="scene-section">
        <div className="section-heading"><div><div className="section-kicker">МАРШРУТ НА ЭКРАНЕ</div><h2>Шесть сцен одного утра</h2></div><span className="scene-count">01 — 06</span></div>
        <div className="scene-grid">
          {snapshots.map((scene, index) => (
            <article className={`scene-card scene-card-${index + 1}`} key={scene.id}>
              <div className="scene-art"><img src={`/assets/scenes/${scene.image}.webp`} alt={`Пиксельный фон: ${scene.title.toLowerCase()}`} loading="lazy" /><span className="scene-number">{scene.id}</span></div>
              <div className="scene-caption"><h3>{scene.title}</h3><p>{scene.note}</p></div>
            </article>
          ))}
        </div>
      </section>

      <footer className="footer"><span>«УСПЕТЬ НА ПАРУ»</span><span>Каждое утро — новая попытка.</span></footer>
    </main>
  );
}
