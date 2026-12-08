import Phaser from 'phaser';
import { defineAnim } from '../utils/frames.js';

// ---- Imagens (o Vite transforma cada import no URL final do ficheiro) ----
import heroIdle from '../hero/hero_idle.png';
import heroRun from '../hero/hero_run.png';
import heroAttack from '../hero/hero_attack1.png';
import heroHurt from '../hero/hero_hurt.png';
import malwareSheet from '../malware/Slime_Orange_32x32.png';

// ---- Sons ----
import sfxAttack from '../audio/attack.mp3';
import sfxHit from '../audio/hit.mp3';
import sfxHurt from '../audio/hurt.mp3';
import sfxKill from '../audio/kill.mp3';
import sfxPatch from '../audio/patch.mp3';

// ============================================================
// RoomScene.js — a SALA DO NÓ (modo "ação")
//
// Corre POR CIMA do mapa (NetworkScene), que continua ativo por baixo:
// o tempo passa e a infeção continua a propagar-se enquanto o jogador
// está aqui dentro. É esta a tensão central do jogo.
//
// Objetivo: eliminar todos os processos maliciosos e depois ir ao
// terminal aplicar o patch (tecla E).
// ============================================================

// ---------- Valores que podes ajustar (mexe aqui na defesa!) ----------
const ROOM = { x: 40, y: 112, w: 880, h: 368 };   // área jogável do ecrã
const HERO_SPEED = 190;          // velocidade do herói (píxeis por segundo)
const HERO_SIZE = 88;            // altura do herói no ecrã (píxeis)
const ENEMY_SIZE = 80;           // altura de cada malware no ecrã
const ATTACK_COOLDOWN = 450;     // ms entre dois ataques
const INVULNERABLE_MS = 1200;    // ms em que o herói fica protegido depois de ser atingido
const ENEMY_HP = 2;              // golpes necessários para destruir um malware
const DAMAGE_PER_HIT = 10;       // vida que o herói perde de cada vez que é atingido
// Disposição das paredes. Cada nó usa uma: ROOM_LAYOUTS[nº do nó % nº de disposições]
const ROOM_LAYOUTS = [
  [{ x: 360, y: 250, w: 30, h: 140 }, { x: 560, y: 410, w: 150, h: 30 }],
  [{ x: 300, y: 200, w: 150, h: 30 }, { x: 300, y: 380, w: 150, h: 30 }, { x: 600, y: 290, w: 30, h: 200 }],
  [{ x: 400, y: 160, w: 30, h: 100 }, { x: 400, y: 430, w: 30, h: 100 }, { x: 650, y: 300, w: 200, h: 30 }],
  [{ x: 250, y: 300, w: 30, h: 180 }, { x: 480, y: 200, w: 160, h: 30 }, { x: 480, y: 400, w: 160, h: 30 }, { x: 720, y: 300, w: 30, h: 140 }],
  [{ x: 330, y: 180, w: 30, h: 110 }, { x: 330, y: 420, w: 30, h: 110 }, { x: 560, y: 300, w: 30, h: 150 }, { x: 760, y: 420, w: 150, h: 30 }],
];

// Se o herói ou o malware aparecerem "de costas" ao andar, troca true/false
const HERO_FACES_RIGHT = true;
const SLIME_ATTACK_FACES_LEFT = true;   // a animação de ataque do slime aponta para a esquerda
const ENEMY_ATTACK_RANGE = 100;         // a que distância o slime começa a atacar
const ENEMY_ATTACK_COOLDOWN = 1800;     // ms entre dois ataques do mesmo slime

// Dificuldade por nível: nº de malwares e velocidade
const LEVEL_SETTINGS = {
  1: { enemies: 3, speed: 55 },
  2: { enemies: 5, speed: 75 },
};

export default class RoomScene extends Phaser.Scene {
  constructor() {
    super({ key: 'RoomScene' });
  }

  // init() recebe os dados enviados por scene.launch('RoomScene', {...})
  init(data) {
    this.nodeId = data.nodeId;
    this.levelNumber = data.level;
    this.attackReady = !data.enteredWithSpace;
  }

