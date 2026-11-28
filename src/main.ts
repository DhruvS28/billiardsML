import './style.scss'
import Phaser from 'phaser';
import Matter from 'matter-js';
import { BALL_CONFIG, ELITE_COUNT, MAX_SHOTS, MUTATION_CHANCE, networkArch, NETWORKS, POCKET_SIZE, SimulationState, TABLE_CONFIG, tableSizes } from './config';
import { Evolution } from "./aiml/evolution";
import { TrainingManager } from './aiml/trainingManager';
import { loadTrainingSession, restoreTrainingSession, saveTrainingSession } from './aiml/trainingSessionStorage';
import { bindTrainingSettings, type TrainingSettings } from './trainingSettingsControls';

const base = import.meta.env.BASE_URL

class GameScene extends Phaser.Scene {
  graphics!: Phaser.GameObjects.Graphics;

  cueBallSprite!: Phaser.GameObjects.Image;
  objectBallsSprites!: Phaser.GameObjects.Image[];

  isProjecting: boolean = false;
  projectionLine!: Phaser.GameObjects.Graphics;
  isTraining: boolean = false;

  generationDisplay!: HTMLOutputElement;
  pocketedBallsDisplay!: HTMLOutputElement;

  trainingSettings: TrainingSettings = {
    networkCount: NETWORKS,
    maxShots: MAX_SHOTS,
    eliteCount: ELITE_COUNT,
    mutationChance: MUTATION_CHANCE
  };
  evolution!: Evolution;
  trainingManager!: TrainingManager;

  constructor() {
    super('scene-game');
    this.createTrainingEngine();
  }

  preload() {
    this.load.image('bg', `${base}assets/BilliardKit/Billiards Table Big.png`);
    this.load.image('cueBall', `${base}assets/BilliardKit/Ball-White.png`);
    this.load.image('tableBorder', `${base}assets/BilliardKit/Table Border.png`);

    for (let i = 1; i <= 15; i++) {
      this.load.image(`b${i}`, `${base}assets/BilliardKit/b${i}.png`);
    }
  }

  create() {
    this.graphics = this.add.graphics();
    this.add.image(0, 0, 'bg').setOrigin(0, 0).setDisplaySize(tableSizes.width, tableSizes.height);

    this.renderGraphics();
    this.renderTable();
    this.setupStatusDisplay();

    this.cueHitLogic();

    this.setupActionButtons();
    this.setupTrainingControls();
    this.setupSessionControls();
  }

  setupActionButtons() {
    const trainButton = document.querySelector<HTMLButtonElement>("#beginTraining");
    const resetButton = document.querySelector<HTMLButtonElement>("#resetBtn");

    if (!trainButton || !resetButton) {
      throw new Error("Training action buttons are missing from the page.");
    }

    trainButton.addEventListener("click", () => {
      this.isTraining = !this.isTraining;
    });
    resetButton.addEventListener("click", () => {
      this.isTraining = false;
      this.resetTable();
    });
  }

  setupSessionControls() {
    const saveButton = document.querySelector<HTMLButtonElement>("#saveTraining");
    const loadButton = document.querySelector<HTMLButtonElement>("#loadTraining");

    if (!saveButton || !loadButton) {
      throw new Error("Training session controls are missing from the page.");
    }

    saveButton.addEventListener("click", () => {
      try {
        saveTrainingSession(this.evolution);
      } catch (error) {
        console.error("Could not save the training session.", error);
      }
    });

    loadButton.addEventListener("click", () => {
      try {
        const session = loadTrainingSession(networkArch);
        if (!session) {
          console.info("No saved training session found in this tab.");
          return;
        }

        this.isTraining = false;
        this.createTrainingEngine();
        restoreTrainingSession(this.evolution, session, networkArch);
        this.resetTable();
        this.updateStatusDisplay();
      } catch (error) {
        console.error("Could not load the training session.", error);
      }
    });
  }

  setupStatusDisplay() {
    const generationDisplay = document.querySelector<HTMLOutputElement>("#generationValue");
    const pocketedBallsDisplay = document.querySelector<HTMLOutputElement>("#pocketedBallsValue");

    if (!generationDisplay || !pocketedBallsDisplay) {
      throw new Error("Game status displays are missing from the page.");
    }

    this.generationDisplay = generationDisplay;
    this.pocketedBallsDisplay = pocketedBallsDisplay;
    this.updateStatusDisplay();
  }

  updateStatusDisplay() {
    const generation = String(this.evolution.generation + 1);
    const pocketedBalls = String(this.trainingManager.visualize.pocketedBalls.size);

    if (this.generationDisplay.value !== generation) {
      this.generationDisplay.value = generation;
    }
    if (this.pocketedBallsDisplay.value !== pocketedBalls) {
      this.pocketedBallsDisplay.value = pocketedBalls;
    }
  }

  createTrainingEngine() {
    this.evolution = new Evolution(
      this.trainingSettings.networkCount,
      networkArch,
      this.trainingSettings.eliteCount,
      this.trainingSettings.mutationChance
    );
    this.trainingManager = new TrainingManager(this.evolution, this.trainingSettings.maxShots);
  }

  setupTrainingControls() {
    bindTrainingSettings(this.trainingSettings, settings => {
      this.isTraining = false;
      this.trainingSettings = settings;
      this.createTrainingEngine();
      this.resetTable();
    });
  }

