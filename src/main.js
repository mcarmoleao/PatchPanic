import Phaser from 'phaser';
import MenuScene from './scenes/MenuScene.js';
import LevelSelectScene from './scenes/LevelSelectScene.js';
import NetworkScene from './scenes/NetworkScene.js';
import RoomScene from './scenes/RoomScene.js';
import GameOverScene from './scenes/GameOverScene.js';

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

  physics: { default: 'arcade', arcade: { debug: false } },
  scene: [MenuScene, LevelSelectScene, NetworkScene, RoomScene, GameOverScene],
};

// Textos nítidos: cada texto é desenhado com o dobro da resolução
const criarTexto = Phaser.GameObjects.GameObjectFactory.prototype.text;
Phaser.GameObjects.GameObjectFactory.prototype.text = function (...args) {
  const texto = criarTexto.apply(this, args);
  if (texto.setResolution) texto.setResolution(2);
  return texto;
};

new Phaser.Game(gameConfig);