  // preload() carrega os ficheiros ANTES de create() correr
  preload() {
    // Imagens do herói (cada uma é uma tira horizontal)
    const images = {
      hero_idle: heroIdle, hero_run: heroRun, hero_attack: heroAttack, hero_hurt: heroHurt,
    };
    Object.entries(images).forEach(([key, url]) => {
      if (!this.textures.exists(key)) this.load.image(key, url);
    });

    // Slime: spritesheet em GRELHA (7 colunas x 6 linhas, frames de 32x32)
    if (!this.textures.exists('malware')) {
      this.load.spritesheet('malware', malwareSheet, { frameWidth: 32, frameHeight: 32 });
    }

    const sounds = { sfx_attack: sfxAttack, sfx_hit: sfxHit, sfx_hurt: sfxHurt, sfx_kill: sfxKill, sfx_patch: sfxPatch };
    Object.entries(sounds).forEach(([key, url]) => {
      if (!this.cache.audio.exists(key)) this.load.audio(key, url);
    });
  }

  create() {
    this.network = this.scene.get('NetworkScene'); // o mapa, que continua a correr
    this.finished = false;
    this.closed = false;           // evita fechar a sala duas vezes
    this.attacking = false;
    this.invulnerable = false;
    this.hurtUntil = 0;
    this.nextAttack = 0;
    this.facing = 1;               // 1 = direita, -1 = esquerda
    this.killed = 0;
    this.terminalReady = false;

    // Limites do mundo: o herói e os malwares não saem da sala
    this.physics.world.setBounds(ROOM.x, ROOM.y, ROOM.w, ROOM.h);

    this.createAnimations();
    this.drawRoom();
    this.createHero();
    this.createEnemies();
    this.createAttackZone();
    this.setupCollisions();
    this.createHud();

    // Teclas: setas + WASD para mover, ESPAÇO ataca, E aplica o patch, ESC sai
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D');
    this.attackKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.patchKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
    if (!this.attackReady) {
      this.input.keyboard.once('keyup-SPACE', () => {
        this.attackReady = true;
      });
    }
    this.input.keyboard.on('keydown-ESC', () => this.finish(false));
  }

  // ---------- ANIMAÇÕES ----------
  createAnimations() {
    defineAnim(this, 'hero_idle', 'hero_idle', { frameRate: 6 });
    defineAnim(this, 'hero_run', 'hero_run', { frameRate: 12 });
    defineAnim(this, 'hero_attack', 'hero_attack', { frameRate: 20, repeat: 0 });
    defineAnim(this, 'hero_hurt', 'hero_hurt', { frameRate: 12, repeat: 0 });
    // Slime: frames numerados da esquerda para a direita, linha a linha (7 por linha)
    if (!this.anims.exists('malware_walk')) {
      this.anims.create({ key: 'malware_walk', frames: this.anims.generateFrameNumbers('malware', { start: 14, end: 19 }), frameRate: 8, repeat: -1 });
      this.anims.create({ key: 'malware_hurt', frames: this.anims.generateFrameNumbers('malware', { start: 21, end: 21 }), frameRate: 8, repeat: 0 });
      this.anims.create({ key: 'malware_death', frames: this.anims.generateFrameNumbers('malware', { start: 28, end: 33 }), frameRate: 12, repeat: 0 });
      this.anims.create({ key: 'malware_attack', frames: this.anims.generateFrameNumbers('malware', { start: 7, end: 13 }), frameRate: 12, repeat: 0 });
    }
  }