  update() {
    this.updateStatusDisplay();
    if (Date.now() < this.trainingManager.pauseUntil) return;

    this.trainingManager.simulations.forEach(sim => sim.update(16.667)); // matter-js recommended for 60 fps

    this.cueBallSprite.setPosition(
      this.trainingManager.visualize.cueBall.position.x,
      this.trainingManager.visualize.cueBall.position.y
    );
    this.objectBallsSprites.forEach((sprite, index) => {
      const body = this.trainingManager.visualize.objectBalls[index];
      sprite.setPosition(
        body.position.x,
        body.position.y
      );
      sprite.setVisible(!this.trainingManager.visualize.pocketedBalls.has(body));
    });

    if (this.isTraining) this.trainingManager.updateTraining();
  }

  renderGraphics() {
    this.graphics.lineStyle(20, 0x654321, 1);

    TABLE_CONFIG.borders.forEach(({ x1, y1, x2, y2 }) => {
      this.graphics.beginPath();
      this.graphics.moveTo(x1, y1);
      this.graphics.lineTo(x2, y2);
      this.graphics.strokePath();
    });

    this.graphics.fillStyle(0x00ff00, 1);

    TABLE_CONFIG.pockets.forEach(({ x, y }) => {
      this.graphics.fillRect(x - POCKET_SIZE / 2, y - POCKET_SIZE / 2, POCKET_SIZE, POCKET_SIZE);
    });
  }

  renderTable() {
    this.cueBallSprite = this.add.image(
      this.trainingManager.visualize.cueBall.position.x,
      this.trainingManager.visualize.cueBall.position.y,
      'cueBall'
    ).setDisplaySize(BALL_CONFIG.radius * 2, BALL_CONFIG.radius * 2);

    this.objectBallsSprites = this.trainingManager.visualize.objectBalls.map((ball, index) =>
      this.add.image(
        ball.position.x,
        ball.position.y,
        `b${index + 1}`
      ).setDisplaySize(BALL_CONFIG.radius * 2, BALL_CONFIG.radius * 2)
    );
  }

  cueHitLogic() {
    let startX: number, startY: number;

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.isTraining) return;

      this.stopAllBalls(); // better for user experience
      if (!this.trainingManager.visualize.isTableStatic()) {
        return;
      }

      startX = pointer.downX;
      startY = pointer.downY;
      this.isProjecting = true;
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.isProjecting) return;
      this.showProjectedPath(startX, startY, pointer.x, pointer.y);
    });

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (!this.isProjecting) {
        return;
      }
      this.isProjecting = false;
      this.projectionLine?.clear();

      const dx = startX - pointer.upX;
      const dy = startY - pointer.upY;

      const shot = new Phaser.Math.Vector2(dx, dy);
      const dragDistance = shot.length();
      const MIN_DRAG = 25;
      const MAX_DRAG = 200;
      const MAX_SPEED = 15;

      if (dragDistance <= MIN_DRAG) return;

      const power = Phaser.Math.Clamp(
        (dragDistance - MIN_DRAG) / (MAX_DRAG - MIN_DRAG),
        0,
        1
      );
      shot.setLength(power * MAX_SPEED);

      Matter.Body.setVelocity(this.trainingManager.visualize.cueBall, { x: shot.x, y: shot.y });

      this.trainingManager.visualize.state = SimulationState.RUNNING;
      this.trainingManager.visualize.settledFrames = 0;
      this.trainingManager.visualize.shotStats = {
        hitObjectBall: false,
        cueBallPocketed: false,
        objectBallsPocketed: 0
      };
    });
  }

  stopAllBalls() {
    Matter.Body.setVelocity(this.trainingManager.visualize.cueBall, { x: 0, y: 0 });
    this.trainingManager.visualize.objectBalls
      .filter(ball => !this.trainingManager.visualize.pocketedBalls.has(ball))
      .forEach(ball => {
        Matter.Body.setVelocity(ball, { x: 0, y: 0 });
      });
  }

  showProjectedPath(startx: number, starty: number, currx: number, curry: number) {
    if (!this.projectionLine) {
      this.projectionLine = this.add.graphics();
    }

    this.projectionLine.clear();
    this.projectionLine.lineStyle(3, 0xffffff, 0.5);

    this.projectionLine.beginPath();
    this.projectionLine.moveTo(this.trainingManager.visualize.cueBall.position.x, this.trainingManager.visualize.cueBall.position.y);
    this.projectionLine.lineTo(this.trainingManager.visualize.cueBall.position.x - (currx - startx), this.trainingManager.visualize.cueBall.position.y - (curry - starty));
    this.projectionLine.strokePath();
  }

  resetTable() {
    this.trainingManager.visualize.resetSimulation();
    this.cueBallSprite.destroy();
    this.objectBallsSprites.forEach(ball => ball.destroy());
    this.renderTable();
  }
}

const canvas = document.querySelector<HTMLCanvasElement>("#gameCanvas");
if (!canvas) {
  throw new Error("The game canvas is missing from the page.");
}

const config = {
  type: Phaser.WEBGL,
  width: tableSizes.width,
  height: tableSizes.height,
  canvas,
  disableVisibilityChange: true,
  physics: {
    default: 'matter',
    matter: {
      gravity: { y: 0, x: 0 },
      debug: false,
    }
  },
  scene: [GameScene]
}

new Phaser.Game(config)
