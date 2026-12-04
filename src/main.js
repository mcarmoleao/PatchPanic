import Phaser from 'phaser';
import MenuScene from './scenes/MenuScene.js';

const gameConfig = {
  type: Phaser.AUTO,
  width: 960,
  height: 540,
  backgroundColor: '#0b1020',
  parent: 'game',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },

  scene: [MenuScene]
};

new Phaser.Game(gameConfig);
