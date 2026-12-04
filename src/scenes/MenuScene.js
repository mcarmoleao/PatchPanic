import Phaser from 'phaser';

export default class MenuScene extends Phaser.Scene {
    constructor() {
        super({ key: 'MenuScene' });      //Define uma chave única para a cena
    }

    create() {
        this.add.text(480, 235, 'Patch Panic', {
            fontFamily: 'Arial, sans-serif',
            fontSize: '48px',
            fontStyle: 'bold',
            color: '#e5f3ff'
        }).setOrigin(0.5);
    }
}