  // ---------- CENÁRIO ----------
  drawRoom() {
    // Fundo opaco para tapar o mapa que está por baixo
    this.add.rectangle(480, 270, 960, 540, 0x0b1020);
    // Chão da sala
    this.add.rectangle(ROOM.x + ROOM.w / 2, ROOM.y + ROOM.h / 2, ROOM.w, ROOM.h, 0x0f1a2e)
      .setStrokeStyle(4, 0x263954);

    // Grelha decorativa
    const grid = this.add.graphics();
    grid.lineStyle(1, 0x1b2a47, 1);
    for (let x = ROOM.x; x <= ROOM.x + ROOM.w; x += 40) grid.lineBetween(x, ROOM.y, x, ROOM.y + ROOM.h);
    for (let y = ROOM.y; y <= ROOM.y + ROOM.h; y += 40) grid.lineBetween(ROOM.x, y, ROOM.x + ROOM.w, y);

    // Textura de 8x8 píxeis para as paredes (criada só uma vez)
    if (!this.textures.exists('wall')) {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillRect(0, 0, 8, 8);
      g.generateTexture('wall', 8, 8);
      g.destroy();
    }

    // Paredes ("firewalls"): grupo ESTÁTICO, como as plataformas do tutorial do Phaser
    this.wallData = ROOM_LAYOUTS[this.nodeId % ROOM_LAYOUTS.length];
    this.walls = this.physics.add.staticGroup();
    this.wallData.forEach(({ x, y, w, h }) => {
      const wall = this.walls.create(x, y, 'wall');
      wall.setDisplaySize(w, h).setTint(0x263954).refreshBody(); // refreshBody atualiza a caixa de colisão ao novo tamanho
      this.add.rectangle(x, y, w, h).setStrokeStyle(2, 0x8faac4); // contorno
    });

    // Terminal onde se aplica o patch (só decorativo; usamos a distância para o ativar)
    this.terminal = this.add.rectangle(850, 160, 80, 56, 0x111a2b).setStrokeStyle(3, 0xffba39);
    this.add.text(850, 160, '>_', { fontFamily: 'monospace', fontSize: '24px', color: '#ffba39' }).setOrigin(0.5);
    this.terminalLabel = this.add.text(850, 200, 'Terminal bloqueado', {
      fontFamily: 'Arial, sans-serif', fontSize: '13px', color: '#ffba39',
    }).setOrigin(0.5);
  }

  // ---------- HERÓI ----------
  createHero() {
    // Atenção: indicar o frame 0, senão o Phaser usa a imagem inteira como frame
    this.hero = this.physics.add.sprite(120, 300, 'hero_idle', '0');
    this.hero.setScale(HERO_SIZE / this.hero.height);
    this.hero.setCollideWorldBounds(true);            // não sai da sala
    this.hero.body.setSize(16, 16);
    this.hero.body.setOffset(4, 32);
    this.hero.play('hero_idle');
  }

  // Procura uma posição para o malware que não esteja em cima de uma parede
  pickFreeSpot() {
    for (let tries = 0; tries < 30; tries++) {
      const x = Phaser.Math.Between(620, 880);
      const y = Phaser.Math.Between(240, 450);
      const blocked = this.wallData.some(
        (w) => Math.abs(x - w.x) < w.w / 2 + 30 && Math.abs(y - w.y) < w.h / 2 + 30
      );
      if (!blocked) return { x, y };
    }
    return { x: 880, y: 300 };
  }

  // ---------- MALWARES (inimigos) ----------
  createEnemies() {
    const settings = LEVEL_SETTINGS[this.levelNumber] || LEVEL_SETTINGS[1];
    this.totalEnemies = settings.enemies;
    this.enemies = this.physics.add.group();

    for (let i = 0; i < settings.enemies; i++) {
      // ALEATORIEDADE CONTROLADA: posição e velocidade variam dentro de limites
      const { x, y } = this.pickFreeSpot();
      const enemy = this.enemies.create(x, y, 'malware', 14);
      enemy.setScale(ENEMY_SIZE / enemy.height);
      enemy.setCollideWorldBounds(true);
      enemy.body.setSize(18, 12);       // o slime só ocupa a parte de baixo do frame de 32x32
      enemy.body.setOffset(7, 20);
      enemy.speed = settings.speed * Phaser.Math.FloatBetween(0.85, 1.15);
      enemy.hp = ENEMY_HP;
      enemy.dead = false;
      enemy.stunUntil = 0;
      enemy.nextAttack = 0;
      enemy.attackingUntil = 0;
      enemy.play('malware_walk');
    }
  }

