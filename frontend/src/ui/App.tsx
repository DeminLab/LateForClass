import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { createBootScene } from '../game/scenes/BootScene';

export default function App() {
  const gameHost = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!gameHost.current) return;

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: gameHost.current,
      width: 640,
      height: 360,
      backgroundColor: '#171c2a',
      pixelArt: true,
      antialias: false,
      scene: [createBootScene()],
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    });

    return () => game.destroy(true);
  }, []);

  return (
    <main className="page-shell">
      <header className="masthead">
        <p className="eyebrow">LATE FOR CLASS / ПРОЕКТ ИГРЫ</p>
        <h1>Успеть на пару</h1>
        <p className="intro">Технический каркас браузерной 2D игры</p>
      </header>
      <section className="game-frame" aria-label="Игровая сцена Phaser">
        <div className="screen-label">ПОЛЕ ДЛЯ ИГРОВОЙ СЦЕНЫ</div>
        <div className="game-host" ref={gameHost} />
        <div className="frame-footer"><span>PIXEL DISPLAY</span><span>640 × 360</span></div>
      </section>
      <footer className="status-line"><span className="status-dot" /> Игровой цикл и содержание ещё не определены</footer>
    </main>
  );
}
