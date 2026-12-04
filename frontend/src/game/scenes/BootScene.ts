import Phaser from 'phaser';

export function createBootScene() {
  return class BootScene extends Phaser.Scene {
    constructor() {
      super('boot');
    }

    create() {
      this.add.rectangle(320, 180, 640, 360, 0x171c2a).setOrigin(0.5);
      this.add.text(320, 166, 'LATE FOR CLASS', {
        fontFamily: 'monospace', fontSize: '22px', color: '#f5cb6b',
      }).setOrigin(0.5);
      this.add.text(320, 199, 'PHASER 3 • READY FOR GAME DESIGN', {
        fontFamily: 'monospace', fontSize: '10px', color: '#aab4ca',
      }).setOrigin(0.5);
    }
  };
}