  // Zona invisível à frente do herói que só "existe" durante o golpe
  createAttackZone() {
    this.attackZone = this.add.zone(0, 0, 70, 60);
    this.physics.add.existing(this.attackZone);
    this.attackZone.body.enable = false;
    this.hitThisSwing = new Set();
  }

  // ---------- COLISÕES (Arcade Physics) ----------
  setupCollisions() {
    // collider = os corpos chocam e NÃO se atravessam
    this.physics.add.collider(this.hero, this.walls);
    this.physics.add.collider(this.enemies, this.walls);
    this.physics.add.collider(this.enemies, this.enemies);

    // overlap = os corpos podem sobrepor-se, mas é chamada uma função
    this.physics.add.overlap(this.hero, this.enemies, this.onHeroTouched, null, this);
    this.physics.add.overlap(this.attackZone, this.enemies, this.onAttackHit, null, this);
  }

  // ---------- INTERFACE ----------
  createHud() {
    const label = { fontFamily: 'Arial, sans-serif', fontSize: '11px', color: '#8faac4', letterSpacing: 2 };
    this.add.text(42, 23, `NÓ ${String(this.nodeId + 1).padStart(2, '0')}  ·  INFETADO`, label);
    this.scoreText = this.add.text(42, 43, '', {
      fontFamily: 'monospace', fontSize: '27px', fontStyle: 'bold', color: '#e5f3ff',
    });

    this.progressText = this.add.text(480, 24, '', {
      fontFamily: 'Arial, sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#e5f3ff',
    }).setOrigin(0.5);
    this.add.text(350, 60, 'TEMPO', label);
    this.timerText = this.add.text(610, 60, '', { fontFamily: 'monospace', fontSize: '14px', color: '#e5f3ff' }).setOrigin(1, 0);
    this.add.rectangle(350, 83, 260, 10, 0x172238).setOrigin(0, 0.5);
    this.timerFill = this.add.rectangle(350, 83, 260, 10, 0xffba39).setOrigin(0, 0.5);

    this.add.text(790, 22, 'VIDA', label);
    this.add.rectangle(790, 46, 130, 12, 0x172238).setOrigin(0, 0.5);
    this.healthFill = this.add.rectangle(790, 46, 130, 12, 0x37d8a1).setOrigin(0, 0.5);
    this.healthText = this.add.text(790, 56, '', { fontFamily: 'monospace', fontSize: '12px', color: '#e5f3ff' });

    this.message = this.add.text(480, 492, '', {
      fontFamily: 'Arial, sans-serif', fontSize: '15px', fontStyle: 'bold', color: '#e5f3ff',
    }).setOrigin(0.5);
    this.add.text(480, 100, 'WASD / setas: mover   ·   ESPAÇO: atacar   ·   E: aplicar patch   ·   ESC: sair', {
      fontFamily: 'Arial, sans-serif', fontSize: '12px', color: '#8faac4',
    }).setOrigin(0.5);

    this.refreshHud();
  }

  // Os valores de tempo, pontuação e vidas vivem no mapa; aqui só os mostramos
  refreshHud() {
    const net = this.network;
    this.scoreText.setText(net.formatScore());
    this.healthFill.setScale(net.health / 100, 1);
    this.healthFill.setFillStyle(net.health <= 30 ? 0xff5366 : 0x37d8a1);
    this.healthText.setText(`${net.health}/100`);
    this.progressText.setText(`Processos eliminados ${this.killed}/${this.totalEnemies}`);

    const t = Math.max(0, net.timeLeft);
    this.timerText.setText(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
    this.timerFill.setScale(t / net.levelConfig.timeLimit, 1);
  }

  say(text) {
    this.message.setText(text);
  }

  // ---------- ATAQUE ----------
  tryAttack() {
    const now = this.time.now;
    if (this.attacking || now < this.nextAttack || now < this.hurtUntil) return;

    this.attacking = true;
    this.nextAttack = now + ATTACK_COOLDOWN;
    this.hero.setVelocity(0, 0);
    this.hero.play('hero_attack');
    this.sound.play('sfx_attack', { volume: 0.5 });
    this.hitThisSwing.clear();

    // Depois de 80 ms liga a zona de ataque; aos 280 ms desliga-a e acaba o golpe
    this.time.delayedCall(80, () => { this.attackZone.body.enable = true; });
    this.time.delayedCall(280, () => {
      this.attackZone.body.enable = false;
      this.attacking = false;
    });
  }

  // true se alguma parede está entre os dois pontos (o golpe não atravessa paredes)
  wallBetween(a, b) {
    const line = new Phaser.Geom.Line(a.x, a.y, b.x, b.y);
    return this.wallData.some(({ x, y, w, h }) =>
      Phaser.Geom.Intersects.LineToRectangle(line, new Phaser.Geom.Rectangle(x - w / 2, y - h / 2, w, h))
    );
  }

  // Chamada quando a zona de ataque toca num malware
  onAttackHit(zone, enemy) {
    if (enemy.dead || this.hitThisSwing.has(enemy)) return; // cada golpe só atinge uma vez
    if (this.wallBetween(this.hero, enemy)) return; // há uma parede no meio: o golpe não chega
    this.hitThisSwing.add(enemy);

    enemy.hp -= 1;
    this.sound.play('sfx_hit', { volume: 0.6 });

    if (enemy.hp <= 0) {
      this.killEnemy(enemy);
    } else {
      // Fica atordoado e é empurrado para longe do herói
      enemy.stunUntil = this.time.now + 350;
      enemy.attackingUntil = 0;   // se levar um golpe a meio do ataque, o ataque é cancelado
      enemy.play('malware_hurt');
      const push = new Phaser.Math.Vector2(enemy.x - this.hero.x, enemy.y - this.hero.y).normalize().scale(220);
      enemy.setVelocity(push.x, push.y);
    }
  }

  killEnemy(enemy) {
    enemy.dead = true;
    enemy.body.enable = false;           // deixa de colidir
    enemy.play('malware_death');
    this.sound.play('sfx_kill', { volume: 0.6 });
    this.time.delayedCall(700, () => enemy.destroy());

    this.killed += 1;
    this.network.addScore(50);
    this.refreshHud();

    if (this.killed >= this.totalEnemies) {
      this.terminalReady = true;
      this.terminal.setStrokeStyle(3, 0x37d8a1);
      this.terminalLabel.setText('[E] Aplicar patch').setColor('#37d8a1');
      this.say('Todos os processos eliminados! Vai ao terminal.');
    }
  }

  // ---------- DANO NO HERÓI ----------
  onHeroTouched(hero, enemy) {
    if (enemy.dead || this.invulnerable || this.finished) return;
    if (this.time.now >= enemy.attackingUntil) return; // só sofre dano se o slime estiver a atacar (não basta tocar-lhe)

    this.invulnerable = true;
    this.hurtUntil = this.time.now + 300;
    this.attacking = false;
    this.attackZone.body.enable = false;
    this.sound.play('sfx_hurt', { volume: 0.6 });
    hero.play('hero_hurt');

    // Empurrão para longe do malware
    const push = new Phaser.Math.Vector2(hero.x - enemy.x, hero.y - enemy.y).normalize().scale(260);
    hero.setVelocity(push.x, push.y);

    // Pisca para mostrar que está protegido durante um instante
    this.tweens.add({ targets: hero, alpha: 0.35, duration: 100, yoyo: true, repeat: 5 });
    this.time.delayedCall(INVULNERABLE_MS, () => {
      this.invulnerable = false;
      hero.setAlpha(1);
    });

    // O mapa guarda as vidas. Se chegarem a 0, o mapa termina o jogo.
    const healthLeft = this.network.takeDamage(DAMAGE_PER_HIT);
    if (healthLeft > 0) this.refreshHud();
  }

  // ---------- PATCH E SAÍDA ----------
  applyPatch() {
    this.finished = true;
    this.hero.setVelocity(0, 0);
    this.hero.play('hero_idle', true);
    this.sound.play('sfx_patch', { volume: 0.6 });
    this.say('Patch aplicado! O nó vai ficar em quarentena.');
    this.time.delayedCall(900, () => this.finish(true));
  }

  // Devolve o resultado ao mapa e fecha a sala
  finish(success) {
    if (this.closed) return;
    this.closed = true;
    this.finished = true;
    this.network.onRoomFinished(this.nodeId, success);
    this.scene.stop();
  }

  // ---------- CICLO PRINCIPAL ----------
  // update() corre a cada frame (~60 vezes por segundo)
  update() {
    if (this.finished) return;
    const now = this.time.now;

    this.refreshHud();
    this.updateHero(now);
    this.updateEnemies(now);

    if (this.attackReady && Phaser.Input.Keyboard.JustDown(this.attackKey)) this.tryAttack();

    // Interação com o terminal: tem de estar perto e carregar em E
    const nearTerminal = Phaser.Math.Distance.Between(this.hero.x, this.hero.y, this.terminal.x, this.terminal.y) < 90;
    if (nearTerminal && Phaser.Input.Keyboard.JustDown(this.patchKey)) {
      if (this.terminalReady) this.applyPatch();
      else this.say('Elimina primeiro todos os processos maliciosos.');
    }
  }

  updateHero(now) {
    // Zona de ataque colada à frente do herói
    this.attackZone.setPosition(this.hero.x + this.facing * 48, this.hero.y);

    if (this.attacking || now < this.hurtUntil) return; // não pode andar enquanto ataca ou é atingido

    const left = this.cursors.left.isDown || this.wasd.A.isDown;
    const right = this.cursors.right.isDown || this.wasd.D.isDown;
    const up = this.cursors.up.isDown || this.wasd.W.isDown;
    const down = this.cursors.down.isDown || this.wasd.S.isDown;

    const dir = new Phaser.Math.Vector2((right ? 1 : 0) - (left ? 1 : 0), (down ? 1 : 0) - (up ? 1 : 0));
    // normalize() evita andar mais depressa na diagonal
    dir.normalize().scale(HERO_SPEED);
    this.hero.setVelocity(dir.x, dir.y);

    if (dir.x < 0) this.facing = -1;
    if (dir.x > 0) this.facing = 1;

    const flipped = HERO_FACES_RIGHT ? this.facing < 0 : this.facing > 0;
    this.hero.setFlipX(flipped);
    // A caixa de colisão não é espelhada com o sprite: ajustamos o offset à mão
    this.hero.body.setOffset(flipped ? 28 : 4, 32);

    const moving = dir.x !== 0 || dir.y !== 0;
    this.hero.play(moving ? 'hero_run' : 'hero_idle', true); // true = não reiniciar se já estiver a tocar
  }

  // Comportamento dos malwares: perseguem o herói e, quando estão perto, atacam
  updateEnemies(now) {
    this.enemies.getChildren().forEach((enemy) => {
      if (enemy.dead || now < enemy.stunUntil) return;
      if (now < enemy.attackingUntil) return; // a meio de um ataque: deixa a investida acontecer

      // ESPELHAR: a animação de ataque está desenhada a apontar para a esquerda.
      // Se o herói está à direita do slime, viramos o sprite (flipX).
      const heroIsRight = this.hero.x > enemy.x;
      enemy.setFlipX(SLIME_ATTACK_FACES_LEFT ? heroIsRight : !heroIsRight);

      const distance = Phaser.Math.Distance.Between(enemy.x, enemy.y, this.hero.x, this.hero.y);
      if (distance < ENEMY_ATTACK_RANGE && now >= enemy.nextAttack) {
        this.startEnemyAttack(enemy, now);
      } else {
        this.physics.moveToObject(enemy, this.hero, enemy.speed);
        enemy.play('malware_walk', true);
      }
    });
  }

  startEnemyAttack(enemy, now) {
    enemy.attackingUntil = now + 600;               // duração do ataque
    enemy.nextAttack = now + ENEMY_ATTACK_COOLDOWN; // quando pode atacar outra vez
    enemy.play('malware_attack');
    this.physics.moveToObject(enemy, this.hero, enemy.speed * 3.5); // investida na direção do herói
    this.time.delayedCall(400, () => {
      if (enemy.active && !enemy.dead) enemy.setVelocity(0, 0);     // pára no fim da investida
    });
  }
